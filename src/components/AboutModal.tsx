import { useCallback, useEffect, useState } from 'react';
import {
  Bug,
  CheckCircle2,
  Download,
  ExternalLink,
  FolderOpen,
  RefreshCw,
  Rocket,
  X,
} from 'lucide-react';
import { Translations } from '../i18n';
import {
  AppInfo,
  getAppInfo,
  openExternalUrl,
  openInstallDir,
  runSelfUpdate,
} from '../lib/tauriApi';
import { checkForUpdates, GITHUB_RELEASES_URL } from '../lib/updateCheck';

interface AboutModalProps {
  t: Translations;
  onClose: () => void;
}

type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'update-available'
  | 'installing'
  | 'installed'
  | 'error';

const GITHUB_REPO_URL = 'https://github.com/WhiteSephi/simply-md';
const GITHUB_ISSUES_URL = 'https://github.com/WhiteSephi/simply-md/issues/new';

function formatOsLabel(os: string): string {
  if (os === 'windows') return 'Windows';
  if (os === 'linux') return 'Linux';
  if (os === 'macos') return 'macOS';
  return os;
}

export function AboutModal({ t, onClose }: AboutModalProps) {
  const [appInfo, setAppInfo] = useState<AppInfo>({
    version: '0.11.0',
    os: 'windows',
    arch: 'x86_64',
    install_dir: '',
    can_self_update: false,
    custom_titlebar: false,
  });
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>('idle');
  const [latestVersion, setLatestVersion] = useState<string>('');
  const [releaseUrl, setReleaseUrl] = useState<string>(GITHUB_RELEASES_URL);
  const [updateError, setUpdateError] = useState<string>('');

  useEffect(() => {
    let active = true;
    void getAppInfo().then((info) => {
      if (active) setAppInfo(info);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [onClose]);

  const handleCheckUpdates = useCallback(async () => {
    setUpdateStatus('checking');
    setUpdateError('');
    try {
      const result = await checkForUpdates(appInfo.version);
      setLatestVersion(result.latestVersion);
      setReleaseUrl(result.releaseUrl);
      setUpdateStatus(result.status);
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : String(err));
      setUpdateStatus('error');
    }
  }, [appInfo.version]);

  const handleInstallUpdate = useCallback(async () => {
    setUpdateStatus('installing');
    setUpdateError('');
    try {
      await runSelfUpdate();
      setUpdateStatus('installed');
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : String(err));
      setUpdateStatus('error');
    }
  }, []);

  const isBusy = updateStatus === 'checking' || updateStatus === 'installing';
  const runtimeLabel = `${formatOsLabel(appInfo.os)} (${appInfo.arch}) • Tauri v2 • Rust`;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <span className="modal-app-badge">M</span>
            <h2 id="about-modal-title">{t.about.title}</h2>
          </div>
          <button
            className="icon-btn"
            onClick={onClose}
            title={t.about.close}
            aria-label={t.about.close}
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <fieldset className="about-group">
            <legend>{t.about.sectionAbout}</legend>
            <div className="about-hero">
              <div className="about-logo">M</div>
              <div className="about-hero-text">
                <div className="about-name-row">
                  <span className="about-name">simply-md</span>
                  <span className="about-version-pill">v{appInfo.version}</span>
                </div>
                <div className="about-author">{t.about.byAuthor}</div>
                <p className="about-desc">{t.about.description}</p>
              </div>
            </div>

            <div className="about-btn-grid">
              <button
                className="about-action-btn"
                onClick={() => void openExternalUrl(GITHUB_REPO_URL)}
              >
                <ExternalLink size={14} />
                <span>{t.about.github}</span>
              </button>
              <button
                className="about-action-btn"
                onClick={() => void openExternalUrl(GITHUB_RELEASES_URL)}
              >
                <Rocket size={14} />
                <span>{t.about.releases}</span>
              </button>
              <button
                className="about-action-btn"
                onClick={() => void openExternalUrl(GITHUB_ISSUES_URL)}
              >
                <Bug size={14} />
                <span>{t.about.reportBug}</span>
              </button>
              <button
                className="about-action-btn"
                onClick={() => void openInstallDir()}
              >
                <FolderOpen size={14} />
                <span>{t.about.appFolder}</span>
              </button>
            </div>
          </fieldset>

          <fieldset className="about-group">
            <legend>{t.about.sectionUpdate}</legend>
            <div className="about-update-actions">
              <button
                className="about-action-btn"
                onClick={() => void handleCheckUpdates()}
                disabled={isBusy}
              >
                <RefreshCw size={14} className={isBusy ? 'spin' : undefined} />
                <span>
                  {updateStatus === 'checking'
                    ? t.about.checkingUpdates
                    : updateStatus === 'installing'
                      ? t.about.installingUpdate
                      : t.about.checkUpdates}
                </span>
              </button>

              {updateStatus === 'update-available' && appInfo.can_self_update && (
                <button
                  className="about-action-btn primary"
                  onClick={() => void handleInstallUpdate()}
                >
                  <Download size={14} />
                  <span>{t.about.installUpdate}</span>
                </button>
              )}

              {updateStatus === 'update-available' && (
                <button
                  className="about-action-btn"
                  onClick={() => void openExternalUrl(releaseUrl)}
                >
                  <ExternalLink size={14} />
                  <span>{t.about.openRelease}</span>
                </button>
              )}
            </div>

            {updateStatus === 'up-to-date' && (
              <div className="about-update-status success">
                <CheckCircle2 size={14} />
                <span>
                  simply-md v{appInfo.version} {t.about.upToDate}
                </span>
              </div>
            )}

            {updateStatus === 'update-available' && (
              <div className="about-update-status info">
                <span>
                  {t.about.updateAvailable} v{latestVersion}
                </span>
              </div>
            )}

            {updateStatus === 'installed' && (
              <div className="about-update-status success">
                <CheckCircle2 size={14} />
                <span>{t.about.updateInstalled}</span>
              </div>
            )}

            {updateStatus === 'error' && (
              <div className="about-update-status error">
                <span>
                  {t.about.updateError} {updateError}
                </span>
              </div>
            )}
          </fieldset>

          <fieldset className="about-group">
            <legend>{t.about.sectionDiagnostics}</legend>
            <div className="about-diag-grid">
              <span className="about-diag-label">{t.about.runtime}:</span>
              <span className="about-diag-value">{runtimeLabel}</span>

              <span className="about-diag-label">{t.about.version}:</span>
              <span className="about-diag-value">v{appInfo.version}</span>

              <span className="about-diag-label">{t.about.notes}:</span>
              <span className="about-diag-value">{t.about.notesValue}</span>
            </div>
          </fieldset>
        </div>

        <div className="modal-footer">
          <button className="welcome-btn primary" onClick={onClose}>
            {t.about.close}
          </button>
        </div>
      </div>
    </div>
  );
}
