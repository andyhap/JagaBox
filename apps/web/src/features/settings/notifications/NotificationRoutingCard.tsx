import { useState } from 'react'
import { CardHeader } from '../../../components/layout/CardHeader'
import { RouteIcon } from '../../../components/ui/icons'
import { errorMessage } from '../../../lib/api/client'
import { saveNotificationRoutes } from '../../../lib/api/endpoints'
import type { NotificationRoute } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import { categoryText } from './notificationLabels'

type NotificationRoutingCardProps = {
  routes: NotificationRoute[]
  onSaved: (routes: NotificationRoute[]) => void
}

/*
 * Routing only chooses whether an event category reaches the Telegram group. Trigger
 * rules are fixed by the project team and are shown here as plain text (handoff section 7).
 * Each switch saves straight away.
 */
export function NotificationRoutingCard({ routes, onSaved }: NotificationRoutingCardProps) {
  const t = useT()
  const [saving, setSaving] = useState<string | null>(null)
  const [notice, setNotice] = useState('')

  async function toggle({ category, telegram_enabled }: NotificationRoute) {
    setNotice('')
    setSaving(category)
    try {
      const result = await saveNotificationRoutes([{ category, telegram_enabled: !telegram_enabled }])
      onSaved(result.routes)
    } catch (error) {
      setNotice(t('routing.notSaved', { error: errorMessage(error, t) }))
    } finally {
      setSaving(null)
    }
  }

  return (
    <section className="panel settings-card routing-card" aria-labelledby="routing-title">
      <CardHeader id="routing-title" Icon={RouteIcon} title={t('routing.title')} subtitle={t('routing.subtitle')} />

      <table className="routing-table">
        <thead>
          <tr>
            <th scope="col">{t('routing.category')}</th>
            <th scope="col">{t('routing.rule')}</th>
            <th scope="col" className="routing-table__telegram">
              Telegram
            </th>
          </tr>
        </thead>
        <tbody>
          {routes.map((route) => {
            const { label, triggerRule } = categoryText(route.category, t)
            return (
              <tr key={route.category}>
                <th scope="row" className="routing-table__category">
                  {label}
                </th>
                <td className="routing-table__rule">{triggerRule}</td>
                <td className="routing-table__telegram">
                  <button
                    type="button"
                    className={`route-toggle${route.telegram_enabled ? ' is-on' : ''}`}
                    role="switch"
                    aria-checked={route.telegram_enabled}
                    aria-label={t('routing.sendTo', { label })}
                    disabled={saving !== null}
                    onClick={() => void toggle(route)}
                  >
                    {saving === route.category ? '…' : t(route.telegram_enabled ? 'common.on' : 'common.off')}
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <p className="settings-notice" role="status">
        {notice}
      </p>

      <p className="routing-card__note">{t('routing.note')}</p>
    </section>
  )
}
