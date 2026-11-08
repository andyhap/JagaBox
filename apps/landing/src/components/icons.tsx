type IconProps = { className?: string }

const svgProps = { fill: 'none', 'aria-hidden': true, focusable: false } as const
const strokeProps = {
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

// The GitHub mark (Simple Icons, CC0) in the current text colour, so it follows the
// button it sits in instead of GitHub's own black.
export function GitHubIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" {...svgProps}>
      <path
        fill="currentColor"
        d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
      />
    </svg>
  )
}

export function GlobeIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="8" cy="8" r="6.25" />
        <path d="M1.75 8h12.5M8 1.75c1.7 1.75 2.55 3.83 2.55 6.25S9.7 12.5 8 14.25C6.3 12.5 5.45 10.42 5.45 8S6.3 3.5 8 1.75Z" />
      </g>
    </svg>
  )
}

// A wrench, for the build-it-yourself note.
export function WrenchIcon({ className }: IconProps) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" {...svgProps}>
      <path
        d="M12.9 3.6a3.75 3.75 0 0 0-4.6 4.9l-4.6 4.6a1.55 1.55 0 0 0 2.2 2.2l4.6-4.6a3.75 3.75 0 0 0 4.9-4.6l-2.25 2.25-2.15-.55-.55-2.15Z"
        {...strokeProps}
        strokeWidth={1.5}
      />
    </svg>
  )
}

// Sun and moon share one SVG, as on the dashboard; styles.css turns one into the other
// based on <html data-theme>.
export function ThemeIcon({ className }: IconProps) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" {...svgProps}>
      <g className="theme-icon__sun">
        <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
        <g className="theme-icon__rays" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M12 2.5v2M12 19.5v2M21.5 12h-2M4.5 12h-2M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4M18.7 18.7l-1.4-1.4M6.7 6.7 5.3 5.3" />
        </g>
      </g>
      <path
        className="theme-icon__moon"
        d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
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
