// Boundary between the Settings UI and the backend. The shapes and error codes
// follow the implemented API (docs/system-design/api-contracts.md, sections 4.3
// and 6), the same routes the web Settings page uses. The backend stays the
// authority on roles, uniqueness, and password rules; the UI only hides controls
// for usability.

import { ApiRequestError, apiRequest } from "@/lib/api/client";
import { updateCurrentUser } from "@/lib/session";

export type AccountRole = "master" | "member";

export type Account = {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
  mustChangePassword: boolean;
  tempPasswordExpiresAt: string | null;
};

export type AccountErrorCode =
  | "email_taken"
  | "validation_failed"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "network"
  | "unavailable";

export class AccountFailure extends Error {
  constructor(
    readonly code: AccountErrorCode,
    // Messages from the server, keyed by form field. They never repeat what was submitted.
    readonly fields: Record<string, string> = {},
  ) {
    super(code);
  }
}

export type AccountService = {
  getProfile(): Promise<Account>;
  saveName(name: string): Promise<Account>;
  listAccounts(): Promise<Account[]>;
  createAccount(input: {
    name: string;
    email: string;
  }): Promise<{ account: Account; temporaryPassword: string }>;
  removeAccount(id: string): Promise<void>;
  changePassword(input: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<void>;
};

type ApiProfile = {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
};

type ApiAccount = ApiProfile & {
  must_change_password: boolean;
  temp_password_expires_at: string | null;
};

// /profile answers without the temporary-password fields that /accounts adds.
function toAccount(account: ApiProfile & Partial<ApiAccount>): Account {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    mustChangePassword: account.must_change_password ?? false,
    tempPasswordExpiresAt: account.temp_password_expires_at ?? null,
  };
}

const FORM_FIELDS: Record<string, string> = {
  current_password: "currentPassword",
  new_password: "newPassword",
  confirm_password: "confirmPassword",
};

// The API names password fields in snake_case; the forms use camelCase.
function formFields(fields: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(fields).map(([name, message]) => [
      FORM_FIELDS[name] ?? name,
      message,
    ]),
  );
}

export function toFailure(error: unknown): AccountFailure {
  if (error instanceof AccountFailure) return error;
  if (!(error instanceof ApiRequestError)) return new AccountFailure("unavailable");

  switch (error.code) {
    case "email_taken":
      return new AccountFailure("email_taken", { email: error.message });
    case "validation_failed":
      return new AccountFailure("validation_failed", formFields(error.fields));
    case "forbidden":
    case "master_protected":
    case "temporary_password_expired":
    case "password_change_required":
      return new AccountFailure("forbidden");
    case "not_found":
      return new AccountFailure("not_found");
    case "rate_limited":
      return new AccountFailure("rate_limited");
    case "network_error":
    case "not_configured":
    case "unsupported_platform":
      return new AccountFailure("network");
    default:
      // An expired session has already signed the user out through the API client.
      return new AccountFailure("unavailable");
  }
}

async function call<T>(request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (error) {
    throw toFailure(error);
  }
}

export const accountService: AccountService = {
  async getProfile() {
    return toAccount(await call(apiRequest<ApiProfile>("GET", "/profile")));
  },

  async saveName(name) {
    const profile = await call(
      apiRequest<ApiProfile>("PATCH", "/profile", { name }),
    );
    // The header and any other screen reading the session show the saved name too.
    updateCurrentUser({ name: profile.name });
    return toAccount(profile);
  },

  async listAccounts() {
    const { accounts } = await call(
      apiRequest<{ accounts: ApiAccount[] }>("GET", "/accounts"),
    );
    return accounts.map(toAccount);
  },

  async createAccount({ name, email }) {
    const { account, temporary_password } = await call(
      apiRequest<{ account: ApiAccount; temporary_password: string }>(
        "POST",
        "/accounts",
        { name, email },
      ),
    );
    return { account: toAccount(account), temporaryPassword: temporary_password };
  },

  async removeAccount(id) {
    await call(
      apiRequest<void>("DELETE", `/accounts/${encodeURIComponent(id)}`),
    );
  },

  async changePassword({ currentPassword, newPassword, confirmPassword }) {
    await call(
      apiRequest<void>("POST", "/profile/change-password", {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      }),
    );
  },
};
