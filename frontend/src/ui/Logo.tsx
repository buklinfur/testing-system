import { APP_TITLE } from "../app-info.ts";
import styles from "./Logo.module.css";

/** «Solvr» (D-110): glossy letters with a light reflection (22 %) under the baseline. */
export function Logo() {
  return (
    <span className={styles.logo}>
      <span className={styles.word}>{APP_TITLE}</span>
      <span className={styles.mirror} aria-hidden="true">
        <span className={styles.word}>{APP_TITLE}</span>
      </span>
    </span>
  );
}
