import { afterEach, describe, expect, it } from "vitest";

import { csrfToken, setCsrfToken } from "./csrf.ts";
import { ApiError } from "./errors.ts";
import { upload, uploadUrl, type Xhr } from "./upload.ts";

interface Reply {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
  fail?: boolean;
}

class FakeXhr implements Xhr {
  status = 0;
  responseText = "";
  upload: Xhr["upload"] = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  method = "";
  url = "";
  headers: Record<string, string> = {};
  sent: Blob | null = null;
  private replyHeaders: Record<string, string> = {};

  constructor(private readonly reply: Reply | null) {}

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  getResponseHeader(name: string) {
    return this.replyHeaders[name] ?? null;
  }
  send(body: Blob) {
    this.sent = body;
    if (this.reply === null) return; // hangs until aborted
    const reply = this.reply;
    queueMicrotask(() => {
      this.upload.onprogress?.({ loaded: body.size, total: body.size });
      if (reply.fail === true) {
        this.onerror?.();
        return;
      }
      this.status = reply.status;
      this.responseText = reply.body === undefined ? "" : JSON.stringify(reply.body);
      this.replyHeaders = reply.headers ?? {};
      this.onload?.();
    });
  }
  abort() {
    queueMicrotask(() => this.onabort?.());
  }
}

function fakes(...replies: (Reply | null)[]) {
  const made: FakeXhr[] = [];
  return {
    made,
    createXhr: () => {
      const xhr = new FakeXhr(replies[made.length] ?? null);
      made.push(xhr);
      return xhr;
    },
  };
}

const file = new Blob(["hello"], { type: "image/png" });

afterEach(() => {
  setCsrfToken(null);
});

describe("uploadUrl", () => {
  it("percent-encodes the name exactly (a plus stays a plus, a space is %20)", () => {
    expect(uploadUrl("/api/feed/1/draft/files", "фото 1+2.png")).toBe(
      "/api/feed/1/draft/files?name=%D1%84%D0%BE%D1%82%D0%BE%201%2B2.png",
    );
    expect(uploadUrl("/x", undefined, { language: "c++" })).toBe("/x?language=c%2B%2B");
    expect(uploadUrl("/x")).toBe("/x");
  });
});

describe("upload", () => {
  it("refuses a file over the limit before sending anything", async () => {
    const { made, createXhr } = fakes({ status: 201 });
    const error: unknown = await upload({ path: "/x", file, contentType: "image/png", maxBytes: 4, createXhr }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 413, code: "file_too_large", extra: { limit: 4, local: true } });
    expect(made).toHaveLength(0);
  });

  it("sends the raw body with its type, the name and the CSRF token, and reports progress", async () => {
    setCsrfToken("t");
    const { made, createXhr } = fakes({ status: 201, body: { file: { id: 3 } } });
    const progress: number[] = [];
    const body = await upload({
      path: "/api/feed/1/draft/files",
      file,
      name: "a.png",
      contentType: "application/octet-stream",
      maxBytes: 100,
      onProgress: (sent) => progress.push(sent),
      createXhr,
    });
    expect(body).toEqual({ file: { id: 3 } });
    expect(made[0]).toMatchObject({
      method: "POST",
      url: "/api/feed/1/draft/files?name=a.png",
      headers: { "Content-Type": "application/octet-stream", "X-CSRF-Token": "t" },
    });
    expect(made[0]?.sent).toBe(file);
    expect(progress).toEqual([5]);
  });

  it("turns a refusal into ApiError with the wait", async () => {
    const { createXhr } = fakes({ status: 429, body: { detail: "rate_limited", retry_after_s: 9 } });
    await expect(upload({ path: "/x", file, contentType: "a/b", maxBytes: 100, createXhr })).rejects.toMatchObject({
      code: "rate_limited",
      retryAfterS: 9,
    });
  });

  it("reports a broken connection as status 0", async () => {
    const { createXhr } = fakes({ status: 0, fail: true });
    await expect(upload({ path: "/x", file, contentType: "a/b", maxBytes: 100, createXhr })).rejects.toMatchObject({
      status: 0,
    });
  });

  it("aborts by the signal", async () => {
    const { createXhr } = fakes(null);
    const controller = new AbortController();
    const pending = upload({ path: "/x", file, contentType: "a/b", maxBytes: 100, signal: controller.signal, createXhr });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("repeats once with a fresh CSRF token after 403 csrf_token_required", async () => {
    setCsrfToken("stale");
    const { made, createXhr } = fakes({ status: 403, body: { detail: "csrf_token_required" } }, { status: 201, body: {} });
    const refresh = () => {
      setCsrfToken("current");
      return Promise.resolve(true);
    };
    await upload({ path: "/x", file, contentType: "a/b", maxBytes: 100, createXhr }, refresh);
    expect(made.map((x) => x.headers["X-CSRF-Token"])).toEqual(["stale", "current"]);
    expect(csrfToken()).toBe("current");
  });
});
