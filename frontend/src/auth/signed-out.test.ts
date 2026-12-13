import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";

import { createSend } from "../api/client.ts";
import { csrfToken, setCsrfToken } from "../api/csrf.ts";
import { signalSignedOut } from "../api/session-events.ts";
import { ME_KEY, meFromError } from "./session.ts";
import { signedOutTarget, watchSignedOut } from "./signed-out.ts";
import { ApiError } from "../api/errors.ts";

const at = (pathname: string, search = "") => ({ pathname, search, hash: "" });

function fakeRouter(pathname: string, search = "") {
  const router = {
    state: { location: at(pathname, search) },
    visits: [] as string[],
    navigate(to: string) {
      router.visits.push(to);
      const url = new URL(to, "http://x");
      router.state.location = at(url.pathname, url.search);
      return Promise.resolve();
    },
  };
  return router;
}

const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  setCsrfToken(null);
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("signed out", () => {
  it("goes to the login with the way back and forgets everything", async () => {
    const router = fakeRouter("/contests/3", "?tab=a");
    const qc = new QueryClient();
    qc.setQueryData(["contests"], [1, 2]);
    setCsrfToken("t");
    stops.push(watchSignedOut(router, qc));
    signalSignedOut("not_authenticated");
    await flush();
    expect(router.visits).toEqual(["/login?next=%2Fcontests%2F3%3Ftab%3Da"]);
    expect(csrfToken()).toBeNull();
    expect(qc.getQueryData(["contests"])).toBeUndefined();
    expect(qc.getQueryData(ME_KEY)).toEqual({ state: "guest" });
  });

  it("never navigates from a login page: no /login?next=/login…", async () => {
    for (const path of ["/login", "/login/qr", "/LOGIN/qr/"]) {
      const router = fakeRouter(path, "?next=%2Ffeed");
      const qc = new QueryClient();
      const stop = watchSignedOut(router, qc);
      signalSignedOut("not_authenticated");
      signalSignedOut("not_authenticated");
      await flush();
      stop();
      expect(router.visits).toEqual([]);
      expect(qc.getQueryData(ME_KEY)).toEqual({ state: "guest" });
    }
  });

  it("a second 401 after the move does not move again", async () => {
    const router = fakeRouter("/feed");
    stops.push(watchSignedOut(router, new QueryClient()));
    signalSignedOut("not_authenticated");
    await flush();
    signalSignedOut("not_authenticated");
    await flush();
    expect(router.visits).toEqual(["/login?next=%2Ffeed"]);
  });

  it("signedOutTarget", () => {
    expect(signedOutTarget(at("/login"))).toBeNull();
    expect(signedOutTarget(at("/"))).toBe("/login");
    expect(signedOutTarget(at("/admin"))).toBe("/login?next=%2Fadmin");
  });

  it("the login pages' own 401s (/api/auth/*) are never announced", async () => {
    const router = fakeRouter("/login");
    stops.push(watchSignedOut(router, new QueryClient()));
    let announced = 0;
    const qc = new QueryClient();
    stops.push(watchSignedOut({ ...router, navigate: () => { announced += 1; return Promise.resolve(); }, state: { location: at("/feed") } }, qc));
    const send = createSend(() =>
      Promise.resolve(new Response(JSON.stringify({ detail: "not_authenticated" }), { status: 401, headers: { "Content-Type": "application/json" } })),
    );
    for (const path of ["/api/auth/me", "/api/auth/login", "/api/auth/qr", "/api/auth/totp"]) {
      await expect(send(new Request(`http://x${path}`))).rejects.toBeInstanceOf(ApiError);
    }
    await flush();
    expect(announced).toBe(0);
  });
});

describe("meFromError", () => {
  it("maps the 401s of /me and passes other errors on", () => {
    expect(meFromError(new ApiError({ status: 401, code: "mfa_required" }))).toEqual({ state: "mfa_pending" });
    expect(meFromError(new ApiError({ status: 401, code: "not_authenticated" }))).toEqual({ state: "guest" });
    expect(() => meFromError(new ApiError({ status: 503, code: "http_503" }))).toThrow(ApiError);
  });
});
