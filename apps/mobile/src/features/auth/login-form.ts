import { emailError } from "@/features/settings/forms";
import { translate } from "@/lib/i18n";

export type LoginValues = {
  email: string;
  password: string;
};

export type LoginErrors = Partial<Record<keyof LoginValues, string>>;

// A usability check only; the backend remains the authority on credentials.
export function validateLogin({ email, password }: LoginValues): LoginErrors {
  const errors: LoginErrors = {};

  const emailMessage = emailError(email);
  if (emailMessage) errors.email = emailMessage;

  if (!password) errors.password = translate("validation.password");

  return errors;
}

// The field the screen should focus after a failed check, in on-screen order.
export function firstInvalidField(
  errors: LoginErrors,
): keyof LoginValues | undefined {
  if (errors.email) return "email";
  if (errors.password) return "password";
}
