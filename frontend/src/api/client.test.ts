import { afterEach, describe, expect, it, vi } from "vitest";

import { createApi, createSend, data } from "./client.ts";
import { csrfToken, setCsrfToken } from "./csrf.ts";
import { ApiError, NETWORK_ERROR } from "./errors.ts";
import type { paths } from "./generated/student.ts";
import { onSignedOut } from "./session-events.ts";

const BASE = "http://judge.test";

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const session = (token: string) => ({ state: "active", csrf_token: token, expires_at: "2026-12-14T00:00:00Z", user: null });

afterEach(() => {
  setCsrfToken(null);
});

describe("send", () => {
  it("sends the CSRF token on unsafe methods only", async () => {
    setCsrfToken("t1");
    const seen: (string | null)[] = [];
    const send = createSend((request) => {
      seen.push(request.headers.get("X-CSRF-Token"));
      return Promise.resolve(json(200, {}));
    });
    await send(new Request(`${BASE}/api/feed`));
    await send(new Request(`${BASE}/api/feed/1/comments`, { method: "POST", body: "{}" }));
    await send(new Request(`${BASE}/api/auth/profile`, { method: "PUT", body: "{}" }));
    expect(seen).toEqual([null, "t1", "t1"]);
  });

  it("takes the CSRF token from every answer that has one", async () => {
    const send = createSend(() => Promise.resolve(json(200, session("fresh"))));
    await send(new Request(`${BASE}/api/auth/me`));
    expect(csrfToken()).toBe("fresh");
  });

  it("turns an error answer into ApiError with the wait", async () => {
    const send = createSend(() =>
      Promise.resolve(json(429, { detail: "rate_limited", retry_after_s: 12 }, { "Retry-After": "12" })),
    );
    const error: unknown = await send(new Request(`${BASE}/api/feed/1/comments`, { method: "POST", body: "{}" })).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("rate_limited");
    expect((error as ApiError).retryAfterS).toBe(12);
  });

  it("reports a failed network as status 0", async () => {
    const send = createSend(() => Promise.reject(new TypeError("Failed to fetch")));
    await expect(send(new Request(`${BASE}/api/load`))).rejects.toMatchObject({ status: 0, code: NETWORK_ERROR });
  });

  it("lets an abort through as it is", async () => {
    const send = createSend(() => Promise.reject(new DOMException("aborted", "AbortError")));
    await expect(send(new Request(`${BASE}/api/load`))).rejects.toMatchObject({ name: "AbortError" });
  });

  it("announces 401 outside /api/auth and forgets the token", async () => {
    setCsrfToken("old");
    const codes: string[] = [];
    const stop = onSignedOut((code) => codes.push(code));
    const send = createSend(() => Promise.resolve(json(401, { detail: "not_authenticated" })));
    await expect(send(new Request(`${BASE}/api/feed`))).rejects.toBeInstanceOf(ApiError);
    expect(codes).toEqual(["not_authenticated"]);
    expect(csrfToken()).toBeNull();
    stop();
  });

  it("does not announce 401 of /api/auth (a wrong password is not a lost session)", async () => {
    const listener = vi.fn();
    const stop = onSignedOut(listener);
    const send = createSend(() => Promise.resolve(json(401, { detail: "invalid_credentials" })));
    await expect(
      send(new Request(`${BASE}/api/auth/login`, { method: "POST", body: "{}" })),
    ).rejects.toMatchObject({ code: "invalid_credentials" });
    expect(listener).not.toHaveBeenCalled();
    stop();
  });

  it("after 403 csrf_token_required asks /api/auth/me once and repeats the request with the new token", async () => {
    setCsrfToken("stale");
    const calls: string[] = [];
    const send = createSend(async (request) => {
      const path = new URL(request.url).pathname;
      calls.push(`${request.method} ${path} ${request.headers.get("X-CSRF-Token") ?? "-"} ${await request.text()}`);
      if (path === "/api/auth/me") return json(200, session("current"));
      return request.headers.get("X-CSRF-Token") === "current"
        ? json(201, { id: 1 })
        : json(403, { detail: "csrf_token_required" });
    });
    const response = await send(new Request(`${BASE}/api/feed/1/comments`, { method: "POST", body: '{"text":"a"}' }));
    expect(response.status).toBe(201);
    expect(calls).toEqual([
      'POST /api/feed/1/comments stale {"text":"a"}',
      "GET /api/auth/me - ",
      'POST /api/feed/1/comments current {"text":"a"}',
    ]);
  });

  it("repeats only once", async () => {
    setCsrfToken("stale");
    let posts = 0;
    const send = createSend((request) => {
      if (new URL(request.url).pathname === "/api/auth/me") return Promise.resolve(json(200, session("still-wrong")));
      posts += 1;
      return Promise.resolve(json(403, { detail: "csrf_token_required" }));
    });
    await expect(send(new Request(`${BASE}/api/works`, { method: "POST", body: "{}" }))).rejects.toMatchObject({
      status: 403,
      code: "csrf_token_required",
    });
    expect(posts).toBe(2);
  });

  it("does not repeat other 403s", async () => {
    let calls = 0;
    const send = createSend(() => {
      calls += 1;
      return Promise.resolve(json(403, { detail: "origin_not_allowed" }));
    });
    await expect(send(new Request(`${BASE}/api/works`, { method: "POST", body: "{}" }))).rejects.toMatchObject({
      code: "origin_not_allowed",
    });
    expect(calls).toBe(1);
  });
});

describe("typed client", () => {
  it("gives the typed data of /api/auth/me", async () => {
    const api = createApi<paths>(BASE, () => Promise.resolve(json(200, session("x"))));
    const me = await data(api.GET("/api/auth/me"));
    expect(me.state).toBe("active");
    expect(me.csrf_token).toBe("x");
  });

  it("throws ApiError for an error answer", async () => {
    const api = createApi<paths>(BASE, () => Promise.resolve(json(422, { detail: "timezone_invalid" })));
    await expect(data(api.PUT("/api/auth/profile", { body: { timezone: "Mars/Base" } }))).rejects.toMatchObject({
      code: "timezone_invalid",
    });
  });
});
