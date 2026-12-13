import { Translations } from '../i18n';

interface ExternalChangeBannerProps {
  t: Translations;
  onReload: () => void;
  onDismiss: () => void;
}

export function ExternalChangeBanner({
  t,
  onReload,
  onDismiss,
}: ExternalChangeBannerProps) {
  return (
    <div className="external-banner" role="status">
      <span>{t.externalChange.message}</span>
      <div className="external-banner-actions">
        <button className="banner-btn" onClick={onReload}>
          {t.externalChange.reload}
        </button>
        <button className="banner-btn" onClick={onDismiss}>
          {t.externalChange.keep}
        </button>
      </div>
    </div>
  );
}
