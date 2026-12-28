use notify::{Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use std::ffi::OsStr;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};

const SELF_WRITE_COOLDOWN: Duration = Duration::from_millis(600);
const WATCH_DEBOUNCE: Duration = Duration::from_millis(180);
const WINDOWS_WEBVIEW2_BROWSER_ARGS: &str =
    "--force-color-profile=srgb --disable-features=CalculateNativeWinOcclusion --disable-gpu-compositing --disable-direct-composition";

struct AppState {
    initial_file: Mutex<Option<String>>,
    watcher: Mutex<Option<RecommendedWatcher>>,
    watched_path: Mutex<Option<PathBuf>>,
    last_self_write: Arc<Mutex<Option<Instant>>>,
    watch_session: Arc<AtomicU64>,
}

impl AppState {
    fn new(initial_file: Option<String>) -> Self {
        Self {
            initial_file: Mutex::new(initial_file),
            watcher: Mutex::new(None),
            watched_path: Mutex::new(None),
            last_self_write: Arc::new(Mutex::new(None)),
            watch_session: Arc::new(AtomicU64::new(0)),
        }
    }
}

fn should_prefer_x11_backend(gdk_backend: Option<&str>, display: Option<&str>) -> bool {
    gdk_backend.is_none() && display.is_some_and(|d| !d.trim().is_empty())
}

fn decode_file_uri(arg: &str) -> Option<String> {
    let rest = arg
        .strip_prefix("file://localhost")
        .or_else(|| arg.strip_prefix("file://"))?;
    let bytes = rest.as_bytes();
    let mut decoded = Vec::with_capacity(bytes.len());
    let mut i = 0;

    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex, 16) {
                    decoded.push(val);
                    i += 3;
                    continue;
                }
            }
        }
        decoded.push(bytes[i]);
        i += 1;
    }

    String::from_utf8(decoded).ok()
}

fn resolve_file_from_args(args: &[String], cwd: Option<&str>) -> Option<String> {
    for arg in args.iter().skip(1) {
        if arg.starts_with('-') {
            continue;
        }
        let decoded_arg = if arg.starts_with("file://") {
            decode_file_uri(arg)?
        } else {
            arg.clone()
        };
        let mut candidate = PathBuf::from(&decoded_arg);
        if !candidate.is_absolute() {
            if let Some(base) = cwd {
                candidate = PathBuf::from(base).join(candidate);
            }
        }
        if candidate.is_file() {
            let canonical = fs::canonicalize(&candidate).unwrap_or(candidate);
            return Some(canonical.to_string_lossy().into_owned());
        }
    }
    None
}

fn resolve_initial_file_from_args() -> Option<String> {
    let args: Vec<String> = std::env::args().collect();
    resolve_file_from_args(&args, None)
}

#[tauri::command]
fn get_initial_file(state: State<AppState>) -> Option<String> {
    state.initial_file.lock().ok().and_then(|guard| guard.clone())
}

#[tauri::command]
fn read_markdown_file(path: String) -> Result<String, String> {
    fs::read_to_string(&path).map_err(|err| format!("Failed to read file '{}': {}", path, err))
}

#[tauri::command]
fn write_markdown_file(
    path: String,
    content: String,
    state: State<AppState>,
) -> Result<(), String> {
    if let Ok(mut guard) = state.last_self_write.lock() {
        *guard = Some(Instant::now());
    }

    fs::write(&path, content.as_bytes())
        .map_err(|err| format!("Failed to write file '{}': {}", path, err))?;

    if let Ok(mut guard) = state.last_self_write.lock() {
        *guard = Some(Instant::now());
    }

    Ok(())
}

fn file_names_match(a: &OsStr, b: &OsStr) -> bool {
    #[cfg(target_os = "windows")]
    {
        a.to_string_lossy().to_lowercase() == b.to_string_lossy().to_lowercase()
    }
    #[cfg(not(target_os = "windows"))]
    {
        a == b
    }
}

fn is_relevant_event(event: &Event, target: &Path) -> bool {
    let kind_ok = matches!(
        event.kind,
        EventKind::Modify(_) | EventKind::Create(_) | EventKind::Any
    );
    if !kind_ok {
        return false;
    }

    let target_name = target.file_name();
    event.paths.iter().any(|p| {
        if p == target {
            return true;
        }
        match (p.file_name(), target_name) {
            (Some(a), Some(b)) => file_names_match(a, b),
            _ => false,
        }
    })
}

