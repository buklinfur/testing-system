import { NAV } from "../strings.ts";
import { IconContests, IconFeed, IconMaterials, IconProfile, IconWorks } from "../ui/icons.tsx";

export interface NavItem {
  to: string;
  label: string;
  Icon: typeof IconFeed;
}

/** The sections of a student (STYLE_BRIEF.md §2). The paths become routes in stage 5. */
export const STUDENT_NAV: readonly NavItem[] = [
  { to: "/contests", label: NAV.contests, Icon: IconContests },
  { to: "/feed", label: NAV.feed, Icon: IconFeed },
  { to: "/works", label: NAV.works, Icon: IconWorks },
  { to: "/materials", label: NAV.materials, Icon: IconMaterials },
  { to: "/profile", label: NAV.profile, Icon: IconProfile },
];
