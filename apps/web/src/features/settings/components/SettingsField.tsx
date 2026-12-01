import { useState } from 'react'
import { EyeIcon } from '../../../components/ui/icons'
import { useT } from '../../../lib/i18n'

type SettingsFieldProps = {
  id: string
  label: string
  value: string
  onChange?: (value: string) => void
  type?: 'text' | 'email' | 'password'
  name?: string
  autoComplete?: string
  placeholder?: string
  helper?: string
  error?: string
  readOnly?: boolean
  inputMode?: 'text' | 'numeric'
  maxLength?: number
}

export function SettingsField({
  id,
  label,
  value,
  onChange,
  type = 'text',
  name,
  autoComplete,
  placeholder,
  helper,
  error,
  readOnly,
  inputMode,
  maxLength,
}: SettingsFieldProps) {
  const t = useT()
  const [revealed, setRevealed] = useState(false)
  const isPassword = type === 'password'
  const hint = error ?? helper
  const hintId = `${id}-hint`

  return (
    <div className="settings-field">
      <label className="settings-field__label" htmlFor={id}>
        {label}
      </label>
      <div
        className={`settings-field__control${error ? ' is-invalid' : ''}${readOnly ? ' is-readonly' : ''}`}
      >
        <input
          id={id}
          className="settings-field__input"
          type={isPassword && revealed ? 'text' : type}
          name={name}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          readOnly={readOnly}
          inputMode={inputMode}
          maxLength={maxLength}
          onChange={(event) => onChange?.(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={hint ? hintId : undefined}
        />
        {isPassword && (
          <button
            type="button"
            className="settings-field__toggle"
            onClick={() => setRevealed((shown) => !shown)}
            aria-label={t(revealed ? 'common.hideField' : 'common.showField', { label: label.toLowerCase() })}
            aria-pressed={revealed}
            aria-controls={id}
          >
            <EyeIcon className="settings-field__toggle-icon" crossed={revealed} />
          </button>
        )}
      </div>
      {hint && (
        <p className={error ? 'settings-field__error' : 'settings-field__helper'} id={hintId}>
          {hint}
        </p>
      )}
    </div>
  )
}
