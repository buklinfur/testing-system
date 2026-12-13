/** The admin part (its own lazy chunk); its pages come in later sessions of module 5. */
import { usePageTitle } from "../layout/usePageTitle.ts";
import { ACCESS, NAV } from "../strings.ts";
import { EmptyState } from "../ui/EmptyState.tsx";
import { ModuleBlock } from "../ui/ModuleBlock.tsx";

export function AdminHomePage() {
  usePageTitle(NAV.adminHome);
  return (
    <ModuleBlock title={NAV.adminHome}>
      <EmptyState>{ACCESS.adminSoon}</EmptyState>
    </ModuleBlock>
  );
}
