import type { ReactNode } from "react";

import { ART } from "../assets/art/index.ts";
import { COMMON } from "../strings.ts";
import { Button } from "./Button.tsx";
import styles from "./ErrorState.module.css";
import { ErrorBubble } from "./illustrations.tsx";

/** Something failed: a red gel sign, what happened in words, and «try again» when it makes sense. */
export function ErrorState({
  title = COMMON.errorTitle,
  children,
  onRetry,
}: {
  title?: string;
  children?: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div className={styles.state} role="alert">
      {ART.error === null ? <ErrorBubble className={styles.art} /> : <img className={styles.art} src={ART.error} alt="" />}
      <div className={styles.text}>
        <h2 className={styles.title}>{title}</h2>
        {children === undefined ? null : <div>{children}</div>}
        {onRetry === undefined ? null : (
          <div>
            <Button kind="primary" onClick={onRetry}>
              {COMMON.retry}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
