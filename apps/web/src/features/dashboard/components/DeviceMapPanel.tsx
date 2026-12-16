import { lazy, Suspense, useState } from 'react'
import { CardHeader } from '../../../components/layout/CardHeader'
import { CubeIcon } from '../../../components/ui/icons'
import { useT } from '../../../lib/i18n'
import type { HotspotId } from './SafeModel3D'

// three.js is heavy; load it only when the panel renders.
const SafeModel3D = lazy(() => import('./SafeModel3D'))

export function DeviceMapPanel() {
  const t = useT()
  const [active, setActive] = useState<HotspotId | null>(null)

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
            <SafeModel3D active={active} onSelect={(id) => setActive((current) => (current === id ? null : id))} />
          </Suspense>
        </div>
        <p className="safe3d__detail" aria-live="polite">
          {active ? t(`dashboard.map.detail.${active}`) : t('dashboard.map.hint')}
        </p>
      </figure>
    </section>
  )
}
