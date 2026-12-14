import { useCallback, useEffect, useRef, useState } from 'react';
import { ViewMode } from '../types';

interface UseActiveHeadingOptions {
  activeTabId: string | null;
  viewMode: ViewMode;
  content: string;
  headingsCount: number;
  enabled: boolean;
}

const HEADING_OFFSET_PX = 80;
const MANUAL_LOCK_MS = 350;

function getContainerSelector(viewMode: ViewMode): string {
  if (viewMode === 'wysiwyg') return '.wysiwyg-scroll';
  if (viewMode === 'split') return '.split-pane-preview';
  return '.reader-scroll';
}

function getHeadingSelector(viewMode: ViewMode): string {
  return viewMode === 'wysiwyg'
    ? '.ProseMirror h1, .ProseMirror h2, .ProseMirror h3, .ProseMirror h4'
    : '.markdown-body h1, .markdown-body h2, .markdown-body h3, .markdown-body h4';
}

export function useActiveHeading({
  activeTabId,
  viewMode,
  content,
  headingsCount,
  enabled,
}: UseActiveHeadingOptions) {
  const [activeHeadingIndex, setActiveHeadingIndex] = useState<number | null>(
    headingsCount > 0 ? 0 : null
  );
  const manualLockUntilRef = useRef<number>(0);

  const selectHeadingIndex = useCallback((index: number) => {
    manualLockUntilRef.current = Date.now() + MANUAL_LOCK_MS;
    setActiveHeadingIndex(index);
  }, []);

  useEffect(() => {
    if (!enabled || headingsCount === 0) {
      setActiveHeadingIndex(null);
      return;
    }

    const container = document.querySelector<HTMLElement>(getContainerSelector(viewMode));
    if (!container) {
      setActiveHeadingIndex(0);
      return;
    }

    let rafId: number | null = null;

    const computeActive = () => {
      if (Date.now() < manualLockUntilRef.current) {
        return;
      }

      const headingElements = container.querySelectorAll<HTMLElement>(
        getHeadingSelector(viewMode)
      );
      if (headingElements.length === 0) {
        setActiveHeadingIndex(0);
        return;
      }

      const isAtBottom =
        container.scrollHeight > container.clientHeight &&
        container.scrollTop + container.clientHeight >= container.scrollHeight - 4;
      if (isAtBottom) {
        setActiveHeadingIndex(headingElements.length - 1);
        return;
      }

      const containerTop = container.getBoundingClientRect().top;
      let activeIdx = 0;

      for (let i = 0; i < headingElements.length; i++) {
        const topOffset = headingElements[i].getBoundingClientRect().top - containerTop;
        if (topOffset <= HEADING_OFFSET_PX) {
          activeIdx = i;
        } else {
          break;
        }
      }

      setActiveHeadingIndex(activeIdx);
    };

    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        computeActive();
      });
    };

    // Initial computation after content/mode render.
    const initRaf = window.requestAnimationFrame(computeActive);
    container.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.cancelAnimationFrame(initRaf);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      container.removeEventListener('scroll', handleScroll);
    };
  }, [activeTabId, viewMode, content, headingsCount, enabled]);

  return { activeHeadingIndex, selectHeadingIndex };
}
