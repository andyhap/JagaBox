import type { CSSProperties, ReactNode } from 'react'
import { BellIcon, ChipIcon, UserIcon } from '../../../components/ui/icons'
import { useT } from '../../../lib/i18n'
import { followLink } from '../../../lib/router'

export type SettingsTab = 'profile' | 'notifications' | 'device-connection'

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

const tabOrder: SettingsTab[] = ['profile', 'notifications', 'device-connection']

export function SettingsTabs({ active }: SettingsTabsProps) {
  const t = useT()
  // One highlight slides between the tabs; it needs the tabs to stay mounted (SettingsLayout).
  const indicatorStyle = { '--tab-index': tabOrder.indexOf(active) } as CSSProperties
  return (
    <nav className="settings-tabs" aria-label={t('settings.tabsLabel')}>
      <span className="settings-tabs__indicator" style={indicatorStyle} aria-hidden="true" />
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
