import { COMMON } from "../strings.ts";
import styles from "./Spinner.module.css";
import { cx } from "./cx.ts";

/** Waiting: a glossy ring with a running highlight (stands still with reduced motion). */
export function Spinner({ label = COMMON.loading, size = "m" }: { label?: string; size?: "s" | "m" | "l" }) {
  return (
    <span className={cx(styles.spinner, styles[size])} role="status">
      <span className={styles.ring} aria-hidden="true" />
      <span className="visually-hidden">{label}</span>
    </span>
  );
}
