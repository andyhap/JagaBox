import { useT } from '../../lib/i18n'

export function PreviewBanner() {
  const t = useT()
  return (
    <section className="preview-banner" aria-label={t('preview.label')}>
      <span className="preview-banner__icon" aria-hidden="true">
        i
      </span>
      <div className="preview-banner__text">
        <h2 className="preview-banner__title">{t('preview.title')}</h2>
        <p className="preview-banner__description">{t('preview.text')}</p>
      </div>
      <p className="status-pill">
        <span className="status-pill__dot" aria-hidden="true" />
        <span className="status-pill__label">{t('dc.status.offline')}</span>
        <span className="status-pill__meta">
          {t('preview.lastSync')} <span aria-hidden="true">—</span>
          <span className="visually-hidden">{t('preview.never')}</span>
        </span>
      </p>
    </section>
  )
}
