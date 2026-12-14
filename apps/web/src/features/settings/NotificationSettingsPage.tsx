import { useEffect, useState } from 'react'
import { CardHeader } from '../../components/layout/CardHeader'
import { BellIcon, HistoryIcon } from '../../components/ui/icons'
import { errorMessage } from '../../lib/api/client'
import { fetchNotificationSettings } from '../../lib/api/endpoints'
import type { NotificationRoute, TelegramSettings } from '../../lib/api/endpoints'
import { getT, useT } from '../../lib/i18n'
import { useCurrentUser } from '../../lib/session'
import { DeliveryHistoryCard } from './notifications/DeliveryHistoryCard'
import { NotificationRoutingCard } from './notifications/NotificationRoutingCard'
import { TelegramCard } from './notifications/TelegramCard'
import './Settings.css'
import './notifications/Notifications.css'

// Settings / Notifications (docs/design/handoffs/settings-notifications-design-handoff.md,
// docs/system-design/api-contracts.md section 7). The Master manages Telegram and routing;
// a Member reads the delivery history only. Hiding the controls is a usability choice:
// the API enforces the same split.
export function NotificationSettingsPage() {
  const t = useT()
  const user = useCurrentUser()
  if (!user) return null

  const isMaster = user.role === 'master'

  return (
    <div className="settings-view">
      {isMaster ? (
        <MasterNotifications />
      ) : (
        <section className="panel settings-card channels channels--history-only" aria-labelledby="channels-title">
          <CardHeader
            id="channels-title"
            Icon={HistoryIcon}
            title={t('notifications.deliveryTitle')}
            subtitle={t('notifications.deliverySubtitle')}
          />
          <div className="channels__grid">
            <DeliveryHistoryCard />
          </div>
        </section>
      )}
    </div>
  )
}

type Settings = { telegram: TelegramSettings; routes: NotificationRoute[] }

function MasterNotifications() {
  const t = useT()
  const [settings, setSettings] = useState<Settings | null>(null)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [historyVersion, setHistoryVersion] = useState(0)

  useEffect(() => {
    let isCurrent = true
    fetchNotificationSettings()
      .then((result) => {
        if (isCurrent) setSettings(result)
      })
      .catch((error: unknown) => {
        if (isCurrent) setLoadError(errorMessage(error, getT()))
      })
    return () => {
      isCurrent = false
    }
  }, [loadAttempt])

  function retryLoading() {
    setLoadError('')
    setLoadAttempt((attempt) => attempt + 1)
  }

  const settingsState = loadError ? (
    <div className="card-row channel-card notifications-state" role="alert">
      <p>{t('notifications.loadTelegramFailed', { error: loadError })}</p>
      <button type="button" className="button button--secondary" onClick={retryLoading}>
        {t('common.tryAgain')}
      </button>
    </div>
  ) : (
    <p className="card-row channel-card notifications-state" role="status">
      {t('notifications.loadingTelegram')}
    </p>
  )

  return (
    <>
      <section className="panel settings-card channels" aria-labelledby="channels-title">
        <CardHeader
          id="channels-title"
          Icon={BellIcon}
          title={t('notifications.channelsTitle')}
          subtitle={t('notifications.channelsSubtitle')}
        />
        <div className="channels__grid">
          {settings ? (
            <TelegramCard
              telegram={settings.telegram}
              onSaved={(telegram) => setSettings((current) => current && { ...current, telegram })}
              onTested={() => setHistoryVersion((version) => version + 1)}
            />
          ) : (
            settingsState
          )}
          <DeliveryHistoryCard version={historyVersion} />
        </div>
      </section>

      {settings && (
        <NotificationRoutingCard
          routes={settings.routes}
          onSaved={(routes) => setSettings((current) => current && { ...current, routes })}
        />
      )}
    </>
  )
}
