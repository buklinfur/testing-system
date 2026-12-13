import type { ReactNode } from "react";

import { AppShell } from "../layout/AppShell.tsx";
import { ModuleBlock } from "../ui/ModuleBlock.tsx";
import { cx } from "../ui/cx.ts";
import styles from "./Auth.module.css";

/** The frame of the login pages: the shell without sections, one module block in the middle. */
export function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <AppShell nav={[]}>
      <ModuleBlock title={title} className={cx(styles.card)}>
        {children}
      </ModuleBlock>
    </AppShell>
  );
}
