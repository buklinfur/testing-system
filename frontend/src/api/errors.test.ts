import { describe, expect, it } from "vitest";

import { ApiError, errorFromBody, isRetryable, networkError } from "./errors.ts";

describe("errorFromBody", () => {
  it("takes code, message, problems and the other fields", () => {
    const error = errorFromBody(422, { detail: "invalid_request", problems: ["name: empty", 3], limit: 5 }, null);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
    expect(error.code).toBe("invalid_request");
    expect(error.problems).toEqual(["name: empty"]);
    expect(error.extra).toEqual({ limit: 5 });
    expect(error.retryAfterS).toBeNull();
  });

  it("prefers retry_after_s of the body, then Retry-After", () => {
    expect(errorFromBody(429, { detail: "rate_limited", retry_after_s: 7 }, "30").retryAfterS).toBe(7);
    expect(errorFromBody(429, { detail: "locked" }, "30").retryAfterS).toBe(30);
    expect(errorFromBody(429, { detail: "locked" }, "soon").retryAfterS).toBeNull();
    expect(errorFromBody(429, { detail: "locked" }, "0").retryAfterS).toBe(1);
  });

  it("has a code even for a body that is not ours", () => {
    expect(errorFromBody(502, null, null).code).toBe("http_502");
    expect(errorFromBody(500, { detail: "<html>" }, null).code).toBe("http_500");
    expect(errorFromBody(404, { detail: "not_found", message: "нет" }, null).message).toBe("нет");
  });
});

describe("isRetryable", () => {
  it("retries the network and 5xx only", () => {
    expect(isRetryable(networkError(new TypeError("failed")))).toBe(true);
    expect(isRetryable(errorFromBody(503, null, null))).toBe(true);
    expect(isRetryable(errorFromBody(404, { detail: "not_found" }, null))).toBe(false);
    expect(isRetryable(errorFromBody(429, { detail: "rate_limited" }, null))).toBe(false);
    expect(isRetryable(new Error("other"))).toBe(false);
  });
});
