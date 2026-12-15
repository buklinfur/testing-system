/** The sections of a student (one lazy chunk); the real pages come in the next sessions of module 5. */
import { Link } from "react-router";

import { usePageTitle } from "../layout/usePageTitle.ts";
import { CONTESTS, NAV, SHELL } from "../strings.ts";
import { EmptyState } from "../ui/EmptyState.tsx";
import { ModuleBlock } from "../ui/ModuleBlock.tsx";

function Stub({ title, color }: { title: string; color: "blue" | "green" | "orange" }) {
  usePageTitle(title);
  return (
    <ModuleBlock title={title} color={color}>
      <EmptyState>{SHELL.comingSoon}</EmptyState>
    </ModuleBlock>
  );
}

/** /contests/:slug until the page of a contest comes (stage 5 of 5.2). */
export function ContestStubPage() {
  return (
    <ModuleBlock title={NAV.contests} color="orange">
      <EmptyState>{CONTESTS.pageSoon}</EmptyState>
      <p>
        <Link to="/contests">{CONTESTS.back}</Link>
      </p>
    </ModuleBlock>
  );
}
export function FeedPage() {
  return <Stub title={NAV.feed} color="blue" />;
}
export function WorksPage() {
  return <Stub title={NAV.works} color="green" />;
}
export function MaterialsPage() {
  return <Stub title={NAV.materials} color="blue" />;
}
