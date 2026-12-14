import { Navigate, Outlet, useLocation } from "react-router";

import { AppShell } from "../layout/AppShell.tsx";
import { LoadIndicator } from "../layout/LoadIndicator.tsx";
import { navFor } from "../layout/nav.ts";
import { ForbiddenView, ServerDownView } from "../pages/problems.tsx";
import { AUTH } from "../strings.ts";
import { Button } from "../ui/Button.tsx";
import { Spinner } from "../ui/Spinner.tsx";
import styles from "./Auth.module.css";
import { decideAccess, type Area } from "./guard.ts";
import { useLogout } from "./logout.ts";
import { useMe, type UserOut } from "./session.ts";

/** The name of the signed-in user and «Выйти» (the header on a wide screen; the profile on a phone). */
export function AccountBox({ user }: { user: UserOut }) {
  const logout = useLogout();
  return (
    <>
      <span className={styles.name} title={user.login}>
        {user.display_name}
      </span>
      <Button onClick={() => { logout.mutate(); }} disabled={logout.isPending}>
        {AUTH.logout}
      </Button>
    </>
  );
}

/** While «who am I» is asked: the sky and a spinner, no sections yet (they depend on the role). */
export function WaitingShell() {
  return (
    <AppShell nav={[]}>
      <div className={styles.center}>
        <Spinner size="l" />
      </div>
    </AppShell>
  );
}

/** A part of the site for one role: the shell with the sections of the role, or the way to where the user belongs. */
export function RoleGate({ area }: { area: Area }) {
  const me = useMe();
  const here = useLocation();
  if (me.isPending) return <WaitingShell />;
  if (me.isError) {
    return (
      <AppShell nav={[]}>
        <ServerDownView onRetry={() => void me.refetch()} />
      </AppShell>
    );
  }
  const access = decideAccess(me.data, area, here);
  if (access.kind === "login" || access.kind === "redirect") return <Navigate to={access.to} replace />;
  // decideAccess lets only an active session past the login
  if (me.data.state !== "active") return null;
  const { user } = me.data;
  return (
    <AppShell nav={navFor(user.role)} account={<AccountBox user={user} />} load={<LoadIndicator />}>
      {access.kind === "forbidden" ? (
        <ForbiddenView />
      ) : (
        <Outlet />
      )}
    </AppShell>
  );
}
