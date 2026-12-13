/**
 * The page to return to after login (`/login?next=…`). Only a path of this site is accepted: one leading «/», never
 * «//» or a backslash (browsers read both as another host), no control characters, the same origin after parsing,
 * and never a login page itself (that would send the user from login to login). Anything else becomes «/».
 */
import type { Place } from "./place.ts";

export const LOGIN_PATH = "/login";
export const QR_PATH = "/login/qr";
export const HOME = "/";

function normalized(pathname: string): string {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    // a broken %-escape: compare it as it is
  }
  // the router matches paths case-insensitively and ignores a trailing slash
  return path.toLowerCase().replace(/\/+$/, "");
}

/** /login, /login/qr and anything under /login/, in any case and spelling the router would match. */
export function isLoginPath(pathname: string): boolean {
  const path = normalized(pathname);
  return path === LOGIN_PATH || path.startsWith(`${LOGIN_PATH}/`);
}

const UNSAFE = /[\u0000-\u001f\u007f\\]/;

export function safeNext(raw: string | null | undefined, origin: string): string {
  if (raw === null || raw === undefined || !raw.startsWith("/") || raw.startsWith("//") || UNSAFE.test(raw)) {
    return HOME;
  }
  let url: URL;
  let base: URL;
  try {
    base = new URL(origin);
    url = new URL(raw, base);
  } catch {
    return HOME;
  }
  if (url.origin !== base.origin || isLoginPath(url.pathname)) return HOME;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** The login page that brings the user back to `here` (its path and query; the fragment stays behind). */
export function loginUrl(here: Place): string {
  if (isLoginPath(here.pathname) || here.pathname === HOME) return LOGIN_PATH;
  return `${LOGIN_PATH}?next=${encodeURIComponent(`${here.pathname}${here.search}`)}`;
}
