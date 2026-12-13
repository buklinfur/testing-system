/** The sections of a student (one lazy chunk); the real pages come in the next sessions of module 5. */
import { usePageTitle } from "../layout/usePageTitle.ts";
import { NAV, SHELL } from "../strings.ts";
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

export function ContestsPage() {
  return <Stub title={NAV.contests} color="orange" />;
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
