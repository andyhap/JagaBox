type IconProps = { className?: string }

const svgProps = { fill: 'none', 'aria-hidden': true, focusable: false } as const
const strokeProps = {
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

export function ArrowUpRightIcon({ className }: IconProps) {
  return (
    <svg className={className} width="12" height="12" viewBox="0 0 12 12" {...svgProps}>
      <path d="M3.5 8.5 8.5 3.5M4.5 3.5h4v4" {...strokeProps} />
    </svg>
  )
}

export function MenuIcon({ className }: IconProps) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" {...svgProps}>
      <path d="M3.5 6h13M3.5 10h13M3.5 14h13" {...strokeProps} />
    </svg>
  )
}

export function CloseIcon({ className }: IconProps) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" {...svgProps}>
      <path d="m5 5 10 10M15 5 5 15" {...strokeProps} />
    </svg>
  )
}

// A plus whose vertical bar is hidden by CSS when the FAQ item is open, leaving a minus.
export function PlusMinusIcon({ className }: IconProps) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 14 14" {...svgProps}>
      <path d="M2.5 7h9" {...strokeProps} />
      <path className="plus-minus__vertical" d="M7 2.5v9" {...strokeProps} />
    </svg>
  )
}

export function HalfCircleIcon({ className }: IconProps) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 14 14" {...svgProps}>
      <circle cx="7" cy="7" r="5.25" stroke="currentColor" strokeWidth="1.4" />
      <path d="M7 1.75a5.25 5.25 0 0 0 0 10.5Z" fill="currentColor" />
    </svg>
  )
}
