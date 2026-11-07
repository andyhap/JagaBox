import { useState } from 'react'
import type { FormEvent } from 'react'
import { TelegramIcon } from '../../../components/ui/icons'
import { ApiRequestError, errorMessage } from '../../../lib/api/client'
import { saveTelegramSettings, sendTelegramTest } from '../../../lib/api/endpoints'
import type { TelegramSettings } from '../../../lib/api/endpoints'
import { SettingsField } from '../components/SettingsField'
import { configState, failureReason } from './notificationLabels'

type TelegramCardProps = {
  telegram: TelegramSettings
  onSaved: (telegram: TelegramSettings) => void
  // A test message adds a row to the delivery history.
  onTested: () => void
}

type FieldErrors = { bot_token?: string; chat_id?: string }

/*
 * One bot sending to one Telegram group (handoff section 5). The Bot Token typed here goes
 * only to the API, which checks and encrypts it; the API never sends it back, so the field
 * starts empty and an empty field keeps the saved token.
 */
export function TelegramCard({ telegram, onSaved, onTested }: TelegramCardProps) {
  const [botToken, setBotToken] = useState('')
  const [chatId, setChatId] = useState(telegram.chat_id ?? '')
  // A first setup is meant to be switched on.
  const [deliveryEnabled, setDeliveryEnabled] = useState(telegram.configured ? telegram.enabled : true)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState<'saving' | 'testing' | null>(null)

  const state = configState(telegram)
  const hasSavedToken = telegram.configured && telegram.token_readable
  const canTest = hasSavedToken && busy === null

  const tokenHelper = hasSavedToken
    ? `Saved as ••••${telegram.bot_token_hint}. Leave empty to keep it.`
    : telegram.configured
      ? 'The saved token can no longer be read. Enter it again.'
      : 'From @BotFather. It is stored encrypted and never shown again.'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    setErrors({})
    setBusy('saving')
    try {
      const result = await saveTelegramSettings({
        ...(botToken.trim() && { bot_token: botToken.trim() }),
        chat_id: chatId.trim(),
        enabled: deliveryEnabled,
      })
      setBotToken('')
      onSaved(result.telegram)
      setNotice('Telegram settings saved.')
    } catch (error) {
      const fields = error instanceof ApiRequestError ? error.fields : {}
      if (fields.bot_token || fields.chat_id) {
        setErrors({ bot_token: fields.bot_token, chat_id: fields.chat_id })
        document.getElementById(fields.bot_token ? 'telegram-bot-token' : 'telegram-chat-id')?.focus()
      } else {
        setNotice(errorMessage(error))
      }
    } finally {
      setBusy(null)
    }
  }

  async function handleTest() {
    setNotice('')
    setBusy('testing')
    try {
      const { delivery } = await sendTelegramTest()
      setNotice(
        delivery.status === 'delivered'
          ? 'Test message delivered to the Telegram group.'
          : `Test message failed: ${failureReason(delivery.error_code)}.`,
      )
      onTested()
    } catch (error) {
      setNotice(errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="channel-card" aria-labelledby="telegram-title">
      <header className="channel-card__header">
        <span className="channel-card__mark" aria-hidden="true">
          <TelegramIcon className="channel-card__mark-icon channel-card__mark-icon--telegram" />
        </span>
        <div className="channel-card__heading">
          <h3 className="channel-card__title" id="telegram-title">
            Telegram
          </h3>
          <p className="channel-card__subtitle">
            {telegram.bot_username
              ? `Sending as @${telegram.bot_username} to one Telegram group.`
              : 'Send SmartSafe notifications to a Telegram group.'}
          </p>
        </div>
        <p className={`config-status config-status--${state.tone}`}>{state.label}</p>
      </header>

      <form className="telegram-form" noValidate onSubmit={handleSubmit}>
        <SettingsField
          id="telegram-bot-token"
          label="Bot token"
          type="password"
          autoComplete="off"
          placeholder={hasSavedToken ? `••••••••••••${telegram.bot_token_hint}` : 'Paste the bot token'}
          value={botToken}
          onChange={setBotToken}
          helper={tokenHelper}
          error={errors.bot_token}
        />
        <SettingsField
          id="telegram-chat-id"
          label="Chat ID (group)"
          autoComplete="off"
          placeholder="Enter Telegram group chat ID"
          value={chatId}
          onChange={setChatId}
          error={errors.chat_id}
        />

        <label className="switch-row">
          <button
            type="button"
            className="switch"
            role="switch"
            aria-checked={deliveryEnabled}
            onClick={() => setDeliveryEnabled((enabled) => !enabled)}
          >
            <span className="switch__knob" aria-hidden="true" />
          </button>
          <span className="switch-row__label">Telegram group delivery enabled</span>
        </label>

        <div className="telegram-form__actions">
          <button type="button" className="button button--soft" onClick={handleTest} disabled={!canTest}>
            {busy === 'testing' ? 'Sending…' : 'Test Telegram'}
          </button>
          <button type="submit" className="button button--primary" disabled={busy !== null}>
            {busy === 'saving' ? 'Saving…' : 'Configure Telegram'}
          </button>
        </div>
        <p className="settings-notice" role="status">
          {notice}
        </p>
      </form>
    </section>
  )
}
