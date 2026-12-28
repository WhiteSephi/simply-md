import { useEffect, useRef } from 'react';
import { normalizePathKey } from '../lib/pathUtils';
import { subscribeFileChanged, unwatchFile, watchFile } from '../lib/tauriApi';

interface UseFileWatcherOptions {
  filePath: string | null;
  isDirty: boolean;
  onAutoReload: (path: string) => void;
  onExternalConflict: () => void;
  onSyncCheck?: (path: string) => void;
}

export function useFileWatcher({
  filePath,
  isDirty,
  onAutoReload,
  onExternalConflict,
  onSyncCheck,
}: UseFileWatcherOptions) {
  const isDirtyRef = useRef(isDirty);
  const onAutoReloadRef = useRef(onAutoReload);
  const onConflictRef = useRef(onExternalConflict);
  const onSyncCheckRef = useRef(onSyncCheck);

  isDirtyRef.current = isDirty;
  onAutoReloadRef.current = onAutoReload;
  onConflictRef.current = onExternalConflict;
  onSyncCheckRef.current = onSyncCheck;

  useEffect(() => {
    if (!filePath) {
      void unwatchFile();
      return;
    }

    const expectedKey = normalizePathKey(filePath);
    let cancelled = false;
    let unlisten: (() => void) | undefined;

    const triggerSyncCheck = () => {
      if (!cancelled) {
        onSyncCheckRef.current?.(filePath);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerSyncCheck();
      }
    };

    window.addEventListener('focus', triggerSyncCheck);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Sync once when switching to this file tab (catches background edits).
    triggerSyncCheck();

    const setup = async () => {
      try {
        const fn = await subscribeFileChanged((changedPath) => {
          if (cancelled || normalizePathKey(changedPath) !== expectedKey) {
            return;
          }
          if (isDirtyRef.current) {
            onConflictRef.current();
          } else {
            onAutoReloadRef.current(changedPath);
          }
        });

        if (cancelled) {
          fn();
          return;
        }
        unlisten = fn;

        await watchFile(filePath);
        if (cancelled) {
          void unwatchFile();
        }
      } catch (err) {
        console.error('File watcher setup failed:', err);
      }
    };

    void setup();

    return () => {
      cancelled = true;
      window.removeEventListener('focus', triggerSyncCheck);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (unlisten) {
        unlisten();
      }
      void unwatchFile();
    };
  }, [filePath]);
}
