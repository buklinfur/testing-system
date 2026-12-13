import { GUESTBOOK } from "../strings.ts";
import styles from "./Guestbook.module.css";
import { ModuleBlock } from "./ModuleBlock.tsx";
import { IconMaterials } from "./icons.tsx";

export interface GuestbookEntry {
  id: string | number;
  author: string;
  /** Already formatted in the user's time zone (src/time, stage 6). */
  at: string;
  /** Untrusted text: shown only as text. */
  text: string;
}

/** Comments of the teacher as a «guest book»: entries with a date and a signature (data comes in 5.3). */
export function Guestbook({ entries, title = GUESTBOOK.title }: { entries: readonly GuestbookEntry[]; title?: string }) {
  return (
    <ModuleBlock title={title} color="green" icon={<IconMaterials tone="white" />}>
      {entries.length === 0 ? (
        <p className={styles.empty}>{GUESTBOOK.empty}</p>
      ) : (
        <ol className={styles.list}>
          {entries.map((e) => (
            <li key={e.id} className={styles.entry}>
              <p className={styles.meta}>
                <b>{e.author}</b> <span className={styles.date}>{e.at}</span>
              </p>
              <p className={styles.text}>{e.text}</p>
            </li>
          ))}
        </ol>
      )}
    </ModuleBlock>
  );
}
