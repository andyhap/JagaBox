import { AlertTriangleIcon, CheckCircleIcon, MinusCircleIcon, PulseIcon, RefreshIcon } from '../../../components/ui/icons'
import type { DeviceDiagnostics } from '../../../lib/api/endpoints'
import { checkLabels, diagnosticChecks, formatDeviceTime } from './deviceConnectionStatus'
import type { CheckState } from './deviceConnectionStatus'
import { SectionHeader, StatusBadge } from './SectionParts'

type DiagnosticsSectionProps = {
  diagnostics: DeviceDiagnostics
  // When the page last loaded the status; also the reference time for Stale.
  loadedAt: number
}

const stateIcons: Record<CheckState, typeof CheckCircleIcon> = {
  ok: CheckCircleIcon,
  warning: AlertTriangleIcon,
  no_data: MinusCircleIcon,
}

// Health checks only, never sensor values (handoff section 8). No test buttons: the board
// starts every exchange, so the page can only report what the API last received.
export function DiagnosticsSection({ diagnostics, loadedAt }: DiagnosticsSectionProps) {
  return (
    <section className="panel dc-section" aria-labelledby="dc-diagnostics-title">
      <SectionHeader
        id="dc-diagnostics-title"
        Icon={PulseIcon}
        title="Device Diagnostics"
        subtitle="Pemeriksaan kesehatan perangkat dan aliran data. Diperbarui otomatis setiap 15 detik."
        aside={
          <p className="dc-updated">
            <RefreshIcon className="dc-updated__icon" />
            Terakhir diperbarui: {formatDeviceTime(new Date(loadedAt).toISOString(), loadedAt)}
          </p>
        }
      />

      <ul className="dc-checks">
        {diagnosticChecks(diagnostics, loadedAt).map((check) => {
          const Icon = stateIcons[check.state]
          return (
            <li key={check.id} className={`dc-check dc-check--${check.state}`}>
              <Icon className="dc-check__icon" />
              <div className="dc-check__text">
                <p className="dc-check__name">{check.name}</p>
                <p className="dc-check__description">{check.description}</p>
              </div>
              <div className="dc-check__result">
                <StatusBadge {...checkLabels[check.state]} />
                <p className="dc-check__detail">{check.detail}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
