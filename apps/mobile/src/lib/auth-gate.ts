import type { Session } from "./session";

export type Gate =
  | "loading"
  | "unavailable"
  | "locked"
  | "sign-in"
  | "password-change"
  | "app";

// Mobile counterpart of redirectFor in apps/web/src/lib/session.ts. The app has no
// URL to redirect from, so the root layout shows the screen this returns instead.
// A usability gate only: the API refuses protected data whatever the app shows.
export function gateFor(session: Session): Gate {
  switch (session.status) {
    case "loading":
      return "loading";
    case "unavailable":
      return "unavailable";
    case "locked":
      return "locked";
    case "signed-out":
      return "sign-in";
    case "signed-in":
      // The API allows only a few routes until the temporary password is replaced.
      return session.mustChangePassword ? "password-change" : "app";
  }
}
