import type { ReactNode } from 'react'
import { PageHeader } from '../../../components/layout/PageHeader'
import { useT } from '../../../lib/i18n'
import type { MessageKey } from '../../../lib/i18n'
import { useCurrentUser } from '../../../lib/session'
import { SettingsTabs } from './SettingsTabs'
import type { SettingsTab } from './SettingsTabs'
import '../Settings.css'

const subtitles: Record<SettingsTab, { master: MessageKey; member: MessageKey }> = {
  profile: { master: 'settings.subtitle', member: 'settings.subtitle' },
  notifications: { master: 'notifications.subtitleMaster', member: 'notifications.subtitleMember' },
  'device-connection': { master: 'dc.subtitleMaster', member: 'dc.subtitleMember' },
}

// The header, tabs and footer stay mounted across the three Settings routes (App keys this
// layout once), so switching tabs slides the tab highlight and only the content below changes.
export function SettingsLayout({ active, children }: { active: SettingsTab; children: ReactNode }) {
  const t = useT()
  const user = useCurrentUser()
  if (!user) return null

  const subtitle = subtitles[active][user.role === 'master' ? 'master' : 'member']

  return (
    <div className="page settings">
      <PageHeader title={t('page.settings')} subtitle={t(subtitle)} />
      <SettingsTabs active={active} />
      {children}
      <footer className="page-footer">{t('common.footerSettings')}</footer>
    </div>
  )
}
