import type { CSSProperties } from "react";

import { ART } from "../assets/art/index.ts";
import styles from "./SkyBackground.module.css";
import { cx } from "./cx.ts";

/**
 * Fixed positions of the bubbles (the same picture on every load): left %, size px, rise s, delay s; --y is where a
 * bubble stays when motion is reduced.
 */
const BUBBLES: readonly (readonly [number, number, number, number])[] = [
  [6, 38, 26, 0],
  [18, 22, 19, -6],
  [29, 54, 31, -14],
  [41, 18, 17, -3],
  [52, 30, 23, -11],
  [63, 46, 29, -20],
  [72, 20, 18, -8],
  [81, 34, 25, -16],
  [90, 26, 21, -4],
];

function artVars(): CSSProperties {
  const vars: Record<string, string> = {};
  if (ART.skyLight !== null) vars["--art-sky-light"] = `url("${ART.skyLight}")`;
  if (ART.skyDark !== null) vars["--art-sky-dark"] = `url("${ART.skyDark}")`;
  return vars;
}

/**
 * The sky behind every page (D-110): a clear day, a glossy hill on the left, water across the whole width behind it,
 * slow bubbles; at night the same in dark tones. One fixed layer, transform/opacity only. Never under text: all text
 * stands on opaque panels.
 */
export function SkyBackground() {
  return (
    <div
      className={cx(styles.sky, (ART.skyLight !== null || ART.skyDark !== null) && styles.withArt)}
      style={artVars()}
      aria-hidden="true"
    >
      <div className={styles.art} />
      <div className={styles.hill} />
      {BUBBLES.map(([left, size, dur, delay], i) => (
        <span
          key={i}
          className={styles.bubble}
          style={
            {
              left: `${String(left)}%`,
              width: size,
              height: size,
              animationDuration: `${String(dur)}s`,
              animationDelay: `${String(delay)}s`,
              "--y": `${String(((i * 37) % 80) + 8)}%`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
