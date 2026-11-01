import { useState } from 'react'
import type { DemoAccount } from '../demoData'
import { nameInitial } from '../settingsForms'
import { AddAccountModal } from './AddAccountModal'
import { RemoveAccountModal } from './RemoveAccountModal'

type ManageAccountsCardProps = {
  accounts: DemoAccount[]
  currentAccountId: string
}

export function ManageAccountsCard({ accounts, currentAccountId }: ManageAccountsCardProps) {
  const [isAdding, setIsAdding] = useState(false)
  const [removing, setRemoving] = useState<DemoAccount | null>(null)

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

      <ul className="account-list">
        {accounts.map((account) => {
          const isMember = account.role === 'member'
          return (
            <li key={account.id} className="account-row">
              <span className="settings-avatar" aria-hidden="true">
                {nameInitial(account.fullName)}
              </span>
              <div className="account-row__text">
                <p className="account-row__name">{account.fullName}</p>
                <p className="account-row__meta">
                  {account.email} · {account.status}
                </p>
              </div>
              <p className="account-row__role">
                {isMember ? 'Member' : account.id === currentAccountId ? 'Master · Current' : 'Master'}
              </p>
              {isMember && (
                <button
                  type="button"
                  className="button button--danger-soft account-row__remove"
                  aria-label={`Remove ${account.fullName}`}
                  onClick={() => setRemoving(account)}
                >
                  Remove
                </button>
              )}
            </li>
          )
        })}
      </ul>

      <p className="account-list__note">
        Only member accounts can be removed. Account creation and deletion will be handled by the backend.
      </p>

      {isAdding && <AddAccountModal onClose={() => setIsAdding(false)} />}
      {removing && <RemoveAccountModal account={removing} onClose={() => setRemoving(null)} />}
    </section>
  )
}
