import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useT } from '../../lib/i18n'
import { CheckIcon, ChevronIcon, SearchIcon } from './icons'
import './FilterControls.css'

type SearchFieldProps = {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
}

export function SearchField({ label, placeholder, value, onChange }: SearchFieldProps) {
  return (
    <label className="search-field">
      <SearchIcon className="search-field__icon" />
      <span className="visually-hidden">{label}</span>
      <input
        className="search-field__input"
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
      />
    </label>
  )
}

export type SelectOption = { value: string; label: string }

type SelectFieldProps = {
  label: string
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
}

/*
 * Themed dropdown in the ARIA "collapsible listbox" pattern: the button opens a listbox that
 * takes focus and tracks the highlighted option with aria-activedescendant. Arrow keys, Home,
 * End, Enter or Space to choose; Escape, Tab, or a click outside closes it.
 */
export function SelectField({ label, value, options, onChange }: SelectFieldProps) {
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )

  useEffect(() => {
    if (!isOpen) return
    listRef.current?.focus()
    const closeOnOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutside)
    return () => document.removeEventListener('pointerdown', closeOnOutside)
  }, [isOpen])

  useEffect(() => {
    if (isOpen) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [isOpen, active])

  const open = () => {
    setActive(selectedIndex)
    setIsOpen(true)
  }

  const close = () => {
    setIsOpen(false)
    buttonRef.current?.focus()
  }

  const choose = (index: number) => {
    onChange(options[index].value)
    close()
  }

  const onButtonKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      open()
    }
  }

  const onListKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const last = options.length - 1
    const moves: Record<string, () => number> = {
      ArrowDown: () => Math.min(active + 1, last),
      ArrowUp: () => Math.max(active - 1, 0),
      Home: () => 0,
      End: () => last,
    }
    if (moves[event.key]) {
      event.preventDefault()
      setActive(moves[event.key]())
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      choose(active)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'Tab') {
      setIsOpen(false)
    }
  }

  return (
    <div className={`filter-field${isOpen ? ' is-open' : ''}`} ref={rootRef}>
      <button
        type="button"
        className="filter-field__button"
        ref={buttonRef}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => (isOpen ? close() : open())}
        onKeyDown={onButtonKeyDown}
      >
        <span className="filter-field__label" id={`${id}-label`}>
          {label}
        </span>
        <span className="filter-field__value" id={`${id}-value`}>
          {options[selectedIndex]?.label}
        </span>
        <ChevronIcon className="filter-field__chevron" />
      </button>

      {isOpen && (
        <ul
          className="filter-field__list"
          ref={listRef}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={`${id}-label`}
          aria-activedescendant={`${id}-option-${active}`}
          onKeyDown={onListKeyDown}
          onBlur={(event) => {
            if (!rootRef.current?.contains(event.relatedTarget)) setIsOpen(false)
          }}
        >
          {options.map((option, index) => (
            <li
              key={option.value}
              id={`${id}-option-${index}`}
              className={`filter-field__option${index === active ? ' is-active' : ''}`}
              role="option"
              aria-selected={index === selectedIndex}
              onClick={() => choose(index)}
              onPointerMove={() => setActive(index)}
            >
              <span className="filter-field__option-label">{option.label}</span>
              {index === selectedIndex && <CheckIcon className="filter-field__check" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type ClearFiltersButtonProps = {
  disabled: boolean
  onClick: () => void
}

export function ClearFiltersButton({ disabled, onClick }: ClearFiltersButtonProps) {
  const t = useT()
  return (
    <button type="button" className="filter-toolbar__clear" onClick={onClick} disabled={disabled}>
      {t('filters.clear')}
    </button>
  )
}
