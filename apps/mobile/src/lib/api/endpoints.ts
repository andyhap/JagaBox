import { Platform } from "react-native";

import { translate } from "@/lib/i18n";

import { apiRequest, ApiRequestError, unexpectedResponse } from "./client";

export type AccountRole = "master" | "member";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
};

export type SessionState = {
  user: SessionUser;
  must_change_password: boolean;
  session: { expires_at: string };
};

export type LoginRequest = {
  email: string;
  password: string;
  // Left out until the mobile Remember me behavior is decided
  // (docs/system-design/authentication.md, section 9). The server then uses 7 days.
  remember_me?: boolean;
};

export type LoginResponse = SessionState & { token: string };

// The API chooses how to deliver the credential from this value: `web` answers with
// a cookie, which this client does not handle, so only the native platforms sign in.
function clientType(): "android" | "ios" {
  if (Platform.OS === "android" || Platform.OS === "ios") return Platform.OS;
  throw new ApiRequestError(
    0,
    "unsupported_platform",
    translate("error.unsupportedPlatform"),
  );
}

export async function requestLogin(
  credentials: LoginRequest,
): Promise<LoginResponse> {
  const response = await apiRequest<LoginResponse>("POST", "/auth/login", {
    ...credentials,
    client_type: clientType(),
  });
  // The token is the whole point of a native login, so a response without it is a failure.
  if (typeof response.token !== "string" || !response.token) {
    throw unexpectedResponse(200);
  }
  return response;
}

export const requestLogout = () => apiRequest<void>("POST", "/auth/logout");
export const fetchSession = () => apiRequest<SessionState>("GET", "/auth/me");

const RECOVERY_PATH = "/auth/password-recovery";

export const requestRecoveryCode = (body: { name: string; email: string }) =>
  apiRequest<{ resend_after_seconds: number }>(
    "POST",
    `${RECOVERY_PATH}/request-code`,
    body,
  );
export const verifyRecoveryCode = (body: { email: string; code: string }) =>
  apiRequest<{ recovery_grant: string }>(
    "POST",
    `${RECOVERY_PATH}/verify-code`,
    body,
  );
export const resetPassword = (body: {
  recovery_grant: string;
  new_password: string;
  confirm_password: string;
}) => apiRequest<void>("POST", `${RECOVERY_PATH}/reset`, body);
