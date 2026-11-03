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
  if (!trimmed) return "Enter a full name.";
  if (trimmed.length > MAX_NAME_LENGTH) {
    return `Use at most ${MAX_NAME_LENGTH} characters.`;
  }
}

export function emailError(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) return "Enter an email address.";
  if (!EMAIL_PATTERN.test(trimmed)) {
    return "Enter a valid email address, like you@example.com.";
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

export function validateChangePassword({
  currentPassword,
  newPassword,
  confirmPassword,
}: ChangePasswordValues): ChangePasswordErrors {
  const errors: ChangePasswordErrors = {};

  if (!currentPassword) errors.currentPassword = "Enter your current password.";

  if (!newPassword) {
    errors.newPassword = "Enter a new password.";
  } else if (newPassword.length < MIN_PASSWORD_LENGTH) {
    errors.newPassword = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  } else if (newPassword.length > MAX_PASSWORD_LENGTH) {
    errors.newPassword = `Use at most ${MAX_PASSWORD_LENGTH} characters.`;
  }

  if (!confirmPassword) {
    errors.confirmPassword = "Confirm your new password.";
  } else if (confirmPassword !== newPassword) {
    errors.confirmPassword = "The passwords do not match.";
  }

  return errors;
}

export function accountStatus(
  account: { mustChangePassword: boolean; tempPasswordExpiresAt: string | null },
  now = Date.now(),
): string {
  if (!account.mustChangePassword) return "Active";
  const expiresAt = account.tempPasswordExpiresAt;
  return expiresAt && new Date(expiresAt).getTime() > now
    ? "Awaiting first sign-in"
    : "Temporary password expired";
}

// Array.from keeps a character outside the basic plane in one piece.
export function nameInitial(fullName: string): string {
  return Array.from(fullName.trim())[0]?.toUpperCase() ?? "?";
}
