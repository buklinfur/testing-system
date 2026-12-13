import { afterEach, describe, expect, it } from "vitest";

import { captureQrToken, capturedQrToken, forgetQrToken, tokenFromHash } from "./qr-token.ts";

const TOKEN = "Abc_def-0123456789xyzXYZ0123456789abcdefghi"; // 43 characters, like secrets.token_urlsafe(32)

function fakeHistory() {
  const calls: string[] = [];
  return {
    calls,
    state: { idx: 0 } as unknown,
    replaceState(_data: unknown, _unused: string, url?: string | URL | null) {
      calls.push(String(url));
    },
  };
}

afterEach(() => {
  forgetQrToken();
});

describe("tokenFromHash", () => {
  it("takes a well-formed token", () => {
    expect(tokenFromHash(`#${TOKEN}`)).toBe(TOKEN);
    expect(tokenFromHash(TOKEN)).toBe(TOKEN);
  });

  it.each([[""], ["#"], ["#short"], ["#token with spaces in it, really"], [`#${TOKEN}&x=1`], [`#${"a".repeat(257)}`], ["#%41%42%43%44%45%46%47%48%49%4A%4B%4C"]])(
    "refuses %j",
    (hash) => {
      expect(tokenFromHash(hash)).toBeNull();
    },
  );
});

describe("captureQrToken", () => {
  it("remembers the token and removes the fragment at once, keeping the query", () => {
    const history = fakeHistory();
    captureQrToken({ pathname: "/login/qr", search: "?a=1", hash: `#${TOKEN}` }, history);
    expect(capturedQrToken()).toBe(TOKEN);
    expect(history.calls).toEqual(["/login/qr?a=1"]);
  });

  it("removes a broken fragment too, remembering nothing", () => {
    const history = fakeHistory();
    captureQrToken({ pathname: "/login/qr", search: "", hash: "#bad" }, history);
    expect(capturedQrToken()).toBeNull();
    expect(history.calls).toEqual(["/login/qr"]);
  });

  it("does nothing elsewhere or without a fragment", () => {
    const history = fakeHistory();
    captureQrToken({ pathname: "/contests", search: "", hash: `#${TOKEN}` }, history);
    captureQrToken({ pathname: "/login/qr", search: "", hash: "" }, history);
    expect(capturedQrToken()).toBeNull();
    expect(history.calls).toEqual([]);
  });

  it("keeps the first token when the page runs it again without a fragment, and forgets it on demand", () => {
    const history = fakeHistory();
    captureQrToken({ pathname: "/login/qr/", search: "", hash: `#${TOKEN}` }, history);
    captureQrToken({ pathname: "/login/qr", search: "", hash: "" }, history);
    expect(capturedQrToken()).toBe(TOKEN);
    forgetQrToken();
    expect(capturedQrToken()).toBeNull();
  });
});
