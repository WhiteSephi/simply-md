use notify::{Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};

const SELF_WRITE_COOLDOWN: Duration = Duration::from_millis(600);
const WATCH_DEBOUNCE: Duration = Duration::from_millis(150);

struct AppState {
    initial_file: Mutex<Option<String>>,
    watcher: Mutex<Option<RecommendedWatcher>>,
    watched_path: Mutex<Option<PathBuf>>,
    last_self_write: Arc<Mutex<Option<Instant>>>,
}

impl AppState {
    fn new(initial_file: Option<String>) -> Self {
        Self {
            initial_file: Mutex::new(initial_file),
            watcher: Mutex::new(None),
            watched_path: Mutex::new(None),
            last_self_write: Arc::new(Mutex::new(None)),
        }
    }
}

fn resolve_file_from_args(args: &[String], cwd: Option<&str>) -> Option<String> {
    for arg in args.iter().skip(1) {
        if arg.starts_with('-') {
            continue;
        }
        let mut candidate = PathBuf::from(arg);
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
            (Some(a), Some(b)) => a == b,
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
    if let Ok(mut watcher_guard) = state.watcher.lock() {
        *watcher_guard = None;
    }

    if let Ok(mut path_guard) = state.watched_path.lock() {
        *path_guard = Some(target_path.clone());
    }

    let last_self_write = Arc::clone(&state.last_self_write);
    let last_emit = Arc::new(Mutex::new(None::<Instant>));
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

            if let Ok(mut emit_guard) = last_emit.lock() {
                if let Some(prev) = *emit_guard {
                    if now.duration_since(prev) < WATCH_DEBOUNCE {
                        return;
                    }
                }
                *emit_guard = Some(now);
            }

            let _ = app.emit("file-changed", &path_str);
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

#[derive(Serialize)]
struct AppInfo {
    version: String,
    os: String,
    arch: String,
    install_dir: String,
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
            "--force-color-profile=srgb --disable-features=CalculateNativeWinOcclusion",
        );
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
        .invoke_handler(tauri::generate_handler![
            get_initial_file,
            read_markdown_file,
            write_markdown_file,
            watch_file,
            unwatch_file,
            show_main_window,
            get_app_info,
            open_external_url,
            open_install_dir
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
