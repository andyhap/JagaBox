import { translate } from "@/lib/i18n";

// Usability checks only; the backend remains the authority on every value.
// Limits match the web client and api/src/lib/accounts.ts and password.ts.
export const MAX_NAME_LENGTH = 100;
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AddAccountValues = { fullName: string; email: string };
export type AddAccountErrors = Partial<Record<keyof AddAccountValues, string>>;

export type ChangePasswordValues = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};
export type ChangePasswordErrors = Partial<
  Record<keyof ChangePasswordValues, string>
>;

export function fullNameError(fullName: string): string | undefined {
  const trimmed = fullName.trim();
  if (!trimmed) return translate("validation.fullName");
  if (trimmed.length > MAX_NAME_LENGTH) {
    return translate("validation.maxLength", { n: MAX_NAME_LENGTH });
  }
}

export function emailError(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) return translate("validation.email");
  if (!EMAIL_PATTERN.test(trimmed)) {
    return translate("validation.emailInvalid");
  }
}

export function validateAddAccount({
  fullName,
  email,
}: AddAccountValues): AddAccountErrors {
  const errors: AddAccountErrors = {};
  const nameMessage = fullNameError(fullName);
  if (nameMessage) errors.fullName = nameMessage;
  const emailMessage = emailError(email);
  if (emailMessage) errors.email = emailMessage;
  return errors;
}

export type NewPasswordValues = Pick<
  ChangePasswordValues,
  "newPassword" | "confirmPassword"
>;
export type NewPasswordErrors = Partial<Record<keyof NewPasswordValues, string>>;

export function validateChangePassword({
  currentPassword,
  ...newPasswordValues
}: ChangePasswordValues): ChangePasswordErrors {
  const errors: ChangePasswordErrors = validateNewPassword(newPasswordValues);
  if (!currentPassword) errors.currentPassword = translate("validation.currentPassword");
  return errors;
}

// Also used by password recovery, where there is no current password to ask for.
export function validateNewPassword({
  newPassword,
  confirmPassword,
}: NewPasswordValues): NewPasswordErrors {
  const errors: NewPasswordErrors = {};

  if (!newPassword) {
    errors.newPassword = translate("validation.newPassword");
  } else if (newPassword.length < MIN_PASSWORD_LENGTH) {
    errors.newPassword = translate("validation.minLength", { n: MIN_PASSWORD_LENGTH });
  } else if (newPassword.length > MAX_PASSWORD_LENGTH) {
    errors.newPassword = translate("validation.maxLength", { n: MAX_PASSWORD_LENGTH });
  }

  if (!confirmPassword) {
    errors.confirmPassword = translate("validation.confirmPassword");
  } else if (confirmPassword !== newPassword) {
    errors.confirmPassword = translate("validation.mismatch");
  }

  return errors;
}

export function accountStatus(
  account: { mustChangePassword: boolean; tempPasswordExpiresAt: string | null },
  now = Date.now(),
): string {
  if (!account.mustChangePassword) return translate("settings.accountStatus.active");
  const expiresAt = account.tempPasswordExpiresAt;
  return expiresAt && new Date(expiresAt).getTime() > now
    ? translate("settings.accountStatus.awaiting")
    : translate("settings.accountStatus.expired");
}

// Array.from keeps a character outside the basic plane in one piece.
export function nameInitial(fullName: string): string {
  return Array.from(fullName.trim())[0]?.toUpperCase() ?? "?";
}
