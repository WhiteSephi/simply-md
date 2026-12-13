use notify::{Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, State};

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

fn resolve_initial_file_from_args() -> Option<String> {
    let arg = std::env::args().nth(1)?;
    let path = PathBuf::from(&arg);
    if path.is_file() {
        let canonical = fs::canonicalize(&path).unwrap_or(path);
        return Some(canonical.to_string_lossy().into_owned());
    }
    None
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_file = resolve_initial_file_from_args();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState::new(initial_file))
        .invoke_handler(tauri::generate_handler![
            get_initial_file,
            read_markdown_file,
            write_markdown_file,
            watch_file,
            unwatch_file,
            show_main_window
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
