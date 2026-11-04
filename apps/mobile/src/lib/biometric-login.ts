import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { authenticate, biometricsAvailable, type BiometricFailure } from "./biometric";
import { translate } from "./i18n";
import {
  clearBiometricAccount,
  clearBiometricCredentials,
  readBiometricAccount,
  readBiometricCredentials,
  saveBiometricAccount,
  saveBiometricCredentials,
  type BiometricCredentials,
} from "./token-storage";

export type EnableFailure = BiometricFailure | "unsupported";

function wasCancelled(error: unknown) {
  // The native message is the only signal: "User canceled the authentication" on
  // Android and "User canceled the operation." on iOS.
  return error instanceof Error && /cancel/i.test(error.message);
}

/** The email to offer biometric sign-in for, or null when it is off or this phone cannot do it. */
export async function biometricSignInEmail(): Promise<string | null> {
  try {
    const account = await readBiometricAccount();
    return account && (await biometricsAvailable()) ? account : null;
  } catch {
    return null;
  }
}

/** Removes the saved sign-in details and the marker, so nothing is left to unlock. */
export async function clearBiometricSetup() {
  await Promise.allSettled([clearBiometricCredentials(), clearBiometricAccount()]);
}

/**
 * Drops the saved sign-in when it belongs to this email. Used after a password reset,
 * which makes the saved password wrong. Another account's setup is left alone.
 */
export async function forgetBiometricSignInFor(email: string) {
  try {
    if ((await readBiometricAccount()) === email.trim().toLowerCase()) {
      await clearBiometricSetup();
    }
  } catch {
    // Nothing readable means nothing to drop. A wrong password found later clears it.
  }
}

/** Saves the details after the phone confirms the user. Nothing stays behind on failure. */
export async function enableBiometricSignIn(
  credentials: BiometricCredentials,
): Promise<{ ok: true } | { ok: false; reason: EnableFailure }> {
  if (!(await biometricsAvailable()) || !SecureStore.canUseBiometricAuthentication()) {
    return { ok: false, reason: "unsupported" };
  }

  // iOS only asks when an item is read, so it is asked here to prove the sensor
  // works. Android asks on its own when the item is saved.
  if (Platform.OS === "ios") {
    const confirmed = await authenticate(translate("bio.confirmEnable"));
    if (!confirmed.ok) return confirmed;
  }

  const email = credentials.email.trim().toLowerCase();
  try {
    await saveBiometricCredentials({ email, password: credentials.password });
    await saveBiometricAccount(email);
  } catch (error) {
    await clearBiometricSetup();
    return { ok: false, reason: wasCancelled(error) ? "cancelled" : "failed" };
  }
  return { ok: true };
}

export type CredentialsRead =
  | { ok: true; credentials: BiometricCredentials }
  | { ok: false; reason: "cancelled" | "failed" | "expired" };

/**
 * Opens the saved details with the phone's prompt. `expired` means nothing can be
 * opened any more, such as after the enrolled fingerprints changed.
 */
export async function readCredentialsWithBiometrics(): Promise<CredentialsRead> {
  try {
    const credentials = await readBiometricCredentials();
    return credentials ? { ok: true, credentials } : { ok: false, reason: "expired" };
  } catch (error) {
    return { ok: false, reason: wasCancelled(error) ? "cancelled" : "failed" };
  }
}
