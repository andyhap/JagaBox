import { authenticate, biometricsAvailable, type BiometricFailure } from "./biometric";
import { translate } from "./i18n";
import {
  clearBiometricAccount,
  clearLegacyBiometricCredentials,
  readBiometricAccount,
  saveBiometricAccount,
} from "./token-storage";

// The fingerprint or face lock (docs/system-design/authentication.md, section 2.3).
// It only resumes a session that is still signed in. After a sign out, the password
// is the only way back in.

export type EnableFailure = BiometricFailure | "unsupported";

const normalize = (email: string) => email.trim().toLowerCase();

/** True when this account turned the lock on and the phone can still check it. */
export async function biometricLockEnabledFor(email: string): Promise<boolean> {
  try {
    return (
      (await readBiometricAccount()) === normalize(email) &&
      (await biometricsAvailable())
    );
  } catch {
    return false;
  }
}

/** Turns the lock off and deletes anything an older build saved for it. */
export async function clearBiometricSetup() {
  await Promise.allSettled([clearBiometricAccount(), clearLegacyBiometricCredentials()]);
}

/**
 * Another account's setting does not carry over to whoever signs in next on this
 * phone, so it is turned off when a different email signs in.
 */
export async function keepBiometricLockFor(email: string) {
  try {
    const account = await readBiometricAccount();
    if (account !== null && account !== normalize(email)) await clearBiometricSetup();
  } catch {
    // Unreadable means the lock stays on, which only asks for more.
  }
}

/** Turns the lock on once the phone confirms the user with a fingerprint or face. */
export async function enableBiometricLock(
  email: string,
): Promise<{ ok: true } | { ok: false; reason: EnableFailure }> {
  if (!(await biometricsAvailable())) return { ok: false, reason: "unsupported" };

  const confirmed = await authenticate(translate("bio.confirmEnable"));
  if (!confirmed.ok) return confirmed;

  try {
    await saveBiometricAccount(normalize(email));
  } catch {
    await clearBiometricSetup();
    return { ok: false, reason: "failed" };
  }
  return { ok: true };
}
