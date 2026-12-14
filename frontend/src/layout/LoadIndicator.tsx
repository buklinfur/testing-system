import { LOAD } from "../strings.ts";
import { LcdCounter } from "../ui/LcdCounter.tsx";
import { cx } from "../ui/cx.ts";
import styles from "./LoadIndicator.module.css";
import { loadNote, showOnPhone, useLoad, type LoadOut } from "./load.ts";

export interface LoadViewProps {
  load: LoadOut | undefined;
  /** Several polls in a row failed: the numbers stay, marked «данные устарели». */
  stale?: boolean;
  /** Hide below 768 px unless showOnPhone (the shell); the kit shows every sample everywhere. */
  phoneRule?: boolean;
}

/** The display and the lines under it, from given data (the kit shows it with samples). */
export function LoadView({ load, stale = false, phoneRule = false }: LoadViewProps) {
  const note = loadNote(load);
  return (
    <div className={cx(styles.load, phoneRule && !showOnPhone(load) && styles.wideOnly)}>
      <LcdCounter queue={load?.queue_length ?? null} judging={load?.workers_busy ?? null} stale={stale} />
      {stale ? <p className={styles.stale}>{LOAD.stale}</p> : null}
      {note === null ? null : <p className={styles.note}>{note}</p>}
    </div>
  );
}

/** The load of the judge in the shell of a signed-in user: GET /api/load every LOAD_MS while the tab is visible. */
export function LoadIndicator() {
  const { load, stale } = useLoad();
  return <LoadView load={load} stale={stale} phoneRule />;
}
