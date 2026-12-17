import type { Copy, Status } from '../content'

// The status is always written out, never shown by colour alone.
export function StatusPill({ status, copy }: { status: Status; copy: Copy }) {
  return <span className="status status--ready">{copy.status[status]}</span>
}
