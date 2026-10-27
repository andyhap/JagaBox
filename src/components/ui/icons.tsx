type IconProps = {
  className?: string
}

const svgProps = {
  fill: 'none',
  'aria-hidden': true,
  focusable: false,
} as const

// Navigation marker: a ring that, on the active item, fills in and gains a
// diamond outline (animated in Sidebar.css via the parent's .is-active class).
export function NavIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <path className="nav-icon__diamond" d="M8 1.5 14.5 8 8 14.5 1.5 8 8 1.5Z" pathLength={1} />
      <circle className="nav-icon__dot" cx="8" cy="8" r="2.25" />
    </svg>
  )
}

export function CameraIcon({ className }: IconProps) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 18 18" {...svgProps}>
      <path
        d="M2.5 6.25c0-.83.67-1.5 1.5-1.5h1.6l1.1-1.6c.19-.28.5-.4.83-.4h2.94c.33 0 .64.12.83.4l1.1 1.6H14c.83 0 1.5.67 1.5 1.5v6.5c0 .83-.67 1.5-1.5 1.5H4c-.83 0-1.5-.67-1.5-1.5v-6.5Z"
        fill="currentColor"
      />
      <circle cx="9" cy="9.4" r="2.4" fill="var(--color-surface)" />
    </svg>
  )
}

export function SearchIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

export function ChevronIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <path d="m5 6.5 3 3 3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function CheckIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <path d="m4.5 8.25 2.25 2.25 4.75-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
