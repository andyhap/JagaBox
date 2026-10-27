type IconProps = {
  className?: string
}

export function DashboardIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <path d="M8 1.5 14.5 8 8 14.5 1.5 8 8 1.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M8 5.5 10.5 8 8 10.5 5.5 8 8 5.5Z" fill="currentColor" />
    </svg>
  )
}

export function NavDotIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="2.25" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  )
}

export function CameraIcon({ className }: IconProps) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M2.5 6.25c0-.83.67-1.5 1.5-1.5h1.6l1.1-1.6c.19-.28.5-.4.83-.4h2.94c.33 0 .64.12.83.4l1.1 1.6H14c.83 0 1.5.67 1.5 1.5v6.5c0 .83-.67 1.5-1.5 1.5H4c-.83 0-1.5-.67-1.5-1.5v-6.5Z"
        fill="currentColor"
      />
      <circle cx="9" cy="9.4" r="2.4" fill="var(--color-surface)" />
    </svg>
  )
}
