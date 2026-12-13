/**
 * Who may open which part of the site. Students' sections are refused to admins by the API itself (403), so an
 * admin there is sent to /admin; a student in /admin sees «no access» (the admin API refuses them too).
 */
import { loginUrl } from "./next.ts";
import type { Place } from "./place.ts";
import type { Me } from "./session.ts";

export type Area = "student" | "admin" | "any";

export type Access =
  | { kind: "allow" }
  | { kind: "login"; to: string }
  | { kind: "redirect"; to: string }
  | { kind: "forbidden" };

export const ADMIN_HOME = "/admin";

export function decideAccess(me: Me, area: Area, here: Place): Access {
  if (me.state !== "active") return { kind: "login", to: loginUrl(here) };
  const role = me.user.role;
  if (area === "admin" && role !== "admin") return { kind: "forbidden" };
  if (area === "student" && role !== "student") return { kind: "redirect", to: ADMIN_HOME };
  return { kind: "allow" };
}