#[tauri::command]
fn watch_file(path: String, app: AppHandle, state: State<AppState>) -> Result<(), String> {
    let raw_path = PathBuf::from(&path);
    let target_path = fs::canonicalize(&raw_path).unwrap_or(raw_path);
    let watch_dir = target_path
        .parent()
        .ok_or_else(|| format!("Cannot determine parent directory for '{}'", path))?
        .to_path_buf();

    // Stop any previous watcher before creating a new one.
    let current_session = state.watch_session.fetch_add(1, Ordering::SeqCst) + 1;
    if let Ok(mut watcher_guard) = state.watcher.lock() {
        *watcher_guard = None;
    }

    if let Ok(mut path_guard) = state.watched_path.lock() {
        *path_guard = Some(target_path.clone());
    }

    let last_self_write = Arc::clone(&state.last_self_write);
    let watch_session = Arc::clone(&state.watch_session);
    let event_seq = Arc::new(AtomicU64::new(0));
    let target_for_cb = target_path.clone();
    let path_str = path.clone();

    let mut watcher = RecommendedWatcher::new(
        move |res: notify::Result<Event>| {
            let Ok(event) = res else { return };
            if !is_relevant_event(&event, &target_for_cb) {
                return;
            }

            let now = Instant::now();
            if let Ok(self_write) = last_self_write.lock() {
                if let Some(ts) = *self_write {
                    if now.duration_since(ts) < SELF_WRITE_COOLDOWN {
                        return;
                    }
                }
            }

            // Trailing-edge debounce: wait briefly so multi-step saves finish before notifying.
            let seq = event_seq.fetch_add(1, Ordering::SeqCst) + 1;
            let event_seq_clone = Arc::clone(&event_seq);
            let watch_session_clone = Arc::clone(&watch_session);
            let last_self_write_clone = Arc::clone(&last_self_write);
            let app_emit = app.clone();
            let path_emit = path_str.clone();

            std::thread::spawn(move || {
                std::thread::sleep(WATCH_DEBOUNCE);
                if event_seq_clone.load(Ordering::SeqCst) != seq {
                    return;
                }
                if watch_session_clone.load(Ordering::SeqCst) != current_session {
                    return;
                }
                if let Ok(self_write) = last_self_write_clone.lock() {
                    if let Some(ts) = *self_write {
                        if Instant::now().duration_since(ts) < SELF_WRITE_COOLDOWN {
                            return;
                        }
                    }
                }
                let _ = app_emit.emit("file-changed", &path_emit);
            });
        },
        Config::default(),
    )
    .map_err(|err| format!("Failed to initialize file watcher: {}", err))?;

    watcher
        .watch(&watch_dir, RecursiveMode::NonRecursive)
        .map_err(|err| format!("Failed to watch directory '{}': {}", watch_dir.display(), err))?;

    if let Ok(mut watcher_guard) = state.watcher.lock() {
        *watcher_guard = Some(watcher);
    }

    Ok(())
}

#[tauri::command]
fn unwatch_file(state: State<AppState>) {
    state.watch_session.fetch_add(1, Ordering::SeqCst);
    if let Ok(mut watcher_guard) = state.watcher.lock() {
        *watcher_guard = None;
    }
    if let Ok(mut path_guard) = state.watched_path.lock() {
        *path_guard = None;
    }
}

#[tauri::command]
fn show_main_window(window: tauri::WebviewWindow) {
    let _ = window.show();
    let _ = window.set_focus();
}

#[tauri::command]
fn window_minimize(window: tauri::WebviewWindow) {
    let _ = window.minimize();
}

#[tauri::command]
fn window_toggle_maximize(window: tauri::WebviewWindow) {
    if window.is_maximized().unwrap_or(false) {
        let _ = window.unmaximize();
    } else {
        let _ = window.maximize();
    }
}

#[tauri::command]
fn window_close(window: tauri::WebviewWindow) {
    let _ = window.close();
}

#[tauri::command]
fn window_start_dragging(window: tauri::WebviewWindow) {
    let _ = window.start_dragging();
}

