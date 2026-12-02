import { useEffect, useState } from "react";

import { ApiRequestError, errorMessage } from "@/lib/api/client";
import { translate } from "@/lib/i18n";
import {
  requestRecoveryCode,
  resetPassword,
  verifyRecoveryCode,
} from "@/lib/api/endpoints";
import {
  validateNewPassword,
  type NewPasswordErrors,
} from "@/features/settings/forms";

import {
  sanitizeCode,
  validateCodeRequest,
  validateVerification,
} from "./forgot-password-form";

type FieldErrors = Partial<Record<"name" | "email" | "code", string>>;

// The two pages before the new password. The new-password page is not a step of its
// own: it shows whenever a recovery grant exists.
export type RecoveryStep = "details" | "code";

// Same flow as apps/web ForgotPasswordPage, split over pages: name and email, then the
// code, then a new password. The code and the recovery grant live only in this state,
// so they are never logged, stored, or put in a URL.
export function useForgotPassword() {
  const [step, setStep] = useState<RecoveryStep>("details");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCodeValue] = useState("");
  const [recoveryGrant, setRecoveryGrant] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  // Whose code was last requested, so going back and forward does not ask again.
  const [lastRequested, setLastRequested] = useState<string | null>(null);

  // Counts the resend wait down once a second.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const requestKey = () => `${name.trim().toLowerCase()}|${email.trim().toLowerCase()}`;

  // `advance` moves to the code page once the request went out.
  async function requestCode(advance: boolean) {
    setIsSending(true);
    try {
      const { resend_after_seconds } = await requestRecoveryCode({ name, email });
      setCooldown(resend_after_seconds);
      setLastRequested(requestKey());
      // The same words for every outcome, so the screen never reveals a registered email.
      setNotice(
        advance ? "" : translate("forgot.newCodeSent"),
      );
      if (advance) setStep("code");
    } catch (error) {
      if (error instanceof ApiRequestError && error.retryAfterSeconds) {
        setCooldown(error.retryAfterSeconds);
      }
      const fields = error instanceof ApiRequestError ? error.fields : {};
      if (advance && (fields.name || fields.email)) {
        setErrors({ name: fields.name, email: fields.email });
      } else {
        setNotice(errorMessage(error));
      }
    } finally {
      setIsSending(false);
    }
  }

  /** From the first page: asks for a code and opens the code page. */
  async function sendCode() {
    if (isSending) return;
    setNotice("");
    const found = validateCodeRequest({ name, email });
    setErrors(found);
    if (found.name || found.email) return;

    // Inside the resend wait the code already sent is still valid, and asking again
    // would only be refused. Going back and forward just returns to the code page.
    if (cooldown > 0 && lastRequested === requestKey()) {
      setStep("code");
      return;
    }
    await requestCode(true);
  }

  /** From the code page: asks for a new code and stays there. */
  async function resendCode() {
    setNotice("");
    setErrors({});
    await requestCode(false);
  }

  async function verify() {
    if (isVerifying) return;
    setNotice("");
    const found = validateVerification({ email, code });
    setErrors(found);
    if (found.email || found.code) return;

    setIsVerifying(true);
    try {
      const { recovery_grant } = await verifyRecoveryCode({ email, code });
      setRecoveryGrant(recovery_grant);
    } catch (error) {
      const fields = error instanceof ApiRequestError ? error.fields : {};
      setErrors({ code: fields.code });
      if (!fields.code) setNotice(errorMessage(error));
    } finally {
      setIsVerifying(false);
    }
  }

  /** Back to the first page to change the name or email. */
  function goToDetails() {
    setStep("details");
    setErrors({});
    setNotice("");
    setCodeValue("");
  }

  function leaveNewPasswordStep() {
    setRecoveryGrant(null);
    setCodeValue("");
  }

  return {
    step,
    name,
    setName,
    email,
    setEmail,
    code,
    setCode: (value: string) => {
      setCodeValue(sanitizeCode(value));
      setErrors((current) => ({ ...current, code: undefined }));
    },
    recoveryGrant,
    errors,
    notice,
    isSending,
    isVerifying,
    cooldown,
    sendCode,
    resendCode,
    verify,
    goToDetails,
    leaveNewPasswordStep,
  };
}

// The last step: the recovery grant from verifying the code allows one password reset.
export function useNewPassword(recoveryGrant: string, onDone: () => void) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<NewPasswordErrors>({});
  const [notice, setNotice] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function submit() {
    if (isSaving) return;
    setNotice("");
    const found = validateNewPassword({ newPassword, confirmPassword });
    setErrors(found);
    if (found.newPassword || found.confirmPassword) return;

    setIsSaving(true);
    try {
      await resetPassword({
        recovery_grant: recoveryGrant,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      onDone();
    } catch (error) {
      const fields = error instanceof ApiRequestError ? error.fields : {};
      const serverErrors = {
        newPassword: fields.new_password,
        confirmPassword: fields.confirm_password,
      };
      setErrors(serverErrors);
      if (!serverErrors.newPassword && !serverErrors.confirmPassword) {
        setNotice(errorMessage(error));
      }
      setIsSaving(false);
    }
  }

  return {
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    errors,
    notice,
    isSaving,
    submit,
  };
}
