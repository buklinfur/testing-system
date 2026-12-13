/**
 * The password rules of the backend (auth/passwords.py check_policy) in Russian. The server's message (422
 * password_policy) is English; it is matched here, and password-policy.test.ts keeps the table equal to the backend.
 */
import { PASSWORD_POLICY } from "../strings.ts";

export const MIN_LENGTH = { student: 8, admin: 12 } as const;

const RULES: readonly [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^the password must be at least (\d+) characters long$/, (m) => PASSWORD_POLICY.tooShort(m[1] ?? "")],
  [/^the password must be at most (\d+) characters long$/, (m) => PASSWORD_POLICY.tooLong(m[1] ?? "")],
  [/^the password must not be blank$/, () => PASSWORD_POLICY.blank],
  [/^the password must differ from the login$/, () => PASSWORD_POLICY.sameAsLogin],
  [/^this password is too common$/, () => PASSWORD_POLICY.common],
];

export function policyMessage(server: string): string {
  for (const [re, text] of RULES) {
    const m = server.match(re);
    if (m !== null) return text(m);
  }
  return PASSWORD_POLICY.other;
}

/** What can be said before asking the server: length, the login, blank. The common-passwords list stays there. */
export function precheck(password: string, login: string, role: keyof typeof MIN_LENGTH): string | null {
  if (password.length < MIN_LENGTH[role]) return PASSWORD_POLICY.tooShort(String(MIN_LENGTH[role]));
  if (password.trim() === "") return PASSWORD_POLICY.blank;
  if (password.trim().toLowerCase() === login.toLowerCase()) return PASSWORD_POLICY.sameAsLogin;
  return null;
}