#[derive(Serialize)]
struct AppInfo {
    version: String,
    os: String,
    arch: String,
    install_dir: String,
    can_self_update: bool,
    custom_titlebar: bool,
}

#[cfg(target_os = "linux")]
fn linux_updater_path() -> Option<PathBuf> {
    let home = std::env::var_os("HOME")?;
    let path = PathBuf::from(home).join(".local/bin/simply-md-update");
    if path.is_file() {
        Some(path)
    } else {
        None
    }
}

#[cfg(not(target_os = "linux"))]
fn linux_updater_path() -> Option<PathBuf> {
    None
}

#[tauri::command]
fn get_app_info() -> AppInfo {
    let install_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_string_lossy().into_owned()))
        .unwrap_or_default();

    AppInfo {
        version: env!("CARGO_PKG_VERSION").to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        install_dir,
        can_self_update: linux_updater_path().is_some(),
        custom_titlebar: cfg!(target_os = "linux"),
    }
}

#[tauri::command]
fn run_self_update() -> Result<String, String> {
    #[cfg(target_os = "linux")]
    {
        let updater = linux_updater_path()
            .ok_or_else(|| "Updater script 'simply-md-update' not found.".to_string())?;
        let output = Command::new(&updater)
            .output()
            .map_err(|err| format!("Failed to run updater: {}", err))?;

        let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();

        if output.status.success() {
            Ok(stdout)
        } else if !stderr.is_empty() {
            Err(stderr)
        } else if !stdout.is_empty() {
            Err(stdout)
        } else {
            Err(format!("Updater exited with status {}", output.status))
        }
    }

    #[cfg(not(target_os = "linux"))]
    {
        Err("Self-update is only supported on Linux installations.".to_string())
    }
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("Only https:// URLs are allowed".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "start", "", &url])
            .spawn()
            .map_err(|err| format!("Failed to open URL: {}", err))?;
    }

    #[cfg(not(target_os = "windows"))]
    {
        Command::new("xdg-open")
            .arg(&url)
            .spawn()
            .map_err(|err| format!("Failed to open URL: {}", err))?;
    }

    Ok(())
}

fn normalize_local_open_path(path: &str) -> PathBuf {
    let trimmed = path.trim();
    #[cfg(target_os = "windows")]
    {
        let stripped = if let Some(rest) = trimmed
            .strip_prefix(r"\\?\UNC\")
            .or_else(|| trimmed.strip_prefix("//?/UNC/"))
        {
            format!(r"\\{}", rest)
        } else if let Some(rest) = trimmed
            .strip_prefix(r"\\?\")
            .or_else(|| trimmed.strip_prefix("//?/"))
        {
            rest.to_string()
        } else {
            trimmed.to_string()
        };
        return PathBuf::from(stripped.replace('/', r"\"));
    }
    #[cfg(not(target_os = "windows"))]
    {
        PathBuf::from(trimmed)
    }
}

#[tauri::command]
fn open_local_file(path: String) -> Result<(), String> {
    let target = normalize_local_open_path(&path);
    if !target.exists() {
        return Err(format!("File not found: '{}'", path));
    }

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(&target)
            .spawn()
            .map_err(|err| format!("Failed to open file '{}': {}", path, err))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&target)
            .spawn()
            .map_err(|err| format!("Failed to open file '{}': {}", path, err))?;
    }

    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(&target)
            .spawn()
            .map_err(|err| format!("Failed to open file '{}': {}", path, err))?;
    }

    Ok(())
}

#[tauri::command]
fn reveal_in_file_manager(path: String) -> Result<(), String> {
    let target = normalize_local_open_path(&path);
    if !target.exists() {
        return Err(format!("Path not found: '{}'", path));
    }

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(format!("/select,{}", target.to_string_lossy()))
            .spawn()
            .map_err(|err| format!("Failed to reveal path '{}': {}", path, err))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .args(["-R", &target.to_string_lossy()])
            .spawn()
            .map_err(|err| format!("Failed to reveal path '{}': {}", path, err))?;
    }

    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        let dir = target.parent().unwrap_or(&target);
        Command::new("xdg-open")
            .arg(dir)
            .spawn()
            .map_err(|err| format!("Failed to reveal path '{}': {}", path, err))?;
    }

    Ok(())
}

