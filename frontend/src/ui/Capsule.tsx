import type { ReactNode } from "react";

import styles from "./Capsule.module.css";
import { cx } from "./cx.ts";

export type GelKind =
  | "default"
  | "primary"
  | "danger"
  | "success"
  | "partial"
  | "wait"
  | "muted"
  | "sys"
  | "grade"
  | "gold"
  | "silver"
  | "bronze";

export interface CapsuleProps {
  gel: GelKind;
  children: ReactNode;
  /** A highlight running over it (waiting); stands still with reduced motion. */
  running?: boolean;
  /** A sparkle once, ≤ 1 s (a passed verdict); none with reduced motion. */
  sparkle?: boolean;
  /** The full text for a tooltip (e.g. verdict_text of the server); the label itself always carries the meaning. */
  title?: string;
  className?: string;
}

/** A gel pill with a highlight (D-110): verdicts, statuses, grades, places. */
export function Capsule({ gel, children, running = false, sparkle = false, title, className }: CapsuleProps) {
  return (
    <span
      data-gel={gel === "default" ? "" : gel}
      className={cx(styles.capsule, running && styles.running, className)}
      title={title}
    >
      {children}
      {sparkle ? <span className={styles.sparkle} aria-hidden="true" /> : null}
    </span>
  );
}

/** A code inside a capsule (WA, TL…): JetBrains Mono. */
export function Code({ children }: { children: ReactNode }) {
  return <span className={styles.code}>{children}</span>;
}
