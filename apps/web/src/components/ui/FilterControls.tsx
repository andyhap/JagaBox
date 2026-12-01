import type { ReactNode } from 'react'
import { useT } from '../../lib/i18n'
import { ChevronIcon, SearchIcon } from './icons'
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

type SelectFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}

export function SelectField({ label, value, onChange, children }: SelectFieldProps) {
  return (
    <label className="filter-field">
      <span className="filter-field__label">{label}</span>
      <select className="filter-field__select" value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
      <ChevronIcon className="filter-field__chevron" />
    </label>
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
