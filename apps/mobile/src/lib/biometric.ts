import * as LocalAuthentication from "expo-local-authentication";

import { translate } from "./i18n";

// Why a prompt did not unlock. The screens show a message for each, never the raw code.
export type BiometricFailure =
  | "cancelled"
  | "lockout"
  | "unavailable"
  | "failed";

export type BiometricResult = { ok: true } | { ok: false; reason: BiometricFailure };

/** True when the phone has a fingerprint or face sensor with at least one enrolled. */
export async function biometricsAvailable(): Promise<boolean> {
  try {
    return (
      (await LocalAuthentication.hasHardwareAsync()) &&
      (await LocalAuthentication.isEnrolledAsync())
    );
  } catch {
    return false;
  }
}

/** Which sensor the phone has, so the sign-in button can show the matching icon. */
export async function biometricKind(): Promise<"face" | "fingerprint"> {
  try {
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    const { FACIAL_RECOGNITION, FINGERPRINT } = LocalAuthentication.AuthenticationType;
    // A phone with both is shown the fingerprint, the more common sensor.
    return types.includes(FACIAL_RECOGNITION) && !types.includes(FINGERPRINT)
      ? "face"
      : "fingerprint";
  } catch {
    return "fingerprint";
  }
}

function failureFor(
  error: Extract<LocalAuthentication.LocalAuthenticationResult, { success: false }>["error"],
): BiometricFailure {
  switch (error) {
    case "user_cancel":
    case "system_cancel":
    case "app_cancel":
    case "user_fallback":
      return "cancelled";
    case "lockout":
      return "lockout";
    case "not_enrolled":
    case "not_available":
    case "passcode_not_set":
      return "unavailable";
    default:
      return "failed";
  }
}

// The phone's own prompt decides. Only a fingerprint or face is accepted, not the
// phone's PIN or pattern: the account password is the other way in, and every screen
// that asks for this also offers it.
export async function authenticate(promptMessage: string): Promise<BiometricResult> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: translate("common.cancel"),
      disableDeviceFallback: true,
      // Hides the iPhone "Enter Passcode" button that appears after failed attempts.
      fallbackLabel: "",
    });
    return result.success ? { ok: true } : { ok: false, reason: failureFor(result.error) };
  } catch {
    return { ok: false, reason: "failed" };
  }
}
