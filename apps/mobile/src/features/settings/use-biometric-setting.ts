import { useEffect, useState } from "react";

import { ApiRequestError, errorMessage } from "@/lib/api/client";
import { biometricsAvailable } from "@/lib/biometric";
import {
  clearBiometricSetup,
  enableBiometricLock,
  type EnableFailure,
} from "@/lib/biometric-lock";
import { translate, type MessageKey } from "@/lib/i18n";
import { getSession, reauthenticate } from "@/lib/session";
import { readBiometricAccount } from "@/lib/token-storage";

type State =
  | { status: "loading" }
  | { status: "ready"; available: boolean; enabled: boolean };

const failureKeys = {
  unsupported: "biometricSetting.unsupported",
  cancelled: "biometricSetting.cancelled",
  lockout: "biometricSetting.lockout",
  unavailable: "offer.unavailable",
  failed: "biometricSetting.failed",
} as const satisfies Record<EnableFailure, MessageKey>;

// Whether a fingerprint or face opens the app while signed in and confirms a safe
// unlock. That makes it a second way to show the unlock code, so turning it on first
// asks for the password. The password itself is never stored.
export function useBiometricSetting() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const available = await biometricsAvailable();
      const session = getSession();
      let enabled = false;
      try {
        enabled =
          session.status === "signed-in" &&
          (await readBiometricAccount()) === session.user.email.trim().toLowerCase();
      } catch {
        // An unreadable marker shows as off; turning it on writes it again.
      }
      if (active) setState({ status: "ready", available, enabled });
    })();
    return () => {
      active = false;
    };
  }, []);

  /** Resolves with a message to show when it could not be turned on, or undefined when it was. */
  async function enable(password: string): Promise<string | undefined> {
    const session = getSession();
    if (state.status !== "ready" || session.status !== "signed-in") return;

    setBusy(true);
    try {
      try {
        await reauthenticate(password);
      } catch (error) {
        return errorMessage(error);
      }
      const result = await enableBiometricLock(session.user.email);
      if (!result.ok) return translate(failureKeys[result.reason]);
      setState({ ...state, enabled: true });
    } catch (error) {
      return error instanceof ApiRequestError
        ? errorMessage(error)
        : translate("biometricSetting.failed");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (state.status !== "ready") return;
    setBusy(true);
    try {
      await clearBiometricSetup();
      setState({ ...state, enabled: false });
    } finally {
      setBusy(false);
    }
  }

  return { state, busy, enable, disable };
}
