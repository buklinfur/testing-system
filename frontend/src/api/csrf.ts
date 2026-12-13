/**
 * The CSRF token of the session (docs/AUTH.md): sent as X-CSRF-Token with every unsafe request. It comes in every
 * answer that describes the session (login, totp, qr, me, password, profile, admin me) and changes on login and on a
 * password change, so it is taken from each such answer.
 */
import { isRecord } from "./errors.ts";

export const CSRF_HEADER = "X-CSRF-Token";

const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

let token: string | null = null;

export function csrfToken(): string | null {
  return token;
}

export function setCsrfToken(value: string | null): void {
  token = value;
}

/** Takes csrf_token from an answer body that has one; anything else leaves the token as it is. */
export function rememberCsrf(body: unknown): void {
  if (isRecord(body) && typeof body.csrf_token === "string" && body.csrf_token !== "") {
    token = body.csrf_token;
  }
}

export function needsCsrf(method: string): boolean {
  return UNSAFE.has(method.toUpperCase());
}
