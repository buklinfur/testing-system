import { describe, expect, it } from "vitest";

import { isLoginPath, loginUrl, safeNext } from "./next.ts";

const ORIGIN = "http://localhost:5173";

describe("safeNext", () => {
  it("keeps a path of this site with its query and fragment", () => {
    expect(safeNext("/contests", ORIGIN)).toBe("/contests");
    expect(safeNext("/contests/5?tab=problems#a", ORIGIN)).toBe("/contests/5?tab=problems#a");
    expect(safeNext("/материалы", ORIGIN)).toBe("/%D0%BC%D0%B0%D1%82%D0%B5%D1%80%D0%B8%D0%B0%D0%BB%D1%8B");
  });

  it.each([
    [null],
    [undefined],
    [""],
    ["contests"],
    ["//evil.example/x"],
    ["/\\evil.example"],
    ["/x\\y"],
    ["\\\\evil.example"],
    ["http://evil.example/"],
    ["https://localhost:5173/contests"],
    ["javascript:alert(1)"],
    ["/\t/evil.example"],
    ["/\n/evil.example"],
    [" /contests"],
  ])("refuses %j", (raw) => {
    expect(safeNext(raw, ORIGIN)).toBe("/");
  });

  it.each([["/login"], ["/login/"], ["/login/qr"], ["/LOGIN"], ["/Login/QR"], ["/%6Cogin"], ["/login?next=/login"], ["/./login"], ["/a/../login"]])(
    "never points to a login page: %j",
    (raw) => {
      expect(safeNext(raw, ORIGIN)).toBe("/");
    },
  );

  it("allows paths that only start like login", () => {
    expect(safeNext("/loginhelp", ORIGIN)).toBe("/loginhelp");
  });
});

describe("loginUrl", () => {
  const at = (pathname: string, search = "", hash = "") => ({ pathname, search, hash });

  it("carries the way back without the fragment", () => {
    expect(loginUrl(at("/contests/5", "?tab=x", "#frag"))).toBe("/login?next=%2Fcontests%2F5%3Ftab%3Dx");
    expect(safeNext(new URLSearchParams(loginUrl(at("/contests/5", "?tab=x")).split("?")[1]).get("next"), ORIGIN)).toBe(
      "/contests/5?tab=x",
    );
  });

  it("has no next for the home and for the login pages themselves", () => {
    expect(loginUrl(at("/"))).toBe("/login");
    expect(loginUrl(at("/login", "?next=%2Ffeed"))).toBe("/login");
    expect(loginUrl(at("/login/qr"))).toBe("/login");
    expect(loginUrl(at("/LOGIN/"))).toBe("/login");
  });
});

describe("isLoginPath", () => {
  it("knows the login pages in every spelling the router matches", () => {
    for (const p of ["/login", "/login/", "/login/qr", "/LOGIN/QR/", "/%6cogin"]) expect(isLoginPath(p)).toBe(true);
    for (const p of ["/", "/loginx", "/feed/login", "/%E0"]) expect(isLoginPath(p)).toBe(false);
  });
});
