import { useState } from 'react'
import { errorMessage } from '../../../lib/api/client'
import { saveNotificationRoutes } from '../../../lib/api/endpoints'
import type { NotificationRoute } from '../../../lib/api/endpoints'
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
  const [saving, setSaving] = useState<string | null>(null)
  const [notice, setNotice] = useState('')

  async function toggle({ category, telegram_enabled }: NotificationRoute) {
    setNotice('')
    setSaving(category)
    try {
      const result = await saveNotificationRoutes([{ category, telegram_enabled: !telegram_enabled }])
      onSaved(result.routes)
    } catch (error) {
      setNotice(`Not saved. ${errorMessage(error)}`)
    } finally {
      setSaving(null)
    }
  }

  return (
    <section className="panel settings-card routing-card" aria-labelledby="routing-title">
      <h2 className="panel__title" id="routing-title">
        Notification routing
      </h2>
      <p className="panel__subtitle">
        Choose whether each event category is sent to the configured Telegram group. Alarm thresholds and
        trigger rules remain fixed.
      </p>

      <table className="routing-table">
        <thead>
          <tr>
            <th scope="col">Event category</th>
            <th scope="col">Trigger rule</th>
            <th scope="col" className="routing-table__telegram">
              Telegram
            </th>
          </tr>
        </thead>
        <tbody>
          {routes.map((route) => {
            const { label, triggerRule } = categoryText(route.category)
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
                    aria-label={`Send ${label} to Telegram`}
                    disabled={saving !== null}
                    onClick={() => void toggle(route)}
                  >
                    {saving === route.category ? '…' : route.telegram_enabled ? 'On' : 'Off'}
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

      <p className="routing-card__note">
        Alarm detection thresholds are not editable in this dashboard; notification routing only selects where an
        event is delivered.
      </p>
    </section>
  )
}
