import styles from "./Marquee.module.css";

/**
 * The one pinned announcement as a CSS marquee (not <marquee>): slow, pauses on hover, focus and touch; with reduced
 * motion — ordinary wrapped text. The full text is also given to screen readers as is.
 */
export function Marquee({ text, label }: { text: string; label: string }) {
  return (
    <div className={styles.marquee} role="region" aria-label={label} tabIndex={0}>
      <span className={styles.track}>{text}</span>
    </div>
  );
}
