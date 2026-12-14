import { LOAD } from "../strings.ts";
import { cx } from "./cx.ts";
import styles from "./LcdCounter.module.css";

/** Leading zeros up to `width` digits; larger numbers are shown whole; unknown (null) — dashes. */
export function pad(n: number | null, width: number): string {
  if (n === null) return "-".repeat(width);
  const v = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  return String(v).padStart(width, "0");
}

/**
 * The load of the judge as a green LCD «visitor counter» (D-110): «в очереди: 003 · проверяется: 05», with the faint
 * 8s of unlit segments behind; null (not known yet) — dashes; stale — the same numbers without the glow. Only what to
 * show: the data — layout/LoadIndicator.
 */
export function LcdCounter({
  queue,
  judging,
  stale = false,
}: {
  queue: number | null;
  judging: number | null;
  /** The numbers are old (polls failed): no glow, and said in the label. */
  stale?: boolean;
}) {
  const q = pad(queue, 3);
  const j = pad(judging, 2);
  const text = `${LOAD.queue}: ${q} · ${LOAD.judging}: ${j}`;
  const ghost = `${LOAD.queue}: ${"8".repeat(q.length)} · ${LOAD.judging}: ${"8".repeat(j.length)}`;
  const known = queue === null || judging === null ? LOAD.unknown : LOAD.aria(queue, judging);
  const label = stale ? `${known} (${LOAD.stale})` : known;
  return (
    <div className={cx(styles.lcd, stale && styles.stale)} role="img" aria-label={label}>
      <span className={styles.ghost} aria-hidden="true">
        {ghost}
      </span>
      <span className={styles.text} aria-hidden="true">
        {text}
      </span>
    </div>
  );
}
