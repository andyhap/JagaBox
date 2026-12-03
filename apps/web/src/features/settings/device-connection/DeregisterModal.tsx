import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { ApiRequestError, fieldErrors } from '../../../lib/api/client'
import { deregisterSmartSafe } from '../../../lib/api/endpoints'
import type { DeviceConnection } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import { SettingsField } from '../components/SettingsField'
import { actionErrorMessage } from './deviceConnectionStatus'

type DeregisterModalProps = {
  deviceId: string
  onClose: () => void
  onDeregistered: (connection: DeviceConnection) => void
  onStale: () => void
}

const ID_FIELD = 'deregister-device-id'
const PASSWORD_ID = 'deregister-password'

// JB-014: cannot be undone, so the Master types the Device ID and the password again.
export function DeregisterModal({ deviceId, onClose, onDeregistered, onStale }: DeregisterModalProps) {
  const t = useT()
  const [typedId, setTypedId] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ id?: string; password?: string }>({})
  const [notice, setNotice] = useState('')
  const [isWorking, setIsWorking] = useState(false)

  function showErrors(next: { id?: string; password?: string }) {
    setErrors(next)
    document.getElementById(next.id ? ID_FIELD : PASSWORD_ID)?.focus()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    const next = {
      id: typedId.trim().toUpperCase() === deviceId ? undefined : t('dc.registered.deregisterIdMismatch'),
      password: password ? undefined : t('validation.password'),
    }
    if (next.id || next.password) {
      showErrors(next)
      return
    }
    setErrors({})
    setIsWorking(true)
    try {
      onDeregistered(await deregisterSmartSafe(deviceId, password))
    } catch (caught) {
      const fields = fieldErrors(caught, t)
      if (fields.device_id || fields.current_password) {
        showErrors({ id: fields.device_id, password: fields.current_password })
      } else {
        setNotice(t('dc.registered.deregisterFailed', { error: actionErrorMessage(caught, t) }))
      }
      if (caught instanceof ApiRequestError && caught.code === 'not_registered') onStale()
      setIsWorking(false)
    }
  }

  return (
    <Modal
      title={t('dc.registered.deregisterTitle')}
      description={t('dc.registered.deregisterText')}
      onClose={isWorking ? undefined : onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal__body">
          <SettingsField
            id={ID_FIELD}
            label={t('dc.registered.deregisterIdLabel', { id: deviceId })}
            autoComplete="off"
            placeholder={deviceId}
            value={typedId}
            onChange={setTypedId}
            error={errors.id}
          />
          <SettingsField
            id={PASSWORD_ID}
            label={t('dc.key.masterPassword')}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            error={errors.password}
          />
        </div>

        <p className="modal__notice" role="status">
          {notice}
        </p>

        <div className="modal__actions">
          <button type="button" className="button button--ghost" onClick={onClose} disabled={isWorking}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="button button--danger" disabled={isWorking}>
            {isWorking ? t('dc.registered.deregistering') : t('dc.registered.deregisterConfirm')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
