import { useState } from 'react'
import { TelegramIcon } from '../../../components/ui/icons'
import { SettingsField } from '../components/SettingsField'
import { BACKEND_NOT_CONNECTED } from './demoData'

/*
 * One bot sending to one Telegram group (handoff section 5). The Bot Token never leaves
 * this form: there is no API to send it to yet, and it must only ever go to the backend.
 */
export function TelegramCard() {
  const [botToken, setBotToken] = useState('')
  const [chatId, setChatId] = useState('')
  const [deliveryEnabled, setDeliveryEnabled] = useState(true)
  const [notice, setNotice] = useState('')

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
          <p className="channel-card__subtitle">Send SmartSafe notifications to a Telegram group.</p>
        </div>
        <p className="config-status">Not configured</p>
      </header>

      <form
        className="telegram-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          setNotice(`Not saved. ${BACKEND_NOT_CONNECTED}`)
        }}
      >
        <SettingsField
          id="telegram-bot-token"
          label="Bot token"
          type="password"
          autoComplete="off"
          placeholder="••••••••••••••••••"
          value={botToken}
          onChange={setBotToken}
        />
        <SettingsField
          id="telegram-chat-id"
          label="Chat ID (group)"
          autoComplete="off"
          placeholder="Enter Telegram group chat ID"
          value={chatId}
          onChange={setChatId}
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
          <button
            type="button"
            className="button button--soft"
            onClick={() => setNotice(`No test message was sent. ${BACKEND_NOT_CONNECTED}`)}
          >
            Test Telegram
          </button>
          <button type="submit" className="button button--primary">
            Configure Telegram
          </button>
        </div>
        <p className="settings-notice" role="status">
          {notice}
        </p>
      </form>
    </section>
  )
}
