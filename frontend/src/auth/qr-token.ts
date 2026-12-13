/**
 * The one-time token of a QR login comes in the fragment of /login/qr#<token> (never sent to a server, never in a
 * Referer). It is taken out of the address bar at once with history.replaceState, before any request, and kept only
 * in the memory of this page.
 */
import { QR_PATH } from "./next.ts";
import type { Place } from "./place.ts";

// secrets.token_urlsafe of the backend (login_tokens.new_token); the body of POST /api/auth/qr allows 256
const TOKEN = /^[A-Za-z0-9_-]{16,256}$/;

export function tokenFromHash(hash: string): string | null {
  const raw = (hash.startsWith("#") ? hash.slice(1) : hash).trim();
  return TOKEN.test(raw) ? raw : null;
}

let captured: string | null = null;

/**
 * On /login/qr with a fragment: remember the token (a broken fragment remembers nothing) and remove the fragment
 * from the address bar and the history entry. Anywhere else nothing happens.
 */
export function captureQrToken(here: Place, history: Pick<History, "replaceState" | "state">): void {
  if (here.hash === "" || here.hash === "#") return;
  if (here.pathname.replace(/\/+$/, "").toLowerCase() !== QR_PATH) return;
  const token = tokenFromHash(here.hash);
  if (token !== null) captured = token;
  history.replaceState(history.state, "", `${here.pathname}${here.search}`);
}

export function capturedQrToken(): string | null {
  return captured;
}

/** After the token was used (or refused for good): it is gone from memory too. */
export function forgetQrToken(): void {
  captured = null;
}
