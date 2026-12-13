import type { ReactNode } from "react";

import styles from "./ModuleBlock.module.css";
import { cx } from "./cx.ts";

export type ModuleColor = "blue" | "green" | "orange";

export interface ModuleBlockProps {
  title: ReactNode;
  color?: ModuleColor;
  icon?: ReactNode;
  /** The heading level of the title (2 by default). */
  level?: 2 | 3;
  children: ReactNode;
  className?: string;
}

/** A block of a page (D-110): an opaque panel with a gel tab on its coloured top edge. */
export function ModuleBlock({ title, color = "blue", icon, level = 2, children, className }: ModuleBlockProps) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section className={cx(styles.block, styles[color], className)}>
      <Heading className={styles.tab}>
        {icon}
        {title}
      </Heading>
      <div className={styles.body}>{children}</div>
    </section>
  );
}
