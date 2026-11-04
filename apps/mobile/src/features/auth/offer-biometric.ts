import { Alert } from "react-native";

import { biometricsAvailable } from "@/lib/biometric";
import { enableBiometricSignIn, type EnableFailure } from "@/lib/biometric-login";
import { translate, type MessageKey } from "@/lib/i18n";
import { getSession } from "@/lib/session";
import { readBiometricAccount } from "@/lib/token-storage";

const failureKeys = {
  unsupported: "offer.unsupported",
  lockout: "offer.lockout",
  unavailable: "offer.unavailable",
  failed: "offer.failed",
} as const satisfies Record<Exclude<EnableFailure, "cancelled">, MessageKey>;

async function turnOn(credentials: { email: string; password: string }) {
  const result = await enableBiometricSignIn(credentials);
  // Cancelling is the user's answer, so it needs no explanation.
  if (!result.ok && result.reason !== "cancelled") {
    Alert.alert(translate("offer.offTitle"), translate(failureKeys[result.reason]));
  }
}

/**
 * Right after a password sign-in, offers to save the details behind the fingerprint or
 * face. Does nothing when it is already set up for this email, when the phone cannot
 * do it, or when the password is temporary and about to be replaced.
 */
export async function offerBiometricSetup(credentials: {
  email: string;
  password: string;
}) {
  try {
    const session = getSession();
    if (session.status === "signed-in" && session.mustChangePassword) return;
    if (!(await biometricsAvailable())) return;
    if ((await readBiometricAccount()) === credentials.email.trim().toLowerCase()) return;
  } catch {
    return;
  }

  Alert.alert(translate("offer.title"), translate("offer.body"), [
    { text: translate("offer.notNow"), style: "cancel" },
    { text: translate("offer.turnOn"), onPress: () => void turnOn(credentials) },
  ]);
}
