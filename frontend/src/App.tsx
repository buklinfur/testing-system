import { useEffect } from "react";

import { pageTitle } from "./app-info.ts";
import { AppShell } from "./layout/AppShell.tsx";
import { SHELL } from "./strings.ts";
import { EmptyState } from "./ui/EmptyState.tsx";

/** Until the routes of the roles (stage 5): the shell with an empty page. */
export function App() {
  useEffect(() => {
    document.title = pageTitle();
  }, []);
  return (
    <AppShell>
      <EmptyState>{SHELL.comingSoon}</EmptyState>
    </AppShell>
  );
}
