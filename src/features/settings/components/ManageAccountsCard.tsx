import { useEffect, useState } from 'react'
import { errorMessage } from '../../../lib/api/client'
import { fetchAccounts } from '../../../lib/api/endpoints'
import type { Account } from '../../../lib/api/endpoints'
import { accountStatus, nameInitial } from '../settingsForms'
import { AddAccountModal } from './AddAccountModal'
import { RemoveAccountModal } from './RemoveAccountModal'

type ManageAccountsCardProps = {
  currentAccountId: string
}

export function ManageAccountsCard({ currentAccountId }: ManageAccountsCardProps) {
  const [accounts, setAccounts] = useState<Account[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [isAdding, setIsAdding] = useState(false)
  const [removing, setRemoving] = useState<Account | null>(null)

  useEffect(() => {
    let isCurrent = true
    fetchAccounts()
      .then((result) => {
        if (isCurrent) setAccounts(result.accounts)
      })
      .catch((error: unknown) => {
        if (isCurrent) setLoadError(errorMessage(error))
      })
    return () => {
      isCurrent = false
    }
  }, [loadAttempt])

  function retryLoading() {
    setLoadError('')
    setLoadAttempt((attempt) => attempt + 1)
  }

  const hasMembers = accounts?.some((account) => account.role === 'member')

  return (
    <section className="panel settings-card settings-card--accounts" aria-labelledby="manage-accounts-title">
      <div className="settings-card__header">
        <div>
          <h2 className="panel__title" id="manage-accounts-title">
            Manage accounts
          </h2>
          <p className="panel__subtitle">
            The master account can create or remove member accounts. The master account itself is protected.
          </p>
        </div>
        <button
          type="button"
          className="button button--primary settings-card__action"
          onClick={() => setIsAdding(true)}
        >
          Add account
        </button>
      </div>

      {loadError && (
        <div className="account-list__state" role="alert">
          <p>{loadError}</p>
          <button type="button" className="button button--secondary" onClick={retryLoading}>
            Try again
          </button>
        </div>
      )}

      {!loadError && !accounts && (
        <p className="account-list__state" role="status">
          Loading accounts…
        </p>
      )}

      {!loadError && accounts && (
        <ul className="account-list">
          {accounts.map((account) => {
            const isMember = account.role === 'member'
            return (
              <li key={account.id} className="account-row">
                <span className="settings-avatar" aria-hidden="true">
                  {nameInitial(account.name)}
                </span>
                <div className="account-row__text">
                  <p className="account-row__name">{account.name}</p>
                  <p className="account-row__meta">
                    {account.email} · {accountStatus(account)}
                  </p>
                </div>
                <p className="account-row__role">
                  {isMember ? 'Member' : account.id === currentAccountId ? 'Master · Current' : 'Master'}
                </p>
                {isMember && (
                  <button
                    type="button"
                    className="button button--danger-soft account-row__remove"
                    aria-label={`Remove ${account.name}`}
                    onClick={() => setRemoving(account)}
                  >
                    Remove
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <p className="account-list__note">
        {accounts && !hasMembers ? 'No member accounts yet. ' : ''}
        Only member accounts can be removed. Account creation and deletion are handled by the backend.
      </p>

      {isAdding && (
        <AddAccountModal
          onCreated={(account) => setAccounts((current) => current && [...current, account])}
          onClose={() => setIsAdding(false)}
        />
      )}
      {removing && (
        <RemoveAccountModal
          account={removing}
          onRemoved={() => {
            setAccounts((current) => current && current.filter(({ id }) => id !== removing.id))
            setRemoving(null)
          }}
          onClose={() => setRemoving(null)}
        />
      )}
    </section>
  )
}
