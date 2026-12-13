import { useEffect, useRef } from 'react';
import { subscribeFileChanged, unwatchFile, watchFile } from '../lib/tauriApi';

interface UseFileWatcherOptions {
  filePath: string | null;
  isDirty: boolean;
  onAutoReload: (path: string) => void;
  onExternalConflict: () => void;
}

export function useFileWatcher({
  filePath,
  isDirty,
  onAutoReload,
  onExternalConflict,
}: UseFileWatcherOptions) {
  const isDirtyRef = useRef(isDirty);
  const onAutoReloadRef = useRef(onAutoReload);
  const onConflictRef = useRef(onExternalConflict);

  isDirtyRef.current = isDirty;
  onAutoReloadRef.current = onAutoReload;
  onConflictRef.current = onExternalConflict;

  useEffect(() => {
    if (!filePath) {
      void unwatchFile();
      return;
    }

    let cancelled = false;
    let unlisten: (() => void) | undefined;

    const setup = async () => {
      try {
        await watchFile(filePath);
        unlisten = await subscribeFileChanged((changedPath) => {
          if (cancelled || changedPath !== filePath) {
            return;
          }
          if (isDirtyRef.current) {
            onConflictRef.current();
          } else {
            onAutoReloadRef.current(changedPath);
          }
        });
      } catch (err) {
        console.error('File watcher setup failed:', err);
      }
    };

    void setup();

    return () => {
      cancelled = true;
      if (unlisten) {
        unlisten();
      }
      void unwatchFile();
    };
  }, [filePath]);
}
