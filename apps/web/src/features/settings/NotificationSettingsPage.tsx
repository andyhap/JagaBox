import { useEffect, useState } from 'react'
import { PageHeader } from '../../components/layout/PageHeader'
import { errorMessage } from '../../lib/api/client'
import { fetchNotificationSettings } from '../../lib/api/endpoints'
import type { NotificationRoute, TelegramSettings } from '../../lib/api/endpoints'
import { getT, useT } from '../../lib/i18n'
import { useCurrentUser } from '../../lib/session'
import { SettingsTabs } from './components/SettingsTabs'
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
    <div className="page settings">
      <PageHeader
        title={t('page.settings')}
        subtitle={t(isMaster ? 'notifications.subtitleMaster' : 'notifications.subtitleMember')}
      />

      <SettingsTabs active="notifications" />

      {isMaster ? (
        <MasterNotifications />
      ) : (
        <section className="panel settings-card channels channels--history-only" aria-labelledby="channels-title">
          <h2 className="panel__title" id="channels-title">
            {t('notifications.deliveryTitle')}
          </h2>
          <p className="panel__subtitle">{t('notifications.deliverySubtitle')}</p>
          <div className="channels__grid">
            <DeliveryHistoryCard />
          </div>
        </section>
      )}

      <footer className="page-footer">{t('common.footerSettings')}</footer>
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
    <div className="channel-card notifications-state" role="alert">
      <p>{t('notifications.loadTelegramFailed', { error: loadError })}</p>
      <button type="button" className="button button--soft" onClick={retryLoading}>
        {t('common.tryAgain')}
      </button>
    </div>
  ) : (
    <p className="channel-card notifications-state" role="status">
      {t('notifications.loadingTelegram')}
    </p>
  )

  return (
    <>
      <section className="panel settings-card channels" aria-labelledby="channels-title">
        <h2 className="panel__title" id="channels-title">
          {t('notifications.channelsTitle')}
        </h2>
        <p className="panel__subtitle">{t('notifications.channelsSubtitle')}</p>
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
