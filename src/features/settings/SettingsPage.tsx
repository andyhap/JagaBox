import { PageHeader } from '../../components/layout/PageHeader'
import { BellIcon, ChipIcon, UserIcon } from '../../components/ui/icons'
import { AccountSecurityCard } from './components/AccountSecurityCard'
import { ManageAccountsCard } from './components/ManageAccountsCard'
import { ProfileCard } from './components/ProfileCard'
import { demoAccounts, demoCurrentAccount } from './demoData'
import './Settings.css'

export function SettingsPage() {
  // Hiding controls is only a usability choice; the backend will enforce each role.
  const isMaster = demoCurrentAccount.role === 'master'

  return (
    <div className="page settings">
      <PageHeader title="Settings" subtitle="Manage your profile and account security." />

      <nav className="settings-tabs" aria-label="Settings sections">
        <span className="settings-tab is-active" aria-current="page">
          <UserIcon className="settings-tab__icon" />
          Profile
        </span>
        {/* These tabs are still being redesigned, so they stay visible but unavailable. */}
        <span className="settings-tab" aria-disabled="true">
          <BellIcon className="settings-tab__icon" />
          Notifications
          <span className="visually-hidden"> (not available in this preview)</span>
        </span>
        <span className="settings-tab" aria-disabled="true">
          <ChipIcon className="settings-tab__icon" />
          Device connection
          <span className="visually-hidden"> (not available in this preview)</span>
        </span>
      </nav>

      <ProfileCard account={demoCurrentAccount} canEdit={isMaster} />
      {isMaster && <ManageAccountsCard accounts={demoAccounts} currentAccountId={demoCurrentAccount.id} />}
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
            Profile, password, and session actions will be connected to the SmartSafe backend.
          </p>
        </div>
      </section>

      <footer className="page-footer">SmartSafe · Settings · Design preview only</footer>
    </div>
  )
}
