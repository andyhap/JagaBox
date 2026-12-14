import { AccountSecurityCard } from './components/AccountSecurityCard'
import { ManageAccountsCard } from './components/ManageAccountsCard'
import { ProfileCard } from './components/ProfileCard'
import { useT } from '../../lib/i18n'
import { useCurrentUser } from '../../lib/session'
import './Settings.css'

export function SettingsPage() {
  const t = useT()
  const user = useCurrentUser()
  if (!user) return null

  // Hiding controls is only a usability choice; the backend enforces each role.
  const isMaster = user.role === 'master'

  return (
    <div className="settings-view">
      <ProfileCard user={user} canEdit={isMaster} />
      {isMaster && <ManageAccountsCard currentAccountId={user.id} />}
      <AccountSecurityCard />

      <section className="settings-banner" aria-labelledby="settings-banner-title">
        <span className="settings-banner__icon" aria-hidden="true">
          i
        </span>
        <div>
          <h2 className="settings-banner__title" id="settings-banner-title">
            {t('settings.bannerTitle')}
          </h2>
          <p className="settings-banner__text">{t('settings.bannerText')}</p>
        </div>
      </section>
    </div>
  )
}
