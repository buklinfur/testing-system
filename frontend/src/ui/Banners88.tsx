import { BANNERS } from "../strings.ts";
import styles from "./Banners88.module.css";
import { cx } from "./cx.ts";

/** The row of own decorative 88×31 buttons of the footer (D-110: without «Python inside»), each with alt text. */
export function Banners88() {
  return (
    <ul className={styles.row}>
      {BANNERS.map((b) => (
        <li key={b.id} className={cx(styles.banner, styles[b.id])} role="img" aria-label={b.alt}>
          <span aria-hidden="true">{b.top}</span>
          <span aria-hidden="true">{b.bottom}</span>
        </li>
      ))}
    </ul>
  );
}
