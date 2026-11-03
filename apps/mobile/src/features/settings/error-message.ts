import { AccountFailure } from "./account-service";

const messages = {
  email_taken: "This email already belongs to an active account.",
  invalid_current_password: "That is not your current password.",
  same_password: "Choose a password different from the current one.",
  forbidden: "You do not have permission to do that.",
  not_found: "That account is no longer available.",
  rate_limited: "Too many attempts. Wait a few minutes and try again.",
  network: "Cannot reach SmartSafe. Check your connection and try again.",
  unavailable: "Something went wrong. Please try again.",
} as const;

// Safe to show: never repeats submitted values or backend internals.
export function errorMessage(error: unknown): string {
  return messages[error instanceof AccountFailure ? error.code : "unavailable"];
}
