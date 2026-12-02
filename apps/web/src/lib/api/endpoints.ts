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

// Notifications (docs/system-design/api-contracts.md, section 7).

export type DeliveryStatus = 'pending' | 'delivered' | 'failed'

export type NotificationDelivery = {
  id: string
  category: string
  status: DeliveryStatus
  error_code: string | null
  sent_at: string
}

export type TelegramSettings = {
  configured: boolean
  enabled: boolean
  token_readable: boolean
  bot_token_hint: string | null
  bot_username: string | null
  chat_id: string | null
  updated_at: string | null
  last_test: NotificationDelivery | null
}

export type NotificationRoute = { category: string; telegram_enabled: boolean }

export type DeliveryHistory = {
  summary: { since: string; sent: number; delivered: number; failed: number }
  deliveries: NotificationDelivery[]
  next_cursor: string | null
}

const NOTIFICATIONS_PATH = '/settings/notifications'

export const fetchNotificationSettings = () =>
  apiRequest<{ telegram: TelegramSettings; routes: NotificationRoute[] }>('GET', NOTIFICATIONS_PATH)
// Leave bot_token out to keep the saved token.
export const saveTelegramSettings = (body: { bot_token?: string; chat_id: string; enabled: boolean }) =>
  apiRequest<{ telegram: TelegramSettings }>('PUT', `${NOTIFICATIONS_PATH}/destinations/telegram`, body)
export const sendTelegramTest = () =>
  apiRequest<{ delivery: NotificationDelivery }>('POST', `${NOTIFICATIONS_PATH}/destinations/telegram/test`)
export const saveNotificationRoutes = (routes: NotificationRoute[]) =>
  apiRequest<{ routes: NotificationRoute[] }>('PUT', `${NOTIFICATIONS_PATH}/routing`, { routes })
export const fetchDeliveries = ({ limit, cursor }: { limit: number; cursor?: string }) => {
  const query = new URLSearchParams({ limit: String(limit), ...(cursor && { cursor }) })
  return apiRequest<DeliveryHistory>('GET', `${NOTIFICATIONS_PATH}/deliveries?${query}`)
}

export const fetchAccounts = () => apiRequest<{ accounts: Account[] }>('GET', '/accounts')
export const createAccount = (body: { name: string; email: string }) =>
  apiRequest<{ account: Account; temporary_password: string }>('POST', '/accounts', body)
export const removeAccount = (accountId: string) =>
  apiRequest<void>('DELETE', `/accounts/${encodeURIComponent(accountId)}`)

// Device Connection (docs/system-design/api-contracts.md, section 8).

export type DeviceKind = 'esp32' | 'esp32_cam'
export type DeviceStatus = 'online' | 'offline' | 'not_connected'
export type SafePinSyncStatus = 'not_set' | 'pending' | 'applied'

export type SmartSafe = {
  device_id: string
  name: string
  registration_status: 'active' | 'inactive'
  registered_at: string
  last_sync_at: string | null
}

export type DeviceComponent = {
  kind: DeviceKind
  status: DeviceStatus
  last_seen_at: string | null
  firmware_version: string | null
  rssi_dbm: number | null
}

export type DeviceProvisioning = { kind: DeviceKind; key_configured: boolean; key_created_at: string | null }

export type DeviceDiagnostics = {
  last_telemetry_at: string | null
  sensors_reporting: boolean | null
  device_clock_synced: boolean | null
  last_photo_at: string | null
  last_photo_failed_at: string | null
  pin_in_sync: boolean | null
}

export type SafePinStatus = { status: SafePinSyncStatus; set_at: string | null; applied_at: string | null }

export type DeviceConnection = {
  smart_safe: SmartSafe | null
  components: DeviceComponent[]
  diagnostics: DeviceDiagnostics
  // Master only: a Member's response leaves both out.
  provisioning?: DeviceProvisioning[]
  safe_pin?: SafePinStatus
}

// Returned once by Create and Rotate; no other response carries the raw key.
export type IssuedDeviceKey = { kind: DeviceKind; device_key: string; created_at: string }

const DEVICE_CONNECTION_PATH = '/settings/device-connection'
const keyPath = (kind: DeviceKind) => `${DEVICE_CONNECTION_PATH}/components/${kind}/key`

export const fetchDeviceConnection = () => apiRequest<DeviceConnection>('GET', DEVICE_CONNECTION_PATH)
export const registerSmartSafe = () => apiRequest<DeviceConnection>('POST', `${DEVICE_CONNECTION_PATH}/smart-safe`)
export const createDeviceKey = (kind: DeviceKind, currentPassword: string) =>
  apiRequest<{ key: IssuedDeviceKey }>('POST', keyPath(kind), { current_password: currentPassword })
export const rotateDeviceKey = (kind: DeviceKind, currentPassword: string) =>
  apiRequest<{ key: IssuedDeviceKey }>('POST', `${keyPath(kind)}/rotate`, { current_password: currentPassword })
export const revokeDeviceKey = (kind: DeviceKind, currentPassword: string) =>
  apiRequest<void>('POST', `${keyPath(kind)}/revoke`, { current_password: currentPassword })
export const saveSafePin = (body: { pin: string; confirm_pin: string; current_password: string }) =>
  apiRequest<{ safe_pin: SafePinStatus }>('PUT', `${DEVICE_CONNECTION_PATH}/safe-pin`, body)
