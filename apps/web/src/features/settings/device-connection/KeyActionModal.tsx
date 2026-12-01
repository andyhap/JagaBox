import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { ApiRequestError } from '../../../lib/api/client'
import { createDeviceKey, revokeDeviceKey, rotateDeviceKey } from '../../../lib/api/endpoints'
import type { DeviceKind, IssuedDeviceKey } from '../../../lib/api/endpoints'
import { SettingsField } from '../components/SettingsField'
import { actionErrorMessage, componentText, passwordFieldError } from './deviceConnectionStatus'
import type { KeyAction } from './deviceConnectionStatus'

type KeyActionModalProps = {
  action: KeyAction
  kind: DeviceKind
  onCancel: () => void
  // The key state changed (or turned out different): the page reloads its status.
  onChanged: () => void
  // Revoke succeeded, or the one-time key dialog was closed after Create or Rotate.
  onCompleted: () => void
}

const PASSWORD_FIELD_ID = 'device-key-password'

function actionCopy(action: KeyAction, name: string, kind: DeviceKind) {
  switch (action) {
    case 'create':
      return {
        title: `Create key for ${name}`,
        description: `Enter your Master password to create a Device Key for the ${name}. The key is shown once, right after it is created.`,
        submit: 'Create key',
        busy: 'Creating…',
      }
    case 'rotate':
      return {
        title: `Rotate key for ${name}`,
        description: `The current key stops working immediately. The ${name} shows as Offline until it is flashed with the new key, which is shown once.`,
        submit: 'Rotate key',
        busy: 'Rotating…',
      }
    case 'revoke':
      return {
        title: `Revoke key for ${name}`,
        description: `The ${name} can no longer reach the SmartSafe API and shows as Belum terhubung until it gets a new key.${
          kind === 'esp32' ? ' The SmartSafe becomes Inactive.' : ''
        }`,
        submit: 'Revoke key',
        busy: 'Revoking…',
      }
  }
}

const requests = { create: createDeviceKey, rotate: rotateDeviceKey }

export function KeyActionModal({ action, kind, onCancel, onChanged, onCompleted }: KeyActionModalProps) {
  const [password, setPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string>()
  const [notice, setNotice] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  // Held only in this component: closing the dialog discards the key for good.
  const [issuedKey, setIssuedKey] = useState<IssuedDeviceKey | null>(null)

  const { name } = componentText[kind]
  const copy = actionCopy(action, name, kind)

  function showPasswordError(message: string) {
    setPasswordError(message)
    document.getElementById(PASSWORD_FIELD_ID)?.focus()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    if (!password) {
      showPasswordError('Enter your password.')
      return
    }
    setPasswordError(undefined)

    setIsBusy(true)
    setNotice(copy.busy)
    try {
      if (action === 'revoke') {
        await revokeDeviceKey(kind, password)
        onChanged()
        onCompleted()
        return
      }
      const { key } = await requests[action](kind, password)
      setPassword('')
      setNotice('')
      setIssuedKey(key)
      // The key stays on screen even if this reload fails.
      onChanged()
    } catch (error) {
      setNotice('')
      const fieldMessage = passwordFieldError(error)
      if (fieldMessage) showPasswordError(fieldMessage)
      else setNotice(actionErrorMessage(error))
      if (error instanceof ApiRequestError && error.status === 409) onChanged()
    } finally {
      setIsBusy(false)
    }
  }

  async function handleCopy(deviceKey: string) {
    try {
      await navigator.clipboard.writeText(deviceKey)
      setNotice('Key copied.')
    } catch {
      setNotice('Could not copy automatically. Select the key and copy it.')
    }
  }

  if (issuedKey) {
    return (
      <Modal
        title={`Device key for ${name}`}
        description="Copy this key now. It cannot be shown again after you close this dialog."
        dismissable={false}
        className="dc-key-modal"
      >
        <div className="modal__body">
          <SettingsField
            id="device-key-value"
            label="Device key"
            value={issuedKey.device_key}
            autoComplete="off"
            readOnly
          />
          <ol className="dc-key-steps">
            <li>
              Paste the key into the local <code>secrets.h</code> for the {name}.
            </li>
            <li>Re-flash the {name} over USB.</li>
          </ol>
        </div>

        <p className="modal__notice" role="status">
          {notice}
        </p>

        <div className="modal__actions">
          <button
            type="button"
            className="button button--secondary"
            onClick={() => handleCopy(issuedKey.device_key)}
            autoFocus
          >
            Copy key
          </button>
          <button type="button" className="button button--primary" onClick={onCompleted}>
            Done
          </button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={copy.title} description={copy.description} onClose={isBusy ? undefined : onCancel}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal__body">
          <SettingsField
            id={PASSWORD_FIELD_ID}
            label="Master password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            error={passwordError}
          />
        </div>

        <p className="modal__notice" role="status">
          {notice}
        </p>

        <div className="modal__actions">
          <button type="button" className="button button--ghost" onClick={onCancel} disabled={isBusy}>
            Cancel
          </button>
          <button
            type="submit"
            className={`button ${action === 'create' ? 'button--primary' : 'button--danger'}`}
            disabled={isBusy}
          >
            {isBusy ? copy.busy : copy.submit}
          </button>
        </div>
      </form>
    </Modal>
  )
}
