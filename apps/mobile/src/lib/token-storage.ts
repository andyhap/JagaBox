import * as SecureStore from "expo-secure-store";

import { translate } from "./i18n";

// Android Keystore and iOS Keychain back this store. AsyncStorage must never hold
// the token (docs/system-design/authentication.md, section 2.2).
const TOKEN_KEY = "smartsafe_session_token";

// On iOS the entry stays out of device backups and is not moved to a new phone.
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export const readToken = () => SecureStore.getItemAsync(TOKEN_KEY, options);
export const saveToken = (token: string) =>
  SecureStore.setItemAsync(TOKEN_KEY, token, options);
export const clearToken = () => SecureStore.deleteItemAsync(TOKEN_KEY, options);

// ---- Biometric sign-in (docs/system-design/authentication.md, section 2.3) ----

// A marker, not a secret: the email biometric sign-in is set up for. Its presence is
// what turns the feature on, and it lets the sign-in screen name the account without
// opening the credentials, which would ask for a fingerprint first.
const BIOMETRIC_ACCOUNT_KEY = "smartsafe_biometric_unlock";

export async function readBiometricAccount(): Promise<string | null> {
  const value = await SecureStore.getItemAsync(BIOMETRIC_ACCOUNT_KEY, options);
  return value?.includes("@") ? value : null;
}
export const saveBiometricAccount = (email: string) =>
  SecureStore.setItemAsync(BIOMETRIC_ACCOUNT_KEY, email, options);
export const clearBiometricAccount = () =>
  SecureStore.deleteItemAsync(BIOMETRIC_ACCOUNT_KEY, options);

export type BiometricCredentials = { email: string; password: string };

// The credentials sit in their own key under their own service name, because the
// platform wants a fresh key for items that require authentication. With
// `requireAuthentication` the operating system refuses to open them without a
// fingerprint or face, and drops them when the enrolled biometrics change.
const CREDENTIALS_KEY = "smartsafe_biometric_login";
const CREDENTIALS_SERVICE = "smartsafe.biometric";
// A function, so the prompt is in the language in use when it is asked.
const credentialOptions = (): SecureStore.SecureStoreOptions => ({
  keychainService: CREDENTIALS_SERVICE,
  requireAuthentication: true,
  authenticationPrompt: translate("bio.signInPrompt"),
});

export const saveBiometricCredentials = (credentials: BiometricCredentials) =>
  SecureStore.setItemAsync(
    CREDENTIALS_KEY,
    JSON.stringify(credentials),
    credentialOptions(),
  );

/**
 * Opens the credentials after the phone's own fingerprint or face prompt. Resolves
 * null when none are saved or the system dropped them. Rejects when the prompt is
 * cancelled or fails.
 */
export async function readBiometricCredentials(): Promise<BiometricCredentials | null> {
  const stored = await SecureStore.getItemAsync(CREDENTIALS_KEY, credentialOptions());
  if (!stored) return null;
  try {
    const parsed: unknown = JSON.parse(stored);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "email" in parsed &&
      "password" in parsed &&
      typeof parsed.email === "string" &&
      typeof parsed.password === "string"
    ) {
      return { email: parsed.email, password: parsed.password };
    }
  } catch {
    // A damaged entry is treated like a missing one.
  }
  return null;
}

// Deleting needs no fingerprint, only the same service name the item was saved under.
export const clearBiometricCredentials = () =>
  SecureStore.deleteItemAsync(CREDENTIALS_KEY, {
    keychainService: CREDENTIALS_SERVICE,
  });
