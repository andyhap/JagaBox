type IconProps = {
  className?: string
}

const svgProps = {
  fill: 'none',
  'aria-hidden': true,
  focusable: false,
} as const

// Sidebar menu icons: 16 × 16, 1.4 stroke, round ends, in the current text colour.
// The nav-anim__* classes are the parts Sidebar.css animates when a menu item turns active.
const strokeProps = {
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

export function GridIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <rect className="nav-anim__tile" x="2.25" y="2.25" width="4.75" height="4.75" rx="1.25" />
        <rect className="nav-anim__tile" x="9" y="2.25" width="4.75" height="4.75" rx="1.25" />
        <rect className="nav-anim__tile" x="2.25" y="9" width="4.75" height="4.75" rx="1.25" />
        <rect className="nav-anim__tile" x="9" y="9" width="4.75" height="4.75" rx="1.25" />
      </g>
    </svg>
  )
}

export function PulseIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <path className="nav-anim__trace" d="M1.75 8.25h2.5L6 3.75l3.25 8.5 1.75-4h3.25" pathLength={1} {...strokeProps} />
    </svg>
  )
}

export function AlertTriangleIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g className="nav-anim__ring" {...strokeProps}>
        <path d="M6.9 2.9a1.27 1.27 0 0 1 2.2 0l4.95 8.6a1.27 1.27 0 0 1-1.1 1.9H3.05a1.27 1.27 0 0 1-1.1-1.9L6.9 2.9Z" />
        <path d="M8 6.25v2.75M8 11.1v.05" />
      </g>
    </svg>
  )
}

export function CameraOutlineIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <path d="M2.25 5.75c0-.69.56-1.25 1.25-1.25h1.6l.95-1.4c.23-.34.62-.55 1.04-.55h1.82c.42 0 .81.21 1.04.55l.95 1.4h1.6c.69 0 1.25.56 1.25 1.25v6.5c0 .69-.56 1.25-1.25 1.25h-9c-.69 0-1.25-.56-1.25-1.25v-6.5Z" />
        <circle className="nav-anim__lens" cx="8" cy="8.85" r="2.25" />
      </g>
    </svg>
  )
}

export function SlidersIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <path d="M2.25 4.75h6.25M11.5 4.75h2.25M2.25 11.25h2.25M7.5 11.25h6.25" />
        <circle className="nav-anim__knob nav-anim__knob--top" cx="10" cy="4.75" r="1.5" />
        <circle className="nav-anim__knob nav-anim__knob--bottom" cx="6" cy="11.25" r="1.5" />
      </g>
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
      <circle cx="9" cy="9.4" r="2.4" fill="var(--color-soft-strong)" />
    </svg>
  )
}

// Sun and moon share one SVG; Page.css cross-rotates them based on <html data-theme>.
// The language switch's globe, the same shape as on the landing page.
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

export function SearchIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

export function MailIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <rect x="2" y="3.5" width="12" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="m2.5 4.5 5.5 4 5.5-4" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  )
}

export function UserIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <circle cx="8" cy="5.25" r="2.75" stroke="currentColor" strokeWidth="1.3" />
      <path d="M2.75 14c.4-2.6 2.6-4.25 5.25-4.25s4.85 1.65 5.25 4.25" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

export function BellIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <path
        d="M3.5 11.25c.75-.75 1-1.75 1-3V7a3.5 3.5 0 0 1 7 0v1.25c0 1.25.25 2.25 1 3h-9Z"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path d="M6.75 13.25a1.35 1.35 0 0 0 2.5 0" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  )
}

export function ChipIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <rect x="4" y="4" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1" />
      <rect x="6.5" y="6.5" width="3" height="3" stroke="currentColor" strokeWidth="1" />
      <path
        d="M6 1.75V4M8 1.75V4M10 1.75V4M6 12v2.25M8 12v2.25M10 12v2.25M1.75 6H4M1.75 8H4M1.75 10H4M12 6h2.25M12 8h2.25M12 10h2.25"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function CodeIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <rect x="2" y="2" width="12" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M5.5 6.5h5M5.5 9.5h5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

export function ArrowLeftIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <path d="M13 8H3.5M7.5 4 3.5 8l4 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function LockIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <rect x="3" y="7" width="10" height="7.5" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M5.25 7V5a2.75 2.75 0 0 1 5.5 0v2" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  )
}

