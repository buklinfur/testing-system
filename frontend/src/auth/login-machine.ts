/**
 * The login page as a pure state machine: password → (admins) TOTP code → done, with the errors in words and the
 * lockout of a 429 counted down from Retry-After. The page sends the requests; this decides what is shown.
 */
import { ApiError } from "../api/errors.ts";

export type LoginStep = "password" | "totp" | "done";

export type LoginProblem = "invalid_password" | "invalid_code" | "mfa_expired" | "network" | "server" | "refused";

export interface LoginState {
  step: LoginStep;
  busy: boolean;
  problem: LoginProblem | null;
  /** Epoch ms until which the server refuses (429); null when not locked. */
  lockedUntil: number | null;
  /** Whole seconds left of the lockout, for the countdown. */
  lockedS: number;
}

export type LoginEvent =
  | { type: "submit" }
  | { type: "session"; state: "active" | "mfa_pending" }
  | { type: "failed"; error: unknown; now: number }
  | { type: "tick"; now: number }
  | { type: "back" };

/** The wait of a 429 that names none. */
export const DEFAULT_LOCK_S = 60;

export function initialLogin(step: "password" | "totp" = "password"): LoginState {
  return { step, busy: false, problem: null, lockedUntil: null, lockedS: 0 };
}

function failed(state: LoginState, error: unknown, now: number): LoginState {
  const base = { ...state, busy: false };
  if (!(error instanceof ApiError)) return { ...base, problem: "server" };
  if (error.status === 429) {
    const seconds = error.retryAfterS ?? DEFAULT_LOCK_S;
    return { ...base, problem: null, lockedUntil: now + seconds * 1000, lockedS: seconds };
  }
  if (state.step === "totp") {
    if (error.status === 401 && error.code === "invalid_credentials") return { ...base, problem: "invalid_code" };
    // the half-done session is gone (expired, revoked): start again from the password
    if (error.status === 401) return { ...initialLogin("password"), problem: "mfa_expired" };
    // already_authenticated: another tab finished the login
    if (error.status === 409) return { ...initialLogin("password"), step: "done" };
  } else if (error.status === 401) {
    return { ...base, problem: "invalid_password" };
  }
  return { ...base, problem: failureKind(error) };
}

/** No answer (status 0), an answer of a broken server (5xx), or a refusal the page did not expect (other 4xx:
 * for example origin_not_allowed when the site is opened at an address other than JUDGE_PUBLIC_ORIGIN). */
export function failureKind(error: ApiError): "network" | "server" | "refused" {
  if (error.status === 0) return "network";
  return error.status >= 500 ? "server" : "refused";
}

export function loginReducer(state: LoginState, event: LoginEvent): LoginState {
  switch (event.type) {
    case "submit":
      if (state.busy || state.lockedUntil !== null || state.step === "done") return state;
      return { ...state, busy: true, problem: null };
    case "session":
      return { ...initialLogin(), step: event.state === "active" ? "done" : "totp" };
    case "failed":
      return failed(state, event.error, event.now);
    case "tick": {
      if (state.lockedUntil === null) return state;
      const left = Math.ceil((state.lockedUntil - event.now) / 1000);
      return left <= 0 ? { ...state, lockedUntil: null, lockedS: 0 } : { ...state, lockedS: left };
    }
    case "back":
      return initialLogin("password");
  }
}

/** 0:42, 12:05 */
export function formatWait(seconds: number): string {
  const s = Math.max(0, seconds);
  return `${String(Math.floor(s / 60))}:${String(s % 60).padStart(2, "0")}`;
}
