import { useSyncExternalStore } from 'react'
import { ApiRequestError, setCsrfToken, setUnauthenticatedHandler } from './api/client'
import { fetchSession, requestLogin, requestLogout } from './api/endpoints'
import type { LoginRequest, SessionState, SessionUser } from './api/endpoints'

export type Session =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; user: SessionUser; mustChangePassword: boolean }

const PUBLIC_PATHS = new Set(['/login', '/forgot-password'])

let session: Session = { status: 'loading' }
const listeners = new Set<() => void>()

function setSession(next: Session) {
  session = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const getSession = () => session

export function useSession() {
  return useSyncExternalStore(subscribe, getSession)
}

export function useCurrentUser(): SessionUser | null {
  const current = useSession()
  return current.status === 'signed-in' ? current.user : null
}

function applySignedIn(state: SessionState) {
  setCsrfToken(state.csrf_token)
  setSession({ status: 'signed-in', user: state.user, mustChangePassword: state.must_change_password })
}

function applySignedOut() {
  setCsrfToken(undefined)
  setSession({ status: 'signed-out' })
}

// Any request can find that the session ended, such as after removal or expiry.
setUnauthenticatedHandler(applySignedOut)

export async function loadSession() {
  setSession({ status: 'loading' })
  try {
    applySignedIn(await fetchSession())
  } catch (error) {
    if (error instanceof ApiRequestError && error.code === 'unauthenticated') return
    setSession({ status: 'unavailable' })
  }
}

export async function signIn(credentials: LoginRequest) {
  applySignedIn(await requestLogin(credentials))
}

/** Clears local state only after the server revokes the session. */
export async function signOut() {
  try {
    await requestLogout()
  } catch (error) {
    if (error instanceof ApiRequestError && error.code === 'unauthenticated') return
    throw error
  }
  applySignedOut()
}

export function updateCurrentUser(patch: Partial<SessionUser>) {
  if (session.status !== 'signed-in') return
  setSession({ ...session, user: { ...session.user, ...patch } })
}

export function completePasswordChange() {
  if (session.status !== 'signed-in') return
  setSession({ ...session, mustChangePassword: false })
}

/**
 * A usability redirect only. The API refuses protected data whatever the client
 * shows, so this decides what to display, not what is allowed.
 */
export function redirectFor(path: string, current: Session): string | undefined {
  if (current.status === 'signed-out') return PUBLIC_PATHS.has(path) ? undefined : '/login'
  if (current.status !== 'signed-in') return undefined
  if (current.mustChangePassword) return path === '/login' ? undefined : '/login'
  return PUBLIC_PATHS.has(path) ? '/' : undefined
}
