// Boundary between the unlock UI and the backend. The API has no unlock
// endpoint yet, and device transport is undecided, so the only implementation
// is the demo one below: it unlocks nothing and does not contact a server.
//
// Intended flow: the server issues a one-time code and shows it on the phone;
// the user types it on the safe's keypad; the safe reports it to the server,
// which checks it. The phone only displays the code and waits for the result.
// The server must generate the code with a secure random source, bind it to the
// user and device, and enforce expiry, attempt limits, and authorization.
//
// When the real API exists, implement UnlockService against it and swap the
// export at the bottom.

export type UnlockErrorCode = "rate_limited" | "device_offline" | "unavailable";

export class UnlockFailure extends Error {
  constructor(readonly code: UnlockErrorCode) {
    super(code);
  }
}

export type UnlockStatus =
  | "waiting"
  | "confirmed"
  | "expired"
  | "locked_out"
  | "cancelled";

export type UnlockSession = {
  code: string;
  expiresInSeconds: number;
};

export type UnlockService = {
  isDemo: boolean;
  start(): Promise<UnlockSession>;
  status(): Promise<UnlockStatus>;
  // Invalidates the code, so an abandoned one cannot be typed on the safe later.
  cancel(): Promise<void>;
  // Demo only: stands in for typing the code on the safe.
  simulateEntryOnSafe?: () => void;
};

// Placeholder: the real code lifetime is not decided yet.
const CODE_LIFETIME_SECONDS = 120;

// Placeholder too: the code length is whatever the safe's keypad will accept.
export const CODE_LENGTH = 4;

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createDemoService(): UnlockService {
  let expiresAt = 0;
  let state: UnlockStatus = "cancelled";

  return {
    isDemo: true,

    async start() {
      await delay(700);
      // Demo only. A real code comes from the server's secure random source. Four
      // digits give few combinations, so the real service must also limit attempts.
      const code = String(Math.floor(Math.random() * 10_000)).padStart(
        CODE_LENGTH,
        "0",
      );
      expiresAt = Date.now() + CODE_LIFETIME_SECONDS * 1000;
      state = "waiting";
      return { code, expiresInSeconds: CODE_LIFETIME_SECONDS };
    },

    async status() {
      await delay(150);
      if (state === "waiting" && Date.now() >= expiresAt) {
        state = "expired";
      }
      return state;
    },

    async cancel() {
      if (state === "waiting") {
        state = "cancelled";
      }
    },

    simulateEntryOnSafe() {
      if (state === "waiting") {
        state = "confirmed";
      }
    },
  };
}

export const unlockService: UnlockService = createDemoService();
