import { Alert } from "react-native";

import { biometricsAvailable } from "@/lib/biometric";
import { enableBiometricLock, type EnableFailure } from "@/lib/biometric-lock";
import { translate, type MessageKey } from "@/lib/i18n";
import { getSession } from "@/lib/session";
import { readBiometricAccount } from "@/lib/token-storage";

const failureKeys = {
  unsupported: "offer.unsupported",
  lockout: "offer.lockout",
  unavailable: "offer.unavailable",
  failed: "offer.failed",
} as const satisfies Record<Exclude<EnableFailure, "cancelled">, MessageKey>;

async function turnOn(email: string) {
  const result = await enableBiometricLock(email);
  // Cancelling is the user's answer, so it needs no explanation.
  if (!result.ok && result.reason !== "cancelled") {
    Alert.alert(translate("offer.offTitle"), translate(failureKeys[result.reason]));
  }
}

/**
 * Right after a password sign-in, offers the fingerprint or face lock. Does nothing
 * when it is already on for this email, when the phone cannot do it, or when the
 * password is temporary and must be replaced first.
 */
export async function offerBiometricSetup(email: string) {
  try {
    const session = getSession();
    if (session.status === "signed-in" && session.mustChangePassword) return;
    if (!(await biometricsAvailable())) return;
    if ((await readBiometricAccount()) === email.trim().toLowerCase()) return;
  } catch {
    return;
  }

  Alert.alert(translate("offer.title"), translate("offer.body"), [
    { text: translate("offer.notNow"), style: "cancel" },
    { text: translate("offer.turnOn"), onPress: () => void turnOn(email) },
  ]);
}
