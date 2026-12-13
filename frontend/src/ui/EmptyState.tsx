import type { ReactNode } from "react";

import { ART } from "../assets/art/index.ts";
import { COMMON } from "../strings.ts";
import styles from "./EmptyState.module.css";
import { UnderConstruction } from "./illustrations.tsx";

/** «Nothing here yet»: an own illustration (the owner's drawing when there is one) and normal text next to it. */
export function EmptyState({
  title = COMMON.emptyTitle,
  children,
  action,
}: {
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={styles.state}>
      {ART.empty === null ? (
        <UnderConstruction className={styles.art} />
      ) : (
        <img className={styles.art} src={ART.empty} alt="" />
      )}
      <div className={styles.text}>
        <h2 className={styles.title}>{title}</h2>
        {children === undefined ? null : <div>{children}</div>}
        {action === undefined ? null : <div className={styles.action}>{action}</div>}
      </div>
    </div>
  );
}
