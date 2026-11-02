import { apiRequest } from './client'

export type AccountRole = 'master' | 'member'

export type SessionUser = {
  id: string
  name: string
  email: string
  role: AccountRole
}

export type SessionState = {
  user: SessionUser
  must_change_password: boolean
  session: { expires_at: string }
  csrf_token?: string
}

export type Account = SessionUser & {
  must_change_password: boolean
  temp_password_expires_at: string | null
  created_at: string
}

export type LoginRequest = {
  email: string
  password: string
  remember_me: boolean
}

export type PasswordChangeRequest = {
  current_password: string
  new_password: string
  confirm_password: string
}

export const requestLogin = (body: LoginRequest) => apiRequest<SessionState>('POST', '/auth/login', body)
export const requestLogout = () => apiRequest<void>('POST', '/auth/logout')
export const fetchSession = () => apiRequest<SessionState>('GET', '/auth/me')

const RECOVERY_PATH = '/auth/password-recovery'

export const requestRecoveryCode = (body: { name: string; email: string }) =>
  apiRequest<{ resend_after_seconds: number }>('POST', `${RECOVERY_PATH}/request-code`, body)
export const verifyRecoveryCode = (body: { email: string; code: string }) =>
  apiRequest<{ recovery_grant: string }>('POST', `${RECOVERY_PATH}/verify-code`, body)
export const resetPassword = (body: { recovery_grant: string; new_password: string; confirm_password: string }) =>
  apiRequest<void>('POST', `${RECOVERY_PATH}/reset`, body)

export const saveProfileName =(name: string) => apiRequest<SessionUser>('PATCH', '/profile', { name })
export const changePassword = (body: PasswordChangeRequest) =>
  apiRequest<void>('POST', '/profile/change-password', body)

export const fetchAccounts = () => apiRequest<{ accounts: Account[] }>('GET', '/accounts')
export const createAccount = (body: { name: string; email: string }) =>
  apiRequest<{ account: Account; temporary_password: string }>('POST', '/accounts', body)
export const removeAccount = (accountId: string) =>
  apiRequest<void>('DELETE', `/accounts/${encodeURIComponent(accountId)}`)
