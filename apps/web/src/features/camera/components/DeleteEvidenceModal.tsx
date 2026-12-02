import { useState } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { ApiRequestError, errorMessage } from '../../../lib/api/client'
import { deleteEvidence } from '../../../lib/api/endpoints'
import type { EvidenceItem } from '../../../lib/api/endpoints'
import { evidenceRef } from '../../../lib/deviceData'
import { useT } from '../../../lib/i18n'

type DeleteEvidenceModalProps = { item: EvidenceItem; onDeleted: () => void; onClose: () => void }

// Master only; permanent and audited on the server (JB-018).
export function DeleteEvidenceModal({ item, onDeleted, onClose }: DeleteEvidenceModalProps) {
  const t = useT()
  const [notice, setNotice] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  async function handleDelete() {
    setIsDeleting(true)
    setNotice('')
    try {
      await deleteEvidence(item.id)
      onDeleted()
    } catch (error) {
      // Already gone: the gallery should drop it too.
      if (error instanceof ApiRequestError && error.status === 404) {
        onDeleted()
        return
      }
      setNotice(errorMessage(error, t))
      setIsDeleting(false)
    }
  }

  return (
    <Modal
      title={t('evidence.deleteTitle')}
      description={t('evidence.deleteText', { id: evidenceRef(item.ref) })}
      onClose={onClose}
    >
      <p className="modal__notice" role="status">
        {notice}
      </p>
      <div className="modal__actions">
        <button type="button" className="button button--ghost" onClick={onClose} disabled={isDeleting}>
          {t('common.cancel')}
        </button>
        <button type="button" className="button button--danger" onClick={handleDelete} disabled={isDeleting}>
          {t(isDeleting ? 'evidence.deleting' : 'evidence.delete')}
        </button>
      </div>
    </Modal>
  )
}
