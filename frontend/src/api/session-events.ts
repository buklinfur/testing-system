/**
 * «The session is gone»: an answer 401 to a call outside /api/auth (expired, revoked, user disabled, admin without
 * TOTP). The shell listens and sends the user to the login page; the API code itself never navigates.
 */
const target = new EventTarget();
const EVENT = "signed-out";

export function onSignedOut(listener: (code: string) => void): () => void {
  const handler = (event: Event) => {
    listener(event instanceof CustomEvent && typeof event.detail === "string" ? event.detail : "not_authenticated");
  };
  target.addEventListener(EVENT, handler);
  return () => {
    target.removeEventListener(EVENT, handler);
  };
}

export function signalSignedOut(code: string): void {
  target.dispatchEvent(new CustomEvent(EVENT, { detail: code }));
}
