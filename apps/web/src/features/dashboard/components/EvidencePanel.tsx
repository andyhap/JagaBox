import { CameraIcon } from '../../../components/ui/icons'
import { useT } from '../../../lib/i18n'

export function EvidencePanel() {
  const t = useT()
  return (
    <section className="panel evidence" aria-labelledby="evidence-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title panel__title--large" id="evidence-title">
            {t('dashboard.evidence.title')}
          </h2>
          <p className="panel__subtitle">{t('dashboard.evidence.subtitle')}</p>
        </div>
      </header>

      <div className="evidence__empty">
        <span className="evidence__icon">
          <CameraIcon />
        </span>
        <h3 className="evidence__title">{t('dashboard.evidence.emptyTitle')}</h3>
        <p className="evidence__text">{t('dashboard.evidence.emptyText')}</p>
      </div>

      <p className="evidence__note">{t('dashboard.evidence.note')}</p>
    </section>
  )
}
