import { THEME } from "../strings.ts";
import { THEME_CHOICES, type ThemeChoice } from "../theme/theme.ts";
import { useTheme } from "../theme/useTheme.ts";
import styles from "./ThemeSwitch.module.css";
import { IconAuto, IconMoon, IconSun } from "./icons.tsx";

const ICONS: Record<ThemeChoice, typeof IconSun> = { light: IconSun, dark: IconMoon, auto: IconAuto };

/** The theme: a gel switch with three positions — light, dark, as in the system (D-110, D-111). */
export function ThemeSwitch() {
  const [choice, setChoice] = useTheme();
  return (
    <div className={styles.switch} role="radiogroup" aria-label={THEME.label}>
      {THEME_CHOICES.map((c) => {
        const Icon = ICONS[c];
        return (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={choice === c}
          aria-label={THEME[c]}
          title={THEME[c]}
          className={styles.option}
          onClick={() => {
            setChoice(c);
          }}
        >
          <Icon />
        </button>
        );
      })}
    </div>
  );
}
