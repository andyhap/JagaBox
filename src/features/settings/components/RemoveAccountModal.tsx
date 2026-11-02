import { useState } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { ApiRequestError, errorMessage } from '../../../lib/api/client'
import { removeAccount } from '../../../lib/api/endpoints'
import type { Account } from '../../../lib/api/endpoints'

type RemoveAccountModalProps = {
  account: Account
  onRemoved: () => void
  onClose: () => void
}

export function RemoveAccountModal({ account, onRemoved, onClose }: RemoveAccountModalProps) {
  const [notice, setNotice] = useState('')
  const [isRemoving, setIsRemoving] = useState(false)

  async function handleRemove() {
    setIsRemoving(true)
    setNotice('')
    try {
      await removeAccount(account.id)
      onRemoved()
    } catch (error) {
      // A 404 means it is already gone, so the row should leave the list too.
      if (error instanceof ApiRequestError && error.status === 404) {
        onRemoved()
        return
      }
      setNotice(`Account not removed. ${errorMessage(error)}`)
      setIsRemoving(false)
    }
  }

  return (
    <Modal
      title={`Remove ${account.name}?`}
      description="This account will be deactivated and can no longer sign in. It is not permanently deleted, and its history is kept."
      onClose={onClose}
    >
      <p className="modal__notice" role="status">
        {notice}
      </p>

      <div className="modal__actions">
        <button type="button" className="button button--ghost" onClick={onClose} disabled={isRemoving}>
          Cancel
        </button>
        <button type="button" className="button button--danger" onClick={handleRemove} disabled={isRemoving}>
          {isRemoving ? 'Removing…' : 'Remove account'}
        </button>
      </div>
    </Modal>
  )
}
