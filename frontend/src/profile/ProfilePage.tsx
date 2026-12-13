/** /profile for both roles. Stage 6 brings the time zone, the password and the theme switch for phones. */
import { AccountBox } from "../auth/RoleGate.tsx";
import { useMe } from "../auth/session.ts";
import { usePageTitle } from "../layout/usePageTitle.ts";
import { NAV, SHELL } from "../strings.ts";
import { EmptyState } from "../ui/EmptyState.tsx";
import { ModuleBlock } from "../ui/ModuleBlock.tsx";

export function ProfilePage() {
  usePageTitle(NAV.profile);
  const me = useMe();
  const user = me.data?.state === "active" ? me.data.user : null;
  return (
    <ModuleBlock title={NAV.profile}>
      <EmptyState action={user === null ? undefined : <AccountBox user={user} />}>{SHELL.comingSoon}</EmptyState>
    </ModuleBlock>
  );
}
