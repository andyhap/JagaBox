import { useState } from "react";

import { errorMessage } from "@/lib/api/client";
import { signIn } from "@/lib/session";

import {
  firstInvalidField,
  validateLogin,
  type LoginErrors,
  type LoginValues,
} from "./login-form";
import { offerBiometricSetup } from "./offer-biometric";

// State and submit flow of the login screen, the same steps as the web LoginPage. There
// is no fingerprint sign-in: after a sign out the password is the only way back in
// (docs/system-design/authentication.md, section 2.3). The screen owns layout and
// focus: `submit` returns the field to focus when the form is invalid.
export function useLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [notice, setNotice] = useState("");
  const [isSigningIn, setIsSigningIn] = useState(false);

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
      void offerBiometricSetup(email);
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
  };
}
