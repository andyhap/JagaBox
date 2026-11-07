import { PageHeader } from '../../components/layout/PageHeader'
import { useCurrentUser } from '../../lib/session'
import { SettingsTabs } from './components/SettingsTabs'
import { DeliveryHistoryCard } from './notifications/DeliveryHistoryCard'
import { NotificationRoutingCard } from './notifications/NotificationRoutingCard'
import { TelegramCard } from './notifications/TelegramCard'
import './Settings.css'
import './notifications/Notifications.css'

// Settings / Notifications (docs/design/handoffs/settings-notifications-design-handoff.md).
// Frontend preview only: nothing on this page is saved or sent until the notification
// API exists. The Master manages Telegram and routing; a Member reads the delivery history
// only (docs/system-design/authorization.md). Hiding the controls is a usability choice:
// the notification API must enforce the same split.
export function NotificationSettingsPage() {
  const user = useCurrentUser()
  if (!user) return null

  const isMaster = user.role === 'master'

  return (
    <div className="page settings">
      <PageHeader
        title="Settings"
        subtitle={
          isMaster
            ? 'Manage Telegram notifications and delivery preferences.'
            : 'See whether SmartSafe notifications reached Telegram.'
        }
      />

      <SettingsTabs active="notifications" />

      {isMaster ? (
        <>
          <section className="panel settings-card channels" aria-labelledby="channels-title">
            <h2 className="panel__title" id="channels-title">
              Notification channels
            </h2>
            <p className="panel__subtitle">Configure Telegram and monitor notification delivery.</p>
            <div className="channels__grid">
              <TelegramCard />
              <DeliveryHistoryCard />
            </div>
          </section>

          <NotificationRoutingCard />
        </>
      ) : (
        <section className="panel settings-card channels channels--history-only" aria-labelledby="channels-title">
          <h2 className="panel__title" id="channels-title">
            Notification delivery
          </h2>
          <p className="panel__subtitle">Telegram setup and event routing are managed by the Master account.</p>
          <div className="channels__grid">
            <DeliveryHistoryCard />
          </div>
        </section>
      )}

      <section className="settings-banner" aria-labelledby="notifications-banner-title">
        <span className="settings-banner__icon" aria-hidden="true">
          i
        </span>
        <div>
          <h2 className="settings-banner__title" id="notifications-banner-title">
            Notifications preview
          </h2>
          <p className="settings-banner__text">
            {isMaster
              ? 'The SmartSafe backend does not send Telegram notifications yet. Changes on this page are not saved, and the delivery history shows sample records.'
              : 'The SmartSafe backend does not send Telegram notifications yet, so the delivery history shows sample records.'}
          </p>
        </div>
      </section>

      <footer className="page-footer">SmartSafe dashboard · Design preview</footer>
    </div>
  )
}
