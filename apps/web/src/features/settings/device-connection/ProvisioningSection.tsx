import { useState } from 'react'
import { CameraOutlineIcon, ChipIcon, InfoIcon, KeyIcon, PlusIcon, RefreshIcon, TrashIcon } from '../../../components/ui/icons'
import type { DeviceConnection, DeviceKind } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import type { MessageKey } from '../../../lib/i18n'
import { componentKinds, componentNames, keyStatusLabels, provisioningView } from './deviceConnectionStatus'
import type { KeyAction } from './deviceConnectionStatus'
import { KeyActionModal } from './KeyActionModal'
import { CardHeader } from '../../../components/layout/CardHeader'
import { StatusBadge } from './SectionParts'

type ProvisioningSectionProps = {
  connection: DeviceConnection
  onChanged: () => void
}

const kindIcons = { esp32: ChipIcon, esp32_cam: CameraOutlineIcon }

const doneMessages: Record<KeyAction, MessageKey> = {
  create: 'dc.provisioning.created',
  rotate: 'dc.provisioning.rotated',
  revoke: 'dc.provisioning.revoked',
}

// Master only; the page leaves this section out for a Member (handoff section 10).
export function ProvisioningSection({ connection, onChanged }: ProvisioningSectionProps) {
  const t = useT()
  const [dialog, setDialog] = useState<{ action: KeyAction; kind: DeviceKind } | null>(null)
  const [notice, setNotice] = useState('')

  function openDialog(action: KeyAction, kind: DeviceKind) {
    setNotice('')
    setDialog({ action, kind })
  }

  // Create and Rotate complete when the one-time key dialog closes, which removes the key from the DOM.
  function complete(action: KeyAction, kind: DeviceKind) {
    setDialog(null)
    setNotice(t(doneMessages[action], { name: componentNames[kind] }))
  }

  return (
    <section className="panel dc-section" aria-labelledby="dc-provisioning-title">
      <CardHeader
        id="dc-provisioning-title"
        Icon={KeyIcon}
        title={t('dc.provisioning.title')}
        subtitle={t('dc.provisioning.subtitle')}
      />

      <ul className="dc-key-list">
        {componentKinds.map((kind) => {
          const view = provisioningView(connection, kind)
          const name = componentNames[kind]
          const KindIcon = kindIcons[kind]
          const hiddenName = <span className="visually-hidden">{t('dc.provisioning.keyFor', { name })}</span>
          return (
            <li key={kind} className="card-row dc-key-row">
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
                  className="button button--compact button--secondary"
                  disabled={!view.canRotate}
                  onClick={() => openDialog('rotate', kind)}
                >
                  <RefreshIcon className="button__icon" />
                  {t('dc.provisioning.rotate')}
                  {hiddenName}
                </button>
                <button
                  type="button"
                  className="button button--compact button--danger-soft"
                  disabled={!view.canRevoke}
                  onClick={() => openDialog('revoke', kind)}
                >
                  <TrashIcon className="button__icon" />
                  {t('dc.provisioning.revoke')}
                  {hiddenName}
                </button>
                <button
                  type="button"
                  className="button button--compact button--primary"
                  disabled={!view.canCreate}
                  onClick={() => openDialog('create', kind)}
                >
                  <PlusIcon className="button__icon" />
                  {t('dc.provisioning.create')}
                  {hiddenName}
                </button>
              </span>
            </li>
          )
        })}
      </ul>

      {/* Below the keys, so the header lines up with every other card header. */}
      <aside className="dc-info" aria-label={t('dc.provisioning.infoLabel')}>
        <InfoIcon className="dc-info__icon" />
        <div>
          <p className="dc-info__title">{t('dc.provisioning.infoTitle')}</p>
          <p className="dc-info__text">{t('dc.provisioning.infoText')}</p>
        </div>
      </aside>

      {!connection.smart_safe && (
        <p className="dc-section__note">{t('dc.provisioning.registerFirst')}</p>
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
