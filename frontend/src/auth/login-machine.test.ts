import { describe, expect, it } from "vitest";

import { ApiError, NETWORK_ERROR } from "../api/errors.ts";
import { DEFAULT_LOCK_S, formatWait, initialLogin, loginReducer, type LoginEvent, type LoginState } from "./login-machine.ts";

const NOW = 1_000_000;
const err = (status: number, code: string, retryAfterS: number | null = null) =>
  new ApiError({ status, code, retryAfterS });

function run(state: LoginState, ...events: LoginEvent[]): LoginState {
  return events.reduce(loginReducer, state);
}

describe("login machine", () => {
  it("student: password → done", () => {
    const s = run(initialLogin(), { type: "submit" });
    expect(s.busy).toBe(true);
    expect(run(s, { type: "session", state: "active" })).toMatchObject({ step: "done", busy: false, problem: null });
  });

  it("admin: password → totp → done", () => {
    const s = run(initialLogin(), { type: "submit" }, { type: "session", state: "mfa_pending" });
    expect(s).toMatchObject({ step: "totp", busy: false });
    expect(run(s, { type: "submit" }, { type: "session", state: "active" }).step).toBe("done");
  });

  it("a reload in the middle starts at the code", () => {
    expect(initialLogin("totp").step).toBe("totp");
  });

  it("wrong password and wrong code stay on their step", () => {
    expect(run(initialLogin(), { type: "submit" }, { type: "failed", error: err(401, "invalid_credentials"), now: NOW }))
      .toMatchObject({ step: "password", problem: "invalid_password", busy: false });
    expect(run(initialLogin("totp"), { type: "submit" }, { type: "failed", error: err(401, "invalid_credentials"), now: NOW }))
      .toMatchObject({ step: "totp", problem: "invalid_code" });
  });

  it("a lost half-done session sends the code step back to the password", () => {
    expect(run(initialLogin("totp"), { type: "submit" }, { type: "failed", error: err(401, "not_authenticated"), now: NOW }))
      .toMatchObject({ step: "password", problem: "mfa_expired" });
  });

  it("409 on the code: another tab finished, done", () => {
    expect(run(initialLogin("totp"), { type: "submit" }, { type: "failed", error: err(409, "already_authenticated"), now: NOW }).step)
      .toBe("done");
  });

  it("429 counts down from Retry-After and refuses to submit meanwhile", () => {
    let s = run(initialLogin(), { type: "submit" }, { type: "failed", error: err(429, "locked", 42), now: NOW });
    expect(s).toMatchObject({ lockedS: 42, lockedUntil: NOW + 42_000, busy: false, problem: null });
    expect(run(s, { type: "submit" })).toBe(s);
    s = run(s, { type: "tick", now: NOW + 1_500 });
    expect(s.lockedS).toBe(41);
    s = run(s, { type: "tick", now: NOW + 42_000 });
    expect(s).toMatchObject({ lockedUntil: null, lockedS: 0 });
    expect(run(s, { type: "submit" }).busy).toBe(true);
  });

  it("429 without a wait uses the default; ticks without a lock change nothing", () => {
    const s = run(initialLogin(), { type: "failed", error: err(429, "locked"), now: NOW });
    expect(s.lockedS).toBe(DEFAULT_LOCK_S);
    const free = initialLogin();
    expect(run(free, { type: "tick", now: NOW })).toBe(free);
  });

  it("network and server failures", () => {
    expect(run(initialLogin(), { type: "failed", error: err(0, NETWORK_ERROR), now: NOW }).problem).toBe("network");
    expect(run(initialLogin(), { type: "failed", error: err(502, "http_502"), now: NOW }).problem).toBe("server");
    expect(run(initialLogin(), { type: "failed", error: err(403, "origin_not_allowed"), now: NOW }).problem).toBe("refused");
    expect(run(initialLogin("totp"), { type: "failed", error: err(403, "csrf_token_required"), now: NOW }).problem).toBe("refused");
    expect(run(initialLogin(), { type: "failed", error: new TypeError("x"), now: NOW }).problem).toBe("server");
  });

  it("a second submit while busy is ignored; back returns to the password", () => {
    const busy = run(initialLogin(), { type: "submit" });
    expect(run(busy, { type: "submit" })).toBe(busy);
    expect(run(initialLogin("totp"), { type: "back" })).toEqual(initialLogin());
  });

  it("formats the wait", () => {
    expect(formatWait(42)).toBe("0:42");
    expect(formatWait(725)).toBe("12:05");
  });
});
