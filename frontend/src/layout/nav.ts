import { NAV } from "../strings.ts";
import { IconContests, IconFeed, IconMaterials, IconProfile, IconWorks } from "../ui/icons.tsx";

export interface NavItem {
  to: string;
  label: string;
  Icon: typeof IconFeed;
}

/** The sections of a student (STYLE_BRIEF.md §2). */
export const STUDENT_NAV: readonly NavItem[] = [
  { to: "/contests", label: NAV.contests, Icon: IconContests },
  { to: "/feed", label: NAV.feed, Icon: IconFeed },
  { to: "/works", label: NAV.works, Icon: IconWorks },
  { to: "/materials", label: NAV.materials, Icon: IconMaterials },
  { to: "/profile", label: NAV.profile, Icon: IconProfile },
];

/** The sections of an admin: the overview for now; the admin pages come in later sessions of module 5. */
export const ADMIN_NAV: readonly NavItem[] = [
  { to: "/admin", label: NAV.adminHome, Icon: IconFeed },
  { to: "/profile", label: NAV.profile, Icon: IconProfile },
];

export function navFor(role: "admin" | "student"): readonly NavItem[] {
  return role === "admin" ? ADMIN_NAV : STUDENT_NAV;
}
