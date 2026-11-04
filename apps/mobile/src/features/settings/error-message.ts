import { translate } from "@/lib/i18n";

import { AccountFailure } from "./account-service";

// Safe to show: never repeats submitted values or backend internals.
export function errorMessage(error: unknown): string {
  const code = error instanceof AccountFailure ? error.code : "unavailable";
  switch (code) {
    case "email_taken":
    case "validation_failed":
    case "forbidden":
    case "not_found":
    case "rate_limited":
      return translate(`settings.error.${code}`);
    case "network":
      return translate("error.network");
    default:
      return translate("error.server");
  }
}
