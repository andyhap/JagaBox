import { useState } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { ApiRequestError, errorMessage } from '../../../lib/api/client'
import { removeAccount } from '../../../lib/api/endpoints'
import type { Account } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'

type RemoveAccountModalProps = {
  account: Account
  onRemoved: () => void
  onClose: () => void
}

export function RemoveAccountModal({ account, onRemoved, onClose }: RemoveAccountModalProps) {
  const t = useT()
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
      setNotice(t('removeAccount.notRemoved', { error: errorMessage(error, t) }))
      setIsRemoving(false)
    }
  }

  return (
    <Modal
      title={t('removeAccount.title', { name: account.name })}
      description={t('removeAccount.text')}
      onClose={onClose}
    >
      <p className="modal__notice" role="status">
        {notice}
      </p>

      <div className="modal__actions">
        <button type="button" className="button button--ghost" onClick={onClose} disabled={isRemoving}>
          {t('common.cancel')}
        </button>
        <button type="button" className="button button--danger" onClick={handleRemove} disabled={isRemoving}>
          {t(isRemoving ? 'removeAccount.removing' : 'removeAccount.confirm')}
        </button>
      </div>
    </Modal>
  )
}
