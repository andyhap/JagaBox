import { useId, useLayoutEffect, useRef } from 'react'
import type { ReactNode, SyntheticEvent } from 'react'
import './Modal.css'

type ModalProps = {
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
}

// The native <dialog> provides focus trapping, Escape, the backdrop, and focus return.
export function Modal({ title, description, onClose, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  // A layout effect closes the dialog before removal, so focus returns to the opener.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])

  // Cancel rather than close: the close event also fires for the programmatic close above.
  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault()
    onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={handleCancel}
    >
      <h2 className="modal__title" id={titleId}>
        {title}
      </h2>
      {description && (
        <p className="modal__description" id={descriptionId}>
          {description}
        </p>
      )}
      {children}
    </dialog>
  )
}
