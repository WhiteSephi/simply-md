import { FilePlus2, FileText, FolderOpen, Sparkles } from 'lucide-react';
import { Translations } from '../i18n';

interface WelcomeScreenProps {
  t: Translations;
  onOpen: () => void;
  onNew: () => void;
  onOpenDemo: () => void;
}

export function WelcomeScreen({ t, onOpen, onNew, onOpenDemo }: WelcomeScreenProps) {
  return (
    <div className="welcome-screen">
      <div className="welcome-card">
        <div className="welcome-icon">
          <FileText size={26} />
        </div>
        <h1 className="welcome-title">{t.welcome.title}</h1>
        <p className="welcome-subtitle">{t.welcome.subtitle}</p>
        <p className="welcome-drop">{t.welcome.dropHint}</p>

        <div className="welcome-actions">
          <button className="welcome-btn primary" onClick={onOpen}>
            <FolderOpen size={16} />
            <span>{t.welcome.openButton}</span>
          </button>
          <button className="welcome-btn" onClick={onNew}>
            <FilePlus2 size={16} />
            <span>{t.welcome.newButton}</span>
          </button>
          <button className="welcome-btn" onClick={onOpenDemo}>
            <Sparkles size={16} />
            <span>{t.welcome.demoButton}</span>
          </button>
        </div>

        <div className="welcome-shortcuts">
          <div className="welcome-shortcuts-title">{t.welcome.shortcutsTitle}</div>
          <div className="shortcut-grid">
            <span>{t.welcome.shortcutOpen}</span>
            <kbd>Ctrl+O</kbd>
            <span>{t.welcome.shortcutSave}</span>
            <kbd>Ctrl+S</kbd>
            <span>{t.welcome.shortcutSearch}</span>
            <kbd>Ctrl+F</kbd>
            <span>{t.welcome.shortcutOutline}</span>
            <kbd>Ctrl+B</kbd>
            <span>{t.welcome.shortcutModes}</span>
            <kbd>Ctrl+1 / 2 / 3</kbd>
          </div>
        </div>
      </div>
    </div>
  );
}
