import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { ApiRequestError } from '../../../lib/api/client'
import { createDeviceKey, revokeDeviceKey, rotateDeviceKey } from '../../../lib/api/endpoints'
import type { DeviceKind, IssuedDeviceKey } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import type { Translate } from '../../../lib/i18n'
import { SettingsField } from '../components/SettingsField'
import { actionErrorMessage, componentNames, passwordFieldError } from './deviceConnectionStatus'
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

function actionCopy(action: KeyAction, name: string, kind: DeviceKind, t: Translate) {
  switch (action) {
    case 'create':
      return {
        title: t('dc.key.createTitle', { name }),
        description: t('dc.key.createText', { name }),
        submit: t('dc.key.createSubmit'),
        busy: t('dc.key.creating'),
      }
    case 'rotate':
      return {
        title: t('dc.key.rotateTitle', { name }),
        description: t('dc.key.rotateText', { name }),
        submit: t('dc.key.rotateSubmit'),
        busy: t('dc.key.rotating'),
      }
    case 'revoke':
      return {
        title: t('dc.key.revokeTitle', { name }),
        description: t('dc.key.revokeText', { name }) + (kind === 'esp32' ? t('dc.key.revokeInactive') : ''),
        submit: t('dc.key.revokeSubmit'),
        busy: t('dc.key.revoking'),
      }
  }
}

// Places the file name in its <code> element inside a translated sentence.
function withFile(sentence: string, file: string) {
  const [before, after = ''] = sentence.split('{file}')
  return (
    <>
      {before}
      <code>{file}</code>
      {after}
    </>
  )
}

const requests = { create: createDeviceKey, rotate: rotateDeviceKey }

export function KeyActionModal({ action, kind, onCancel, onChanged, onCompleted }: KeyActionModalProps) {
  const t = useT()
  const [password, setPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string>()
  const [notice, setNotice] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  // Held only in this component: closing the dialog discards the key for good.
  const [issuedKey, setIssuedKey] = useState<IssuedDeviceKey | null>(null)

  const name = componentNames[kind]
  const copy = actionCopy(action, name, kind, t)

  function showPasswordError(message: string) {
    setPasswordError(message)
    document.getElementById(PASSWORD_FIELD_ID)?.focus()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    if (!password) {
      showPasswordError(t('validation.password'))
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
      const fieldMessage = passwordFieldError(error, t)
      if (fieldMessage) showPasswordError(fieldMessage)
      else setNotice(actionErrorMessage(error, t))
      if (error instanceof ApiRequestError && error.status === 409) onChanged()
    } finally {
      setIsBusy(false)
    }
  }

  async function handleCopy(deviceKey: string) {
    try {
      await navigator.clipboard.writeText(deviceKey)
      setNotice(t('dc.key.copied'))
    } catch {
      setNotice(t('dc.key.copyFailed'))
    }
  }

  if (issuedKey) {
    return (
      <Modal
        title={t('dc.key.issuedTitle', { name })}
        description={t('dc.key.issuedText')}
        dismissable={false}
        className="dc-key-modal"
      >
        <div className="modal__body">
          <SettingsField
            id="device-key-value"
            label={t('dc.key.label')}
            value={issuedKey.device_key}
            autoComplete="off"
            readOnly
          />
          <ol className="dc-key-steps">
            <li>{withFile(t('dc.key.stepPaste', { name }), 'secrets.h')}</li>
            <li>{t('dc.key.stepFlash', { name })}</li>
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
            {t('dc.key.copy')}
          </button>
          <button type="button" className="button button--primary" onClick={onCompleted}>
            {t('common.done')}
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
            label={t('dc.key.masterPassword')}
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
            {t('common.cancel')}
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
