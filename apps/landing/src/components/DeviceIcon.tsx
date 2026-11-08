import type { ReactNode } from 'react'
import type { DeviceId } from '../content'

// Line icons for the hardware in "Why JagaBox": 20 × 20, 1.5 stroke, round ends,
// drawn in the current text colour so each tile sets its own tone.
const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

const paths: Record<DeviceId, ReactNode> = {
  // Main controller: a chip with pins.
  esp32: (
    <>
      <rect x="5" y="5" width="10" height="10" rx="1.75" />
      <rect x="8" y="8" width="4" height="4" rx="0.75" />
      <path d="M8 2.5V5M12 2.5V5M8 15v2.5M12 15v2.5M2.5 8H5M2.5 12H5M15 8h2.5M15 12h2.5" />
    </>
  ),
  // Evidence photos: a camera.
  esp32Cam: (
    <>
      <path d="M3 7.5c0-.83.67-1.5 1.5-1.5h1.9l1.2-1.75h4.8L13.6 6h1.9c.83 0 1.5.67 1.5 1.5v7c0 .83-.67 1.5-1.5 1.5h-11C3.67 16 3 15.33 3 14.5Z" />
      <circle cx="10" cy="10.75" r="2.75" />
    </>
  ),
  // Access: a contactless card.
  rfid: (
    <>
      <rect x="2.75" y="5" width="14.5" height="10" rx="1.75" />
      <rect x="5.25" y="8" width="3" height="2.75" rx="0.6" />
      <path d="M11.25 8.25a2.5 2.5 0 0 1 0 3.5M13.5 6.75a5 5 0 0 1 0 6.5" />
    </>
  ),
  // Door open or closed: a door with its handle.
  reed: (
    <>
      <path d="M5.5 17V3.75c0-.55.45-1 1-1h7c.55 0 1 .45 1 1V17M3.5 17h13" />
      <circle cx="11.75" cy="10.5" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  // Movement and shock: a box shaking.
  mpu6050: (
    <>
      <rect x="7" y="4" width="6" height="12" rx="1.5" />
      <path d="M4.5 7.5v5M2.5 9v2M15.5 7.5v5M17.5 9v2" />
    </>
  ),
  // Temperature and humidity: a thermometer and a drop.
  sht31: (
    <>
      <path d="M6.5 11.6V4.75a2 2 0 1 1 4 0v6.85a3.5 3.5 0 1 1-4 0Z" />
      <path d="M8.5 8.25v4.5" />
      <path d="M15 5s-1.85 2.2-1.85 3.4a1.85 1.85 0 0 0 3.7 0C16.85 7.2 15 5 15 5Z" />
    </>
  ),
  // Lock: a padlock.
  solenoid: (
    <>
      <rect x="4.5" y="9" width="11" height="8" rx="1.75" />
      <path d="M7 9V6.75a3 3 0 0 1 6 0V9M10 12.25v1.75" />
    </>
  ),
  // Local alarm: a speaker sounding.
  buzzer: (
    <>
      <path d="M3.5 8h2.75L10 5v10l-3.75-3H3.5Z" />
      <path d="M13 7.5a3.5 3.5 0 0 1 0 5M15.25 5.5a6.5 6.5 0 0 1 0 9" />
    </>
  ),
}

export function DeviceIcon({ device, className }: { device: DeviceId; className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <g {...stroke}>{paths[device]}</g>
    </svg>
  )
}
