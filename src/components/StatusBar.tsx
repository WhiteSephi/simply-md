import { useEffect, useMemo, useRef, useState } from 'react';
import { FolderOpen } from 'lucide-react';
import { Translations } from '../i18n';
import { computeDocumentStats } from '../lib/documentStats';

interface StatusBarProps {
  t: Translations;
  filePath: string | null;
  content: string;
  zoom: number;
  onResetZoom: () => void;
  onRevealInFileManager: (path: string) => void;
}

export function StatusBar({
  t,
  filePath,
  content,
  zoom,
  onResetZoom,
  onRevealInFileManager,
}: StatusBarProps) {
  const stats = useMemo(() => computeDocumentStats(content), [content]);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopyPath = () => {
    if (!filePath) return;
    void navigator.clipboard.writeText(filePath).then(() => {
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 1500);
    });
  };

  return (
    <footer className="statusbar">
      <div className="statusbar-left">
        {filePath ? (
          <>
            <button
              type="button"
              className="statusbar-path"
              title={t.tabs.copyPath}
              onClick={handleCopyPath}
            >
              {copied ? t.statusBar.copiedPath : filePath}
            </button>
            <button
              type="button"
              className="statusbar-btn"
              title={t.statusBar.revealFolder}
              aria-label={t.statusBar.revealFolder}
              onClick={() => onRevealInFileManager(filePath)}
            >
              <FolderOpen size={13} />
            </button>
          </>
        ) : (
          <span className="statusbar-muted">{t.untitled}</span>
        )}
      </div>

      <div className="statusbar-right">
        {zoom !== 100 && (
          <>
            <button
              type="button"
              className="statusbar-btn statusbar-zoom"
              title={t.statusBar.resetZoom}
              onClick={onResetZoom}
            >
              {zoom}%
            </button>
            <span className="statusbar-sep" aria-hidden="true" />
          </>
        )}
        <span>
          {stats.words} {t.statusBar.words}
        </span>
        <span className="statusbar-sep" aria-hidden="true" />
        <span>
          {stats.chars} {t.statusBar.chars}
        </span>
        {stats.readingMinutes > 0 && (
          <>
            <span className="statusbar-sep" aria-hidden="true" />
            <span>
              ~{stats.readingMinutes} {t.statusBar.readTime}
            </span>
          </>
        )}
      </div>
    </footer>
  );
}
