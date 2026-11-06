import { useState } from 'react'
import { sampleRoutes } from './demoData'

/*
 * Routing only chooses whether an event category reaches the Telegram group. Trigger
 * rules are fixed by the project team and are shown here as plain text (handoff section 7).
 */
export function NotificationRoutingCard() {
  const [routes, setRoutes] = useState(sampleRoutes)

  function toggle(id: string) {
    setRoutes((current) => current.map((route) => (route.id === id ? { ...route, telegram: !route.telegram } : route)))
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
          {routes.map((route) => (
            <tr key={route.id}>
              <th scope="row" className="routing-table__category">
                {route.category}
              </th>
              <td className="routing-table__rule">{route.triggerRule}</td>
              <td className="routing-table__telegram">
                <button
                  type="button"
                  className={`route-toggle${route.telegram ? ' is-on' : ''}`}
                  role="switch"
                  aria-checked={route.telegram}
                  aria-label={`Send ${route.category} to Telegram`}
                  onClick={() => toggle(route.id)}
                >
                  {route.telegram ? 'On' : 'Off'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="routing-card__note">
        Alarm detection thresholds are not editable in this dashboard; notification routing only selects where an
        event is delivered.
      </p>
    </section>
  )
}
