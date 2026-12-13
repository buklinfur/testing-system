import { COMMON } from "../strings.ts";
import styles from "./Skeleton.module.css";

/** Grey lines in place of text that is loading; a soft highlight runs over them (none with reduced motion). */
export function Skeleton({ lines = 3, label = COMMON.loading }: { lines?: number; label?: string }) {
  return (
    <div className={styles.skeleton} role="status">
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className={styles.line} aria-hidden="true" />
      ))}
    </div>
  );
}
