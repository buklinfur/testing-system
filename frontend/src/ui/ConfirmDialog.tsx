import { useEffect, useId, useRef, type ReactNode } from "react";

import { COMMON } from "../strings.ts";
import { Button, type ButtonKind } from "./Button.tsx";
import styles from "./ConfirmDialog.module.css";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  confirmKind?: ButtonKind;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}

/**
 * A modal question on the native <dialog> (focus kept inside, Esc closes, the page behind inert): a window with a glass
 * title bar; below 768 px a sheet from the bottom edge with the buttons in full width (D-118). The focus starts on
 * «Отмена», not on the action: a stray Enter does not confirm.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  confirmKind = "primary",
  onConfirm,
  onCancel,
  busy = false,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (open && !dialog.open) {
      dialog.showModal();
      cancelRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // Esc: the owner of the state closes it
        if (!busy) onCancel();
      }}
    >
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      <div className={styles.body}>{children}</div>
      <div className={styles.actions}>
        <Button ref={cancelRef} onClick={onCancel} disabled={busy}>
          {COMMON.cancel}
        </Button>
        <Button kind={confirmKind} onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
