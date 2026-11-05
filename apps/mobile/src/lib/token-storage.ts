import * as SecureStore from "expo-secure-store";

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

// ---- Biometric lock (docs/system-design/authentication.md, section 2.3) ----

// A marker, not a secret: the email of the account that turned the lock on. Its
// presence makes the app ask for a fingerprint or face before it resumes a saved
// session. No password is kept on the phone.
const BIOMETRIC_ACCOUNT_KEY = "smartsafe_biometric_unlock";

export async function readBiometricAccount(): Promise<string | null> {
  const value = await SecureStore.getItemAsync(BIOMETRIC_ACCOUNT_KEY, options);
  return value?.includes("@") ? value : null;
}
export const saveBiometricAccount = (email: string) =>
  SecureStore.setItemAsync(BIOMETRIC_ACCOUNT_KEY, email, options);
export const clearBiometricAccount = () =>
  SecureStore.deleteItemAsync(BIOMETRIC_ACCOUNT_KEY, options);

// Earlier builds saved the email and password here so the sign-in screen could sign
// in with a fingerprint after a sign out. That is no longer allowed, so whatever an
// older build left behind is deleted. Deleting needs no fingerprint.
export const clearLegacyBiometricCredentials = () =>
  SecureStore.deleteItemAsync("smartsafe_biometric_login", {
    keychainService: "smartsafe.biometric",
  });
