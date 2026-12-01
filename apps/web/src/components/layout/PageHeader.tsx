import { useDeviceConnection } from '../../features/settings/device-connection/deviceConnectionStore'
import { shellStatus } from '../../features/settings/device-connection/shellStatus'
import { nameInitial } from '../../features/settings/settingsForms'
import { useT } from '../../lib/i18n'
import { useCurrentUser } from '../../lib/session'
import { LanguageToggle } from '../ui/LanguageToggle'
import { ThemeToggle } from '../ui/ThemeToggle'

type PageHeaderProps = {
  title: string
  subtitle: string
}

export function PageHeader({ title, subtitle }: PageHeaderProps) {
  const t = useT()
  const user = useCurrentUser()
  const { connection, loadedAt } = useDeviceConnection()
  const status = shellStatus(connection, loadedAt, t)

  return (
    <header className="page-header">
      <div>
        <h1 className="page-header__title">{title}</h1>
        <p className="page-header__subtitle">{subtitle}</p>
      </div>

      <div className="page-header__actions">
        <LanguageToggle />
        <ThemeToggle />
        <div className="device-chip">
          <div className="device-chip__text">
            <p className="device-chip__name">{status.chipName}</p>
            <p className="device-chip__meta">
              <span className={`status-dot status-dot--${status.tone}`} aria-hidden="true" />
              {status.chipMeta}
            </p>
          </div>
          <span className="device-chip__avatar" aria-hidden="true">
            {nameInitial(user?.name ?? '')}
          </span>
        </div>
      </div>
    </header>
  )
}
