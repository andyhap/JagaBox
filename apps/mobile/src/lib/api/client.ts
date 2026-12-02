// Mobile counterpart of apps/web/src/lib/api/client.ts. The web sends a cookie plus
// a CSRF header; mobile sends the opaque session token as `Authorization: Bearer`,
// which needs no CSRF token (docs/system-design/authentication.md, section 2.2).

import { translate } from "@/lib/i18n";

import { localizeApiMessage, localizeFieldMessage } from "./localize";

const REQUEST_TIMEOUT_MS = 15_000;

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export function unexpectedResponse(status: number) {
  return new ApiRequestError(status, "unexpected_response", translate("error.server"));
}

// Memory only. The persistent copy lives in secure storage (token-storage.ts).
let authToken: string | undefined;
let onUnauthenticated = () => {};

export function setAuthToken(token: string | undefined) {
  authToken = token;
}

export function setUnauthenticatedHandler(handler: () => void) {
  onUnauthenticated = handler;
}

/** The session token in use, for requests the app does not make with fetch (photos). */
export const currentAuthToken = () => authToken;

// EXPO_PUBLIC_ values are bundled into the app, so this holds only the public address.
export function apiOrigin(): string {
  const origin = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
  if (!origin) {
    throw new ApiRequestError(0, "not_configured", translate("error.notConfigured"));
  }
  return origin;
}

function apiBase(): string {
  return `${apiOrigin()}/api/v1`;
}

function stringFields(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null) return {};
  return Object.fromEntries(
    Object.entries(value)
      .filter((entry): entry is [string, string] => typeof entry[1] === "string")
      .map(([name, message]) => [name, localizeFieldMessage(message)]),
  );
}

async function toRequestError(response: Response): Promise<ApiRequestError> {
  if (response.status >= 500) return unexpectedResponse(response.status);

  try {
    const { error } = (await response.json()) as {
      error?: Record<string, unknown>;
    };
    if (typeof error?.code !== "string" || typeof error.message !== "string") {
      return unexpectedResponse(response.status);
    }

    const retryAfter = Number(response.headers.get("retry-after"));
    return new ApiRequestError(
      response.status,
      error.code,
      localizeApiMessage(error.code, error.message),
      stringFields(error.fields),
      retryAfter > 0 ? retryAfter : undefined,
    );
  } catch {
    return unexpectedResponse(response.status);
  }
}

export async function apiRequest<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const url = `${apiBase()}${path}`;
  const token = authToken;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  // fetch has no timeout of its own, and a stalled request would keep the form busy.
  // The timer also covers reading the body, which arrives after fetch resolves.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        // Mobile authenticates with the Bearer header only. Never send or keep a cookie,
        // so a cookie can never stand in for the token.
        credentials: "omit",
        signal: controller.signal,
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
    } catch {
      throw new ApiRequestError(0, "network_error", translate("error.network"));
    }

    if (!response.ok) {
      const error = await toRequestError(response);
      // A late answer to a replaced token says nothing about the session in use now.
      if (error.code === "unauthenticated" && token && token === authToken) onUnauthenticated();
      throw error;
    }

    if (response.status === 204) return undefined as T;

    try {
      return (await response.json()) as T;
    } catch {
      throw unexpectedResponse(response.status);
    }
  } finally {
    clearTimeout(timer);
  }
}

// Safe to show: the API's messages never repeat submitted values.
export function errorMessage(error: unknown): string {
  return error instanceof ApiRequestError ? error.message : translate("error.server");
}
