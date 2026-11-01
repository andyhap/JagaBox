import { useState } from 'react'
import { Modal } from '../../../components/ui/Modal'
import type { DemoAccount } from '../demoData'

type RemoveAccountModalProps = {
  account: DemoAccount
  onClose: () => void
}

export function RemoveAccountModal({ account, onClose }: RemoveAccountModalProps) {
  const [notice, setNotice] = useState('')

  return (
    <Modal
      title={`Remove ${account.fullName}?`}
      description="This account will be deactivated and can no longer sign in. It is not permanently deleted, and its history is kept."
      onClose={onClose}
    >
      <p className="modal__notice" role="status">
        {notice}
      </p>

      <div className="modal__actions">
        <button type="button" className="button button--ghost" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="button button--danger"
          // No accounts API exists yet, so the sample row stays in the list.
          onClick={() => setNotice('Account not removed. Removing accounts will be available once the backend is ready.')}
        >
          Remove account
        </button>
      </div>
    </Modal>
  )
}
