import { lazy, Suspense, useState } from 'react'
import { CardHeader } from '../../../components/layout/CardHeader'
import { CubeIcon } from '../../../components/ui/icons'
import type { Overview } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import { hotspotHealth, hotspotIds, type HotspotId } from './safeHotspots'

// three.js is heavy; load it only when the panel renders.
const SafeModel3D = lazy(() => import('./SafeModel3D'))

export function DeviceMapPanel({ overview }: { overview: Overview | null }) {
  const t = useT()
  const health = hotspotHealth(overview)
  const [active, setActive] = useState<HotspotId | null>(null)
  const select = (id: HotspotId) => setActive((current) => (current === id ? null : id))
  const labels = Object.fromEntries(hotspotIds.map((id) => [id, t(`dashboard.map.label.${id}`)])) as Record<
    HotspotId,
    string
  >

  return (
    <section className="panel device-map" aria-labelledby="device-map-title">
      <CardHeader
        id="device-map-title"
        Icon={CubeIcon}
        title={t('dashboard.map.title')}
        subtitle={t('dashboard.map.subtitle')}
        aside={<span className="tag">{t('dashboard.map.tag')}</span>}
      />

      <figure className="device-map__figure safe3d">
        <figcaption className="visually-hidden">{t('dashboard.map.diagram')}</figcaption>
        <div className="safe3d__stage">
          <Suspense fallback={<p className="safe3d__loading">{t('dashboard.map.loading')}</p>}>
            <SafeModel3D active={active} labels={labels} health={health} onSelect={select} />
          </Suspense>
        </div>
        <ul className="safe3d__legend">
          {hotspotIds.map((id) => (
            <li key={id}>
              <button
                type="button"
                className={`safe3d__label safe3d__label--${health[id]}${active === id ? ' safe3d__label--active' : ''}`}
                aria-pressed={active === id}
                onClick={() => select(id)}
              >
                {health[id] === 'down' && <span className="safe3d__dot" aria-hidden="true" />}
                {labels[id]}
                {health[id] === 'down' && <span className="visually-hidden">, {t('dashboard.map.status.down')}</span>}
              </button>
            </li>
          ))}
        </ul>
        <p className="safe3d__detail" aria-live="polite">
          {active ? t(`dashboard.map.detail.${active}`) : t('dashboard.map.hint')}
          {active && health[active] !== 'unknown' && (
            <span className={`safe3d__status safe3d__status--${health[active]}`}>
              {' '}
              {t(health[active] === 'ok' ? 'dashboard.map.status.ok' : 'dashboard.map.status.down')}
            </span>
          )}
        </p>
      </figure>
    </section>
  )
}
