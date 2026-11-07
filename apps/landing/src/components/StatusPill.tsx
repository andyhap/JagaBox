import type { Copy, Status } from '../content'

const tone: Record<Status, 'ready' | 'progress'> = {
  available: 'ready',
  sample: 'ready',
  partial: 'ready',
  development: 'progress',
}

// The status is always written out, never shown by colour alone.
export function StatusPill({ status, copy }: { status: Status; copy: Copy }) {
  return <span className={`status status--${tone[status]}`}>{copy.status[status]}</span>
}
