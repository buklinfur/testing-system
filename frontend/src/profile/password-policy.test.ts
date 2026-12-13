import { describe, expect, it } from "vitest";

import source from "../../../backend/app/auth/passwords.py?raw";
import { PASSWORD_POLICY } from "../strings.ts";
import { MIN_LENGTH, policyMessage, precheck } from "./password-policy.ts";

/** Every message of PasswordPolicyError in passwords.py, with its {placeholders} filled by a number. */
function backendMessages(): string[] {
  const found = [...source.matchAll(/PasswordPolicyError\(f?"([^"]+)"\)/g)].map((m) => (m[1] ?? "").replace(/\{[^}]+\}/g, "12"));
  if (found.length === 0) throw new Error("the format of check_policy in backend/app/auth/passwords.py has changed");
  return found;
}

describe("password policy", () => {
  it("every rule of the backend has a Russian text", () => {
    for (const message of backendMessages()) expect(policyMessage(message), message).not.toBe(PASSWORD_POLICY.other);
  });

  it("the minimal lengths are the backend's", () => {
    const m = /MIN_LENGTH = \{Role\.student: (\d+), Role\.admin: (\d+)\}/.exec(source);
    expect(m, "MIN_LENGTH of passwords.py has changed its format").not.toBeNull();
    expect([Number(m?.[1]), Number(m?.[2])]).toEqual([MIN_LENGTH.student, MIN_LENGTH.admin]);
  });

  it("translates with the number and falls back for the unknown", () => {
    expect(policyMessage("the password must be at least 12 characters long")).toBe(PASSWORD_POLICY.tooShort("12"));
    expect(policyMessage("something new")).toBe(PASSWORD_POLICY.other);
  });

  it("precheck", () => {
    expect(precheck("short", "ivanov.p", "student")).toBe(PASSWORD_POLICY.tooShort("8"));
    expect(precheck("elevenchars", "admin", "admin")).toBe(PASSWORD_POLICY.tooShort("12"));
    expect(precheck("        ", "x", "student")).toBe(PASSWORD_POLICY.blank);
    expect(precheck("Ivanov.P ", "ivanov.p", "student")).toBe(PASSWORD_POLICY.sameAsLogin);
    expect(precheck("ivanov.petr", "Ivanov.Petr", "student")).toBe(PASSWORD_POLICY.sameAsLogin);
    expect(precheck("лиса-кот-472", "ivanov.p", "student")).toBeNull();
  });
});
