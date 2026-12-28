import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { listen, UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { open, save } from '@tauri-apps/plugin-dialog';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function getInitialFile(): Promise<string | null> {
  if (!isTauriRuntime()) {
    return null;
  }
  return invoke<string | null>('get_initial_file');
}

export interface AppInfo {
  version: string;
  os: string;
  arch: string;
  install_dir: string;
  can_self_update: boolean;
  custom_titlebar: boolean;
}

export async function getAppInfo(): Promise<AppInfo> {
  if (!isTauriRuntime()) {
    return {
      version: '0.13.0',
      os: 'web',
      arch: 'x86_64',
      install_dir: '',
      can_self_update: false,
      custom_titlebar: false,
    };
  }
  return invoke<AppInfo>('get_app_info');
}

export async function windowMinimize(): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>('window_minimize');
}

export async function windowToggleMaximize(): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>('window_toggle_maximize');
}

export async function windowClose(): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>('window_close');
}

export async function windowStartDragging(): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>('window_start_dragging');
}

export async function runSelfUpdate(): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error('Self-update requires the desktop runtime.');
  }
  return invoke<string>('run_self_update');
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!isTauriRuntime()) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  return invoke<void>('open_external_url', { url });
}

export function toLocalAssetUrl(path: string): string {
  return isTauriRuntime() ? convertFileSrc(path) : path;
}

export async function openLocalFile(path: string): Promise<void> {
  if (!isTauriRuntime()) {
    throw new Error('Opening local files requires the desktop runtime.');
  }
  return invoke<void>('open_local_file', { path });
}

export async function revealInFileManager(path: string): Promise<void> {
  if (!isTauriRuntime()) {
    throw new Error('Revealing files requires the desktop runtime.');
  }
  return invoke<void>('reveal_in_file_manager', { path });
}

export async function openInstallDir(): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }
  return invoke<void>('open_install_dir');
}

export async function showMainWindow(): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }
  return invoke<void>('show_main_window');
}

export async function readMarkdownFile(path: string): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error('File system access requires the desktop runtime.');
  }
  return invoke<string>('read_markdown_file', { path });
}

export async function writeMarkdownFile(path: string, content: string): Promise<void> {
  if (!isTauriRuntime()) {
    throw new Error('File system access requires the desktop runtime.');
  }
  return invoke<void>('write_markdown_file', { path, content });
}

export async function watchFile(path: string): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }
  return invoke<void>('watch_file', { path });
}

export async function unwatchFile(): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }
  return invoke<void>('unwatch_file');
}

export async function openMarkdownDialog(): Promise<string | null> {
  if (!isTauriRuntime()) {
    return null;
  }
  const selected = await open({
    multiple: false,
    filters: [
      {
        name: 'Markdown',
        extensions: ['md', 'markdown', 'mdx', 'txt'],
      },
    ],
  });
  return typeof selected === 'string' ? selected : null;
}

export async function saveMarkdownDialog(defaultPath?: string): Promise<string | null> {
  if (!isTauriRuntime()) {
    return null;
  }
  const selected = await save({
    defaultPath,
    filters: [
      {
        name: 'Markdown',
        extensions: ['md', 'markdown'],
      },
    ],
  });
  return selected ?? null;
}

export async function subscribeFileChanged(
  callback: (path: string) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  return listen<string>('file-changed', (event) => {
    callback(event.payload);
  });
}

export async function subscribeOpenFile(
  callback: (path: string) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  return listen<string>('open-file', (event) => {
    callback(event.payload);
  });
}

export async function subscribeFileDrop(
  onHover: (hovering: boolean) => void,
  onDrop: (paths: string[]) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  return getCurrentWebview().onDragDropEvent((event) => {
    if (event.payload.type === 'enter' || event.payload.type === 'over') {
      onHover(true);
    } else if (event.payload.type === 'leave') {
      onHover(false);
    } else if (event.payload.type === 'drop') {
      onHover(false);
      onDrop(event.payload.paths);
    }
  });
}
