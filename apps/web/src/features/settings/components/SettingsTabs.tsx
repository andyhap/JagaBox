import type { ReactNode } from 'react'
import { BellIcon, ChipIcon, UserIcon } from '../../../components/ui/icons'
import { useT } from '../../../lib/i18n'
import { followLink } from '../../../lib/router'

type SettingsTab = 'profile' | 'notifications' | 'device-connection'

type SettingsTabsProps = {
  active: SettingsTab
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

export function SettingsTabs({ active }: SettingsTabsProps) {
  const t = useT()
  return (
    <nav className="settings-tabs" aria-label={t('settings.tabsLabel')}>
      <TabLink path="/settings" isActive={active === 'profile'}>
        <UserIcon className="settings-tab__icon" />
        {t('settings.tab.profile')}
      </TabLink>
      {/* Everyone can open it; a Member sees the delivery history only. */}
      <TabLink path="/settings/notifications" isActive={active === 'notifications'}>
        <BellIcon className="settings-tab__icon" />
        {t('settings.tab.notifications')}
      </TabLink>
      {/* Everyone can open it; a Member sees the status sections only. */}
      <TabLink path="/settings/device-connection" isActive={active === 'device-connection'}>
        <ChipIcon className="settings-tab__icon" />
        {t('settings.tab.deviceConnection')}
      </TabLink>
    </nav>
  )
}