// The slash is drawn while the password is visible, i.e. the action would hide it.
export function EyeIcon({ className, crossed }: IconProps & { crossed?: boolean }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <path
        d="M1.75 8S4 3.75 8 3.75 14.25 8 14.25 8 12 12.25 8 12.25 1.75 8 1.75 8Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.3" />
      {crossed && <path d="m2.5 2.5 11 11" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />}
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

export function RefreshIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <path
        d="M12.75 8a4.75 4.75 0 1 1-1.4-3.37"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path d="M11.75 2.5v2.5h-2.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ArrowUpRightIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <path d="M5 11 11 5M6.25 5H11v4.75" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// The paper plane from Telegram's logo (Simple Icons, CC0), without its circle, so it
// takes the colour of the tile it sits on. The viewBox is cropped to centre the plane.
export function TelegramIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="4.2 5.8 13.6 13.6" {...svgProps}>
      <path
        fill="currentColor"
        d="M16.906 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"
      />
    </svg>
  )
}

// A clock with a backward arrow, drawn after Lucide's "history" icon (ISC licence).
export function HistoryIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <path
        d="M2 8a6 6 0 1 0 6-6 6.5 6.5 0 0 0-4.5 1.83L2 5.33M2 2v3.33h3.33M8 4.67V8l2.67 1.33"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function CrossIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <path d="m5.25 5.25 5.5 5.5M10.75 5.25l-5.5 5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

// Three bars for the touch-layout menu button.
export function MenuIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <path d="M2.75 4.25h10.5M2.75 8h10.5M2.75 11.75h10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

// Device Connection icons: 16 × 16 outlines in the current text colour.

export function CubeIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <path d="M8 1.75 13.75 5v6L8 14.25 2.25 11V5L8 1.75Z" />
        <path d="M2.25 5 8 8.25 13.75 5M8 8.25v6" />
      </g>
    </svg>
  )
}

export function KeyIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <circle cx="5" cy="11" r="2.75" />
        <path d="m7 9 6.25-6.25M11 5l1.75 1.75M9.5 6.5l1.25 1.25" />
      </g>
    </svg>
  )
}

export function CopyIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
        <path d="M10.5 3.75v-.5c0-.69-.56-1.25-1.25-1.25h-6c-.69 0-1.25.56-1.25 1.25v6c0 .69.56 1.25 1.25 1.25h.5" />
      </g>
    </svg>
  )
}

export function TrashIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <path d="M2.75 4.25h10.5M6.25 4.25V2.75h3.5v1.5M4 4.25l.6 8.6c.05.66.6 1.15 1.25 1.15h4.3c.65 0 1.2-.49 1.25-1.15l.6-8.6" />
        <path d="M6.75 7v4.25M9.25 7v4.25" />
      </g>
    </svg>
  )
}

export function PlusIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <path d="M8 3v10M3 8h10" {...strokeProps} />
    </svg>
  )
}

export function PencilIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <path d="M10.5 2.75a1.77 1.77 0 0 1 2.5 2.5l-7.5 7.5-3.25.75.75-3.25 7.5-7.5Z" />
        <path d="m9.5 3.75 2.75 2.75" />
      </g>
    </svg>
  )
}

export function InfoIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <circle cx="8" cy="8" r="6" />
        <path d="M8 7.25v3.5M8 5.25v.05" />
      </g>
    </svg>
  )
}

export function CheckCircleIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <circle cx="8" cy="8" r="6" />
        <path d="m5.5 8.1 1.75 1.75L10.6 6.4" />
      </g>
    </svg>
  )
}

export function MinusCircleIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <circle cx="8" cy="8" r="6" />
        <path d="M5.5 8h5" />
      </g>
    </svg>
  )
}

export function LayersIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <path d="M8 2 14 5.25 8 8.5 2 5.25 8 2Z" />
        <path d="m2 8 6 3.25L14 8M2 10.75 8 14l6-3.25" />
      </g>
    </svg>
  )
}

export function WifiIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <path d="M1.75 6.25a9 9 0 0 1 12.5 0M3.9 8.6a6 6 0 0 1 8.2 0M6 10.9a3 3 0 0 1 4 0" />
        <path d="M8 13.1v.05" />
      </g>
    </svg>
  )
}

// Two people: the accounts the Master manages.
export function UsersIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <circle cx="6" cy="5.5" r="2.25" />
        <path d="M1.75 13.25c.35-2.2 2.1-3.5 4.25-3.5s3.9 1.3 4.25 3.5" />
        <path d="M10.5 3.4a2.25 2.25 0 0 1 0 4.2M12 9.9c1.2.45 2 1.6 2.25 3.35" />
      </g>
    </svg>
  )
}

// One event fanning out to a destination: per-category routing.
export function RouteIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" {...svgProps}>
      <g {...strokeProps}>
        <circle cx="3.25" cy="8" r="1.5" />
        <path d="M4.75 8h2.5c1 0 1.5-.5 2-1.5l.5-1c.5-1 1-1.5 2-1.5h1.5M7.25 8c1 0 1.5.5 2 1.5l.5 1c.5 1 1 1.5 2 1.5h1.5" />
        <path d="m11.75 2.5 1.5 1.5-1.5 1.5M11.75 10.5l1.5 1.5-1.5 1.5" />
      </g>
    </svg>
  )
}
