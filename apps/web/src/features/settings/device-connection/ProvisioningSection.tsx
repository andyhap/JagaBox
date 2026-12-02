import { useState } from 'react'
import { CameraOutlineIcon, ChipIcon, InfoIcon, KeyIcon, PlusIcon, RefreshIcon, TrashIcon } from '../../../components/ui/icons'
import type { DeviceConnection, DeviceKind } from '../../../lib/api/endpoints'
import { componentKinds, componentText, keyStatusLabels, provisioningView } from './deviceConnectionStatus'
import type { KeyAction } from './deviceConnectionStatus'
import { KeyActionModal } from './KeyActionModal'
import { SectionHeader, StatusBadge } from './SectionParts'

type ProvisioningSectionProps = {
  connection: DeviceConnection
  onChanged: () => void
}

const kindIcons = { esp32: ChipIcon, esp32_cam: CameraOutlineIcon }

const doneMessages: Record<KeyAction, (name: string) => string> = {
  create: (name) => `Key created for the ${name}. Flash the board with it to connect.`,
  rotate: (name) => `Key rotated for the ${name}. The old key no longer works.`,
  revoke: (name) => `Key revoked for the ${name}.`,
}

// Master only; the page leaves this section out for a Member (handoff section 10).
export function ProvisioningSection({ connection, onChanged }: ProvisioningSectionProps) {
  const [dialog, setDialog] = useState<{ action: KeyAction; kind: DeviceKind } | null>(null)
  const [notice, setNotice] = useState('')

  function openDialog(action: KeyAction, kind: DeviceKind) {
    setNotice('')
    setDialog({ action, kind })
  }

  // Create and Rotate complete when the one-time key dialog closes, which removes the key from the DOM.
  function complete(action: KeyAction, kind: DeviceKind) {
    setDialog(null)
    setNotice(doneMessages[action](componentText[kind].name))
  }

  return (
    <section className="panel dc-section" aria-labelledby="dc-provisioning-title">
      <SectionHeader
        id="dc-provisioning-title"
        Icon={KeyIcon}
        title="Device Provisioning"
        subtitle="Kelola Device Key (device token) untuk tiap modul (create, rotate, revoke)."
        aside={
          <aside className="dc-info" aria-label="Device Key actions">
            <InfoIcon className="dc-info__icon" />
            <div>
              <p className="dc-info__title">Create / Rotate / Revoke perlu password Master.</p>
              <p className="dc-info__text">
                Setelah Rotate, key lama langsung nonaktif dan brankas Offline sampai board di-flash ulang. Setelah
                Revoke, board Belum terhubung.
              </p>
            </div>
          </aside>
        }
      />

      <ul className="dc-key-list">
        {componentKinds.map((kind) => {
          const view = provisioningView(connection, kind)
          const { name } = componentText[kind]
          const KindIcon = kindIcons[kind]
          const hiddenName = <span className="visually-hidden"> key for {name}</span>
          return (
            <li key={kind} className="dc-key-row">
              <span className="dc-key-row__icon" aria-hidden="true">
                <KindIcon className="dc-key-row__glyph" />
              </span>
              <span className="dc-key-row__name">{name}</span>
              <span className="dc-key-row__status">
                <StatusBadge {...keyStatusLabels[view.keyConfigured ? 'configured' : 'missing']} />
              </span>
              <span className="dc-key-row__actions">
                <button
                  type="button"
                  className="button dc-button dc-button--outline"
                  disabled={!view.canRotate}
                  onClick={() => openDialog('rotate', kind)}
                >
                  <RefreshIcon className="dc-button__icon" />
                  Rotate{hiddenName}
                </button>
                <button
                  type="button"
                  className="button dc-button dc-button--danger-outline"
                  disabled={!view.canRevoke}
                  onClick={() => openDialog('revoke', kind)}
                >
                  <TrashIcon className="dc-button__icon" />
                  Revoke{hiddenName}
                </button>
                <button
                  type="button"
                  className="button button--primary dc-button"
                  disabled={!view.canCreate}
                  onClick={() => openDialog('create', kind)}
                >
                  <PlusIcon className="dc-button__icon" />
                  Create{hiddenName}
                </button>
              </span>
            </li>
          )
        })}
      </ul>

      {!connection.smart_safe && (
        <p className="dc-section__note">Register the SmartSafe before creating Device Keys.</p>
      )}

      <p className="settings-notice" role="status">
        {notice}
      </p>

      {dialog && (
        <KeyActionModal
          key={`${dialog.action}-${dialog.kind}`}
          action={dialog.action}
          kind={dialog.kind}
          onCancel={() => setDialog(null)}
          onChanged={onChanged}
          onCompleted={() => complete(dialog.action, dialog.kind)}
        />
      )}
    </section>
  )
}
