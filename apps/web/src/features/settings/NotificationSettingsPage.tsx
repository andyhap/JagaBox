import { useEffect } from 'react'
import { PageHeader } from '../../components/layout/PageHeader'
import { redirect } from '../../lib/router'
import { useCurrentUser } from '../../lib/session'
import { SettingsTabs } from './components/SettingsTabs'
import { DeliveryHistoryCard } from './notifications/DeliveryHistoryCard'
import { NotificationRoutingCard } from './notifications/NotificationRoutingCard'
import { TelegramCard } from './notifications/TelegramCard'
import './Settings.css'
import './notifications/Notifications.css'

// Settings / Notifications (docs/design/handoffs/settings-notifications-design-handoff.md).
// Frontend preview only: nothing on this page is saved or sent until the notification
// API exists. Only the Master manages notifications, decided by the project owner (7 Nov 2026).
export function NotificationSettingsPage() {
  const user = useCurrentUser()
  const isMaster = user?.role === 'master'

  useEffect(() => {
    if (user && !isMaster) redirect('/settings')
  }, [user, isMaster])

  if (!user || !isMaster) return null

  return (
    <div className="page settings">
      <PageHeader title="Settings" subtitle="Manage Telegram notifications and delivery preferences." />

      <SettingsTabs active="notifications" canManageNotifications />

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

      <section className="settings-banner" aria-labelledby="notifications-banner-title">
        <span className="settings-banner__icon" aria-hidden="true">
          i
        </span>
        <div>
          <h2 className="settings-banner__title" id="notifications-banner-title">
            Notifications preview
          </h2>
          <p className="settings-banner__text">
            The SmartSafe backend does not send Telegram notifications yet. Changes on this page are not saved, and
            the delivery history shows sample records.
          </p>
        </div>
      </section>

      <footer className="page-footer">SmartSafe dashboard · Design preview</footer>
    </div>
  )
}
