import { PageHeader } from '../../components/layout/PageHeader'
import { AccountSecurityCard } from './components/AccountSecurityCard'
import { ManageAccountsCard } from './components/ManageAccountsCard'
import { ProfileCard } from './components/ProfileCard'
import { SettingsTabs } from './components/SettingsTabs'
import { useCurrentUser } from '../../lib/session'
import './Settings.css'

export function SettingsPage() {
  const user = useCurrentUser()
  if (!user) return null

  // Hiding controls is only a usability choice; the backend enforces each role.
  const isMaster = user.role === 'master'

  return (
    <div className="page settings">
      <PageHeader title="Settings" subtitle="Manage your profile and account security." />

      <SettingsTabs active="profile" canManageNotifications={isMaster} />

      <ProfileCard user={user} canEdit={isMaster} />
      {isMaster && <ManageAccountsCard currentAccountId={user.id} />}
      <AccountSecurityCard />

      <section className="settings-banner" aria-labelledby="settings-banner-title">
        <span className="settings-banner__icon" aria-hidden="true">
          i
        </span>
        <div>
          <h2 className="settings-banner__title" id="settings-banner-title">
            Account security
          </h2>
          <p className="settings-banner__text">
            Profile, password, and session actions are securely handled by the SmartSafe backend.
          </p>
        </div>
      </section>

      <footer className="page-footer">SmartSafe · Settings</footer>
    </div>
  )
}
