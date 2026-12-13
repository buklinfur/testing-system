import { LOAD } from "../strings.ts";
import styles from "./LcdCounter.module.css";

/** Leading zeros up to `width` digits; larger numbers are shown whole. */
export function pad(n: number, width: number): string {
  const v = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  return String(v).padStart(width, "0");
}

/**
 * The load of the judge as a green LCD «visitor counter» (D-110): «в очереди: 003 · проверяется: 05», with the faint
 * 8s of unlit segments behind. Data comes from /api/load in 5.2; here only what to show.
 */
export function LcdCounter({ queue, judging }: { queue: number; judging: number }) {
  const q = pad(queue, 3);
  const j = pad(judging, 2);
  const text = `${LOAD.queue}: ${q} · ${LOAD.judging}: ${j}`;
  const ghost = `${LOAD.queue}: ${"8".repeat(q.length)} · ${LOAD.judging}: ${"8".repeat(j.length)}`;
  return (
    <div className={styles.lcd} role="img" aria-label={LOAD.aria(queue, judging)}>
      <span className={styles.ghost} aria-hidden="true">
        {ghost}
      </span>
      <span className={styles.text} aria-hidden="true">
        {text}
      </span>
    </div>
  );
}
