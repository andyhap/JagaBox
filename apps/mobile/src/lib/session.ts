import { useSyncExternalStore } from "react";

import {
  ApiRequestError,
  setAuthToken,
  setUnauthenticatedHandler,
} from "./api/client";
import {
  fetchSession,
  requestLogin,
  requestLogout,
  type LoginRequest,
  type SessionState,
  type SessionUser,
} from "./api/endpoints";
import { authenticate, biometricsAvailable, type BiometricFailure } from "./biometric";
import { translate } from "./i18n";
import { clearBiometricSetup, readCredentialsWithBiometrics } from "./biometric-login";
import { clearToken, readBiometricAccount, readToken, saveToken } from "./token-storage";

// Mobile counterpart of apps/web/src/lib/session.ts. The state names match the web,
// so screens can branch the same way. `unavailable` means the API could not be
// reached or answered with an error, which is not the same as being signed out.
// `locked` is mobile only: a saved session waits for a fingerprint or face, and
// nothing is sent to the API until it is given.
export type Session =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "locked" }
  | { status: "signed-out" }
  | { status: "signed-in"; user: SessionUser; mustChangePassword: boolean };

let session: Session = { status: "loading" };
// Once the user has unlocked, a retry after an unreachable API does not ask again.
let unlockedThisRun = false;
const listeners = new Set<() => void>();

function setSession(next: Session) {
  session = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getSession = () => session;

export function useSession() {
  return useSyncExternalStore(subscribe, getSession);
}

export function useCurrentUser(): SessionUser | null {
  const current = useSession();
  return current.status === "signed-in" ? current.user : null;
}

function applySignedIn(state: SessionState) {
  setSession({
    status: "signed-in",
    user: state.user,
    mustChangePassword: state.must_change_password,
  });
}

// Local cleanup only. A failed delete leaves a token the server has already
// revoked or will reject, and the next sign-in overwrites it.
function applySignedOut() {
  setAuthToken(undefined);
  clearToken().catch(() => {});
  // Biometric sign-in stays on: signing in again with a fingerprint is its purpose.
  unlockedThisRun = false;
  setSession({ status: "signed-out" });
}

// Any request can find that the session ended, such as after removal or expiry.
setUnauthenticatedHandler(applySignedOut);

async function restore(token: string) {
  setAuthToken(token);
  try {
    applySignedIn(await fetchSession());
  } catch (error) {
    // A rejected token has already signed the user out through the handler above.
    if (error instanceof ApiRequestError && error.code === "unauthenticated") {
      return;
    }
    // The token stays stored: an unreachable API says nothing about its validity.
    setSession({ status: "unavailable" });
  }
}

async function readStoredToken(): Promise<string | null> {
  try {
    return await readToken();
  } catch {
    // An unreadable store behaves like an empty one: the user signs in again.
    return null;
  }
}

/** Restores the session from secure storage when the app starts. */
export async function loadSession() {
  setSession({ status: "loading" });

  const stored = await readStoredToken();
  if (!stored) {
    setSession({ status: "signed-out" });
    return;
  }

  if (!unlockedThisRun) {
    // An unreadable setting counts as on, so a fault never skips the lock.
    let locked = true;
    try {
      locked = (await readBiometricAccount()) !== null;
    } catch {
      // Kept on purpose.
    }
    if (locked) {
      if (await biometricsAvailable()) {
        setSession({ status: "locked" });
        return;
      }
      // The fingerprint or face was removed from the phone, so nothing saved for it
      // can be opened any more. End the session and ask for the password.
      await clearBiometricSetup();
      await discardSavedSession();
      return;
    }
  }

  await restore(stored);
}

/**
 * Asks for the fingerprint or face and, if given, resumes the saved session.
 * Resolves with why it did not unlock, or undefined when it did.
 */
export async function unlockWithBiometrics(): Promise<BiometricFailure | undefined> {
  if (session.status !== "locked") return;

  const result = await authenticate(translate("bio.unlockPrompt"));
  if (!result.ok) return result.reason;

  const stored = await readStoredToken();
  if (!stored) {
    applySignedOut();
    return;
  }

  unlockedThisRun = true;
  setSession({ status: "loading" });
  await restore(stored);
}

/**
 * Ends the saved session without unlocking it, so the user signs in with a password.
 * The server is told in the background: an unreachable API must not hold the user
 * at the lock screen, and an unrevoked session simply expires on its own.
 */
export async function discardSavedSession() {
  const stored = await readStoredToken();
  if (stored) {
    setAuthToken(stored);
    requestLogout().catch(() => {});
  }
  applySignedOut();
}

export async function signIn(credentials: LoginRequest) {
  const { token, ...state } = await requestLogin(credentials);

  setAuthToken(token);
  try {
    await saveToken(token);
  } catch {
    // The server now holds a session this device cannot keep across restarts.
    // Revoke it so it does not linger unused.
    await requestLogout().catch(() => {});
    setAuthToken(undefined);
    throw new ApiRequestError(
      0,
      "storage_failed",
      translate("error.storageFailed"),
    );
  }
  applySignedIn(state);
}

/**
 * Signs in with the email and password saved behind the fingerprint or face.
 * Resolves with why it did not sign in, or undefined when it did. `expired` means the
 * saved details no longer work (the password changed or the system dropped them), and
 * they have been removed. A failed request throws, like `signIn`.
 */
export async function signInWithBiometrics(): Promise<
  "cancelled" | "failed" | "expired" | undefined
> {
  const read = await readCredentialsWithBiometrics();
  if (!read.ok) {
    if (read.reason === "expired") await clearBiometricSetup();
    return read.reason;
  }

  try {
    await signIn({ email: read.credentials.email, password: read.credentials.password });
  } catch (error) {
    // Also what a deactivated account or an expired temporary password answers.
    if (error instanceof ApiRequestError && error.code === "invalid_credentials") {
      await clearBiometricSetup();
      return "expired";
    }
    throw error;
  }
}

/**
 * Proves the signed-in user knows their password by signing in again, and keeps the
 * new session in place of the old one, which is revoked. Throws like `signIn`.
 */
export async function reauthenticate(password: string) {
  if (session.status !== "signed-in") {
    throw new ApiRequestError(401, "unauthenticated", translate("error.unauthenticated"));
  }
  const previous = await readStoredToken();

  // A sign-in must not carry the session it is about to replace.
  setAuthToken(undefined);
  let fresh;
  try {
    fresh = await requestLogin({ email: session.user.email, password });
  } catch (error) {
    setAuthToken(previous ?? undefined);
    throw error;
  }

  if (previous) {
    setAuthToken(previous);
    await requestLogout().catch(() => {});
  }
  setAuthToken(fresh.token);
  // If this fails the new session still works until the app closes, then the user
  // signs in again. Nothing is left that points at the revoked one.
  await saveToken(fresh.token).catch(() => {});
}

export function updateCurrentUser(patch: Partial<SessionUser>) {
  if (session.status !== "signed-in") return;
  setSession({ ...session, user: { ...session.user, ...patch } });
}

/** Clears local state only after the server revokes the session. */
export async function signOut() {
  try {
    await requestLogout();
  } catch (error) {
    if (!(error instanceof ApiRequestError && error.code === "unauthenticated")) {
      throw error;
    }
  }
  applySignedOut();
}
