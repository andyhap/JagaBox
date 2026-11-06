import type { ReactNode } from 'react'
import { BellIcon, ChipIcon, UserIcon } from '../../../components/ui/icons'
import { followLink } from '../../../lib/router'

type SettingsTab = 'profile' | 'notifications'

type SettingsTabsProps = {
  active: SettingsTab
  // Hiding the tab is only a usability choice; the notification API will enforce it too.
  canManageNotifications: boolean
}

function TabLink({ path, isActive, children }: { path: string; isActive: boolean; children: ReactNode }) {
  return (
    <a
      className={`settings-tab${isActive ? ' is-active' : ''}`}
      href={path}
      aria-current={isActive ? 'page' : undefined}
      onClick={(event) => followLink(event, path)}
    >
      {children}
    </a>
  )
}

function UnavailableTab({ reason, children }: { reason: string; children: ReactNode }) {
  return (
    <span className="settings-tab" aria-disabled="true">
      {children}
      <span className="visually-hidden"> ({reason})</span>
    </span>
  )
}

export function SettingsTabs({ active, canManageNotifications }: SettingsTabsProps) {
  const notifications = (
    <>
      <BellIcon className="settings-tab__icon" />
      Notifications
    </>
  )

  return (
    <nav className="settings-tabs" aria-label="Settings sections">
      <TabLink path="/settings" isActive={active === 'profile'}>
        <UserIcon className="settings-tab__icon" />
        Profile
      </TabLink>
      {canManageNotifications ? (
        <TabLink path="/settings/notifications" isActive={active === 'notifications'}>
          {notifications}
        </TabLink>
      ) : (
        <UnavailableTab reason="Master account only">{notifications}</UnavailableTab>
      )}
      {/* Still being redesigned, so it stays visible but unavailable. */}
      <UnavailableTab reason="not available in this preview">
        <ChipIcon className="settings-tab__icon" />
        Device connection
      </UnavailableTab>
    </nav>
  )
}
