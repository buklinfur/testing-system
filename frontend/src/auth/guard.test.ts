import { describe, expect, it } from "vitest";

import { decideAccess } from "./guard.ts";
import type { Me, UserOut } from "./session.ts";

const user = (role: UserOut["role"]): Me => ({
  state: "active",
  user: { id: 1, login: "x", display_name: "X", role, timezone: null },
});
const at = (pathname: string, search = "") => ({ pathname, search, hash: "" });

describe("decideAccess", () => {
  it("guests and half-done admin logins go to the login with the way back", () => {
    for (const me of [{ state: "guest" }, { state: "mfa_pending" }] as const) {
      expect(decideAccess(me, "student", at("/feed", "?x=1"))).toEqual({ kind: "login", to: "/login?next=%2Ffeed%3Fx%3D1" });
      expect(decideAccess(me, "admin", at("/admin"))).toEqual({ kind: "login", to: "/login?next=%2Fadmin" });
    }
  });

  it("a student in the admin part sees «no access»", () => {
    expect(decideAccess(user("student"), "admin", at("/admin/users"))).toEqual({ kind: "forbidden" });
  });

  it("an admin in a student's section is sent to /admin", () => {
    expect(decideAccess(user("admin"), "student", at("/contests"))).toEqual({ kind: "redirect", to: "/admin" });
  });

  it("everyone in their own part and in the common one", () => {
    expect(decideAccess(user("student"), "student", at("/feed")).kind).toBe("allow");
    expect(decideAccess(user("admin"), "admin", at("/admin")).kind).toBe("allow");
    expect(decideAccess(user("student"), "any", at("/profile")).kind).toBe("allow");
    expect(decideAccess(user("admin"), "any", at("/profile")).kind).toBe("allow");
  });
});
