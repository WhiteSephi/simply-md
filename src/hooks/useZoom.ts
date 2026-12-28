import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'simply-md-zoom';
const MIN_ZOOM = 75;
const MAX_ZOOM = 175;
const ZOOM_STEP = 10;
export const DEFAULT_ZOOM = 100;

function clampZoom(value: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(value)));
}

function loadInitialZoom(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ZOOM;
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed)) {
      return clampZoom(parsed);
    }
  } catch {
    // Ignore storage errors.
  }
  return DEFAULT_ZOOM;
}

export function useZoom() {
  const [zoom, setZoom] = useState<number>(loadInitialZoom);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--reader-font-size',
      `${(16 * zoom) / 100}px`
    );
    try {
      localStorage.setItem(STORAGE_KEY, String(zoom));
    } catch {
      // Ignore storage errors.
    }
  }, [zoom]);

  const zoomIn = useCallback(() => {
    setZoom((prev) => clampZoom(prev + ZOOM_STEP));
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((prev) => clampZoom(prev - ZOOM_STEP));
  }, []);

  const resetZoom = useCallback(() => {
    setZoom(DEFAULT_ZOOM);
  }, []);

  useEffect(() => {
    const handleWheel = (event: WheelEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.deltaY === 0) {
        return;
      }
      event.preventDefault();
      if (event.deltaY < 0) {
        zoomIn();
      } else {
        zoomOut();
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => window.removeEventListener('wheel', handleWheel);
  }, [zoomIn, zoomOut]);

  return { zoom, zoomIn, zoomOut, resetZoom };
}
