import { useEffect, useState } from 'react'
import { CardHeader } from '../../../components/layout/CardHeader'
import { TrashIcon, UsersIcon } from '../../../components/ui/icons'
import { errorMessage } from '../../../lib/api/client'
import { fetchAccounts } from '../../../lib/api/endpoints'
import type { Account } from '../../../lib/api/endpoints'
import { getT, useT } from '../../../lib/i18n'
import { accountStatus, nameInitial } from '../settingsForms'
import { AddAccountModal } from './AddAccountModal'
import { RemoveAccountModal } from './RemoveAccountModal'

type ManageAccountsCardProps = {
  currentAccountId: string
}

export function ManageAccountsCard({ currentAccountId }: ManageAccountsCardProps) {
  const t = useT()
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
        // Read at failure time, so a language switch does not reload the list.
        if (isCurrent) setLoadError(errorMessage(error, getT()))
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
  // Beside the title on wider screens; phones show it under the list instead (Settings.css).
  const addButton = (
    <button type="button" className="button button--primary settings-card__action" onClick={() => setIsAdding(true)}>
      {t('accounts.add')}
    </button>
  )

  return (
    <section className="panel settings-card settings-card--accounts" aria-labelledby="manage-accounts-title">
      <CardHeader
        id="manage-accounts-title"
        Icon={UsersIcon}
        title={t('accounts.title')}
        subtitle={t('accounts.subtitle')}
        aside={addButton}
      />

      {loadError && (
        <div className="account-list__state" role="alert">
          <p>{loadError}</p>
          <button type="button" className="button button--secondary" onClick={retryLoading}>
            {t('common.tryAgain')}
          </button>
        </div>
      )}

      {!loadError && !accounts && (
        <p className="account-list__state" role="status">
          {t('accounts.loading')}
        </p>
      )}

      {!loadError && accounts && (
        <ul className="account-list">
          {accounts.map((account) => {
            const isMember = account.role === 'member'
            return (
              <li key={account.id} className="card-row account-row">
                <span className="settings-avatar" aria-hidden="true">
                  {nameInitial(account.name)}
                </span>
                <div className="account-row__text">
                  <p className="account-row__name">{account.name}</p>
                  <p className="account-row__meta">
                    {account.email} · {accountStatus(account, t)}
                  </p>
                </div>
                <p className="account-row__role">
                  {t(isMember ? 'common.member' : account.id === currentAccountId ? 'common.masterCurrent' : 'common.master')}
                </p>
                {isMember && (
                  <button
                    type="button"
                    className="button button--compact button--danger-soft account-row__remove"
                    aria-label={t('accounts.removeLabel', { name: account.name })}
                    onClick={() => setRemoving(account)}
                  >
                    {/* Phones show the trash icon alone; the aria-label names the action. */}
                    <TrashIcon className="account-row__remove-icon" />
                    <span className="account-row__remove-label">{t('accounts.remove')}</span>
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <div className="settings-card__footer">{addButton}</div>

      <p className="account-list__note">
        {accounts && !hasMembers ? `${t('accounts.none')} ` : ''}
        {t('accounts.note')}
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
