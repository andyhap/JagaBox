import { useEffect, useState } from "react";

import { errorMessage } from "@/lib/api/client";
import { biometricKind } from "@/lib/biometric";
import { biometricSignInEmail } from "@/lib/biometric-login";
import { translate } from "@/lib/i18n";
import { signIn, signInWithBiometrics } from "@/lib/session";

import {
  firstInvalidField,
  validateLogin,
  type LoginErrors,
  type LoginValues,
} from "./login-form";
import { offerBiometricSetup } from "./offer-biometric";

// State and submit flow of the login screen, the same steps as the web LoginPage,
// plus the fingerprint or face sign-in. The screen owns layout and focus: `submit`
// returns the field to focus when the form is invalid, so this hook needs no refs.
export function useLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [notice, setNotice] = useState("");
  const [isSigningIn, setIsSigningIn] = useState(false);
  // Set when this phone has biometric sign-in on, so the screen can offer the button.
  const [biometricEmail, setBiometricEmail] = useState<string | null>(null);
  const [biometricIcon, setBiometricIcon] = useState<"face" | "fingerprint">(
    "fingerprint",
  );

  useEffect(() => {
    let active = true;
    Promise.all([biometricSignInEmail(), biometricKind()]).then(([saved, kind]) => {
      if (!active) return;
      setBiometricEmail(saved);
      setBiometricIcon(kind);
    });
    return () => {
      active = false;
    };
  }, []);

  async function submit(): Promise<keyof LoginValues | undefined> {
    if (isSigningIn) return;

    const nextErrors = validateLogin({ email, password });
    setErrors(nextErrors);
    setNotice("");

    const invalid = firstInvalidField(nextErrors);
    if (invalid) return invalid;

    setIsSigningIn(true);
    try {
      await signIn({ email, password });
      setPassword("");
      // The screen is replaced by the app now, so this runs on its own.
      void offerBiometricSetup({ email, password });
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      setIsSigningIn(false);
    }
  }

  async function submitWithBiometrics() {
    if (isSigningIn) return;

    setErrors({});
    setNotice("");
    setIsSigningIn(true);
    try {
      const outcome = await signInWithBiometrics();
      if (outcome === "expired") {
        setBiometricEmail(null);
        setNotice(translate("auth.biometricExpired"));
      } else if (outcome === "failed") {
        setNotice(translate("auth.biometricFailed"));
      }
      // A cancelled prompt is the user's choice, so it shows nothing.
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      setIsSigningIn(false);
    }
  }

  return {
    email,
    setEmail,
    password,
    setPassword,
    showPassword,
    toggleShowPassword: () => setShowPassword((shown) => !shown),
    errors,
    notice,
    isSigningIn,
    submit,
    biometricEmail,
    biometricIcon,
    submitWithBiometrics,
  };
}