#[tauri::command]
fn open_install_dir() -> Result<(), String> {
    let exe = std::env::current_exe()
        .map_err(|err| format!("Cannot locate executable: {}", err))?;
    let dir = exe
        .parent()
        .ok_or_else(|| "Cannot determine installation directory".to_string())?;

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(dir)
            .spawn()
            .map_err(|err| format!("Failed to open directory: {}", err))?;
    }

    #[cfg(not(target_os = "windows"))]
    {
        Command::new("xdg-open")
            .arg(dir)
            .spawn()
            .map_err(|err| format!("Failed to open directory: {}", err))?;
    }

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(target_os = "windows")]
    if std::env::var_os("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").is_none() {
        std::env::set_var(
            "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
            WINDOWS_WEBVIEW2_BROWSER_ARGS,
        );
    }

    #[cfg(target_os = "linux")]
    {
        if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
            std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        }
        let gdk_backend = std::env::var("GDK_BACKEND").ok();
        let display = std::env::var("DISPLAY").ok();
        if should_prefer_x11_backend(gdk_backend.as_deref(), display.as_deref()) {
            std::env::set_var("GDK_BACKEND", "x11");
        }
    }

    let initial_file = resolve_initial_file_from_args();

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
            if let Some(path) = resolve_file_from_args(&args, Some(&cwd)) {
                let _ = app.emit("open-file", path);
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState::new(initial_file))
        .setup(|app| {
            #[cfg(target_os = "linux")]
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_decorations(false);
            }
            let _ = app;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_initial_file,
            read_markdown_file,
            write_markdown_file,
            watch_file,
            unwatch_file,
            show_main_window,
            window_minimize,
            window_toggle_maximize,
            window_close,
            window_start_dragging,
            get_app_info,
            run_self_update,
            open_external_url,
            open_local_file,
            reveal_in_file_manager,
            open_install_dir
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;
    use notify::event::{CreateKind, ModifyKind, RemoveKind};

    #[test]
    fn resolve_file_from_args_handles_flags_and_relative_paths() {
        let temp_dir = std::env::temp_dir();
        let file_name = format!("simply_md_test_{}.md", std::process::id());
        let file_path = temp_dir.join(&file_name);
        fs::write(&file_path, "# Test").expect("should create temp markdown file");

        let args = vec![
            "simply-md.exe".to_string(),
            "--some-flag".to_string(),
            file_name.clone(),
        ];
        let cwd = temp_dir.to_string_lossy().into_owned();
        let resolved = resolve_file_from_args(&args, Some(&cwd));
        assert!(resolved.is_some());

        let missing_args = vec![
            "simply-md.exe".to_string(),
            "definitely_missing_file_12345.md".to_string(),
        ];
        assert!(resolve_file_from_args(&missing_args, Some(&cwd)).is_none());

        let _ = fs::remove_file(&file_path);
    }

    #[test]
    fn is_relevant_event_filters_by_kind_and_filename() {
        let target = PathBuf::from("notes.md");

        let modify_match = Event {
            kind: EventKind::Modify(ModifyKind::Any),
            paths: vec![PathBuf::from("C:/docs/notes.md")],
            attrs: Default::default(),
        };
        assert!(is_relevant_event(&modify_match, &target));

        let create_match = Event {
            kind: EventKind::Create(CreateKind::File),
            paths: vec![PathBuf::from("notes.md")],
            attrs: Default::default(),
        };
        assert!(is_relevant_event(&create_match, &target));

        let other_file = Event {
            kind: EventKind::Modify(ModifyKind::Any),
            paths: vec![PathBuf::from("other.md")],
            attrs: Default::default(),
        };
        assert!(!is_relevant_event(&other_file, &target));

        let remove_event = Event {
            kind: EventKind::Remove(RemoveKind::File),
            paths: vec![PathBuf::from("notes.md")],
            attrs: Default::default(),
        };
        assert!(!is_relevant_event(&remove_event, &target));

        let rename_to_match = Event {
            kind: EventKind::Modify(ModifyKind::Name(notify::event::RenameMode::To)),
            paths: vec![PathBuf::from("C:/docs/notes.md")],
            attrs: Default::default(),
        };
        assert!(is_relevant_event(&rename_to_match, &target));
    }

    #[test]
    fn file_names_match_respects_platform_case_sensitivity() {
        assert!(file_names_match(
            OsStr::new("notes.md"),
            OsStr::new("notes.md")
        ));
        assert!(!file_names_match(
            OsStr::new("notes.md"),
            OsStr::new("other.md")
        ));
        #[cfg(target_os = "windows")]
        assert!(file_names_match(
            OsStr::new("Notes.MD"),
            OsStr::new("notes.md")
        ));
    }

    #[test]
    fn open_external_url_rejects_non_https_schemes() {
        assert!(open_external_url("http://example.com".to_string()).is_err());
        assert!(open_external_url("file:///etc/passwd".to_string()).is_err());
        assert!(open_external_url("javascript:alert(1)".to_string()).is_err());
    }

    #[test]
    fn get_app_info_returns_package_metadata() {
        let info = get_app_info();
        assert_eq!(info.version, env!("CARGO_PKG_VERSION"));
        assert!(!info.os.is_empty());
        assert!(!info.arch.is_empty());
    }

    #[test]
    fn windows_webview2_browser_args_include_stability_flags() {
        assert!(WINDOWS_WEBVIEW2_BROWSER_ARGS.contains("--force-color-profile=srgb"));
        assert!(
            WINDOWS_WEBVIEW2_BROWSER_ARGS.contains("--disable-features=CalculateNativeWinOcclusion")
        );
        assert!(WINDOWS_WEBVIEW2_BROWSER_ARGS.contains("--disable-gpu-compositing"));
        assert!(WINDOWS_WEBVIEW2_BROWSER_ARGS.contains("--disable-direct-composition"));
    }

    #[test]
    fn should_prefer_x11_backend_checks_display_and_override() {
        assert!(should_prefer_x11_backend(None, Some(":0")));
        assert!(should_prefer_x11_backend(None, Some(":1")));
        assert!(!should_prefer_x11_backend(None, None));
        assert!(!should_prefer_x11_backend(None, Some("")));
        assert!(!should_prefer_x11_backend(Some("wayland"), Some(":0")));
        assert!(!should_prefer_x11_backend(Some("x11"), Some(":0")));
    }

    #[test]
    fn resolve_file_from_args_handles_file_uri_with_spaces() {
        let temp_dir = std::env::temp_dir();
        let file_name = format!("simply md uri test {}.md", std::process::id());
        let file_path = temp_dir.join(&file_name);
        fs::write(&file_path, "# URI Test").expect("should create temp markdown file");

        let encoded_name = file_name.replace(' ', "%20");
        let uri = format!(
            "file://{}/{}",
            temp_dir.to_string_lossy().trim_end_matches('/'),
            encoded_name
        );
        let args = vec!["simply-md".to_string(), uri];
        let resolved = resolve_file_from_args(&args, None);
        assert!(resolved.is_some());

        let _ = fs::remove_file(&file_path);
    }

    #[test]
    fn open_local_file_returns_error_for_missing_file() {
        let missing = "definitely_missing_local_file_12345.png".to_string();
        let result = open_local_file(missing);
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("File not found"));
    }

    #[test]
    fn reveal_in_file_manager_returns_error_for_missing_path() {
        let missing = "definitely_missing_reveal_path_12345.md".to_string();
        let result = reveal_in_file_manager(missing);
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("Path not found"));
    }

    #[test]
    fn normalize_local_open_path_handles_platform_prefixes() {
        #[cfg(target_os = "windows")]
        {
            assert_eq!(
                normalize_local_open_path(r"\\?\C:\Users\demo\docs\file.png"),
                PathBuf::from(r"C:\Users\demo\docs\file.png")
            );
            assert_eq!(
                normalize_local_open_path(r"\\?\UNC\server\share\file.pdf"),
                PathBuf::from(r"\\server\share\file.pdf")
            );
            assert_eq!(
                normalize_local_open_path("C:/Users/demo/docs/file.html"),
                PathBuf::from(r"C:\Users\demo\docs\file.html")
            );
        }
        #[cfg(not(target_os = "windows"))]
        {
            assert_eq!(
                normalize_local_open_path("/home/demo/docs/file.png"),
                PathBuf::from("/home/demo/docs/file.png")
            );
        }
    }
}
