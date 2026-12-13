import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

import { COMMON } from "../strings.ts";
import styles from "./Toast.module.css";
import { cx } from "./cx.ts";

export type ToastKind = "info" | "success" | "error";

interface Toast {
  id: number;
  text: string;
  kind: ToastKind;
}

interface ToastApi {
  show: (text: string, kind?: ToastKind) => void;
}

const Context = createContext<ToastApi | null>(null);

/** How long a notice stays, ms (an error stays until closed). */
export const TOAST_MS = 6000;

/** Short notices at the bottom (phone) or the top right (wide screen); read out by screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);

  const close = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (text: string, kind: ToastKind = "info") => {
      const id = next.current++;
      setToasts((list) => [...list.slice(-2), { id, text, kind }]);
      if (kind !== "error") {
        window.setTimeout(() => {
          close(id);
        }, TOAST_MS);
      }
    },
    [close],
  );

  const api = useMemo(() => ({ show }), [show]);
  return (
    <Context.Provider value={api}>
      {children}
      <div className={styles.region} aria-live="polite" aria-relevant="additions">
        {toasts.map((t) => (
          <div key={t.id} className={cx(styles.toast, styles[t.kind])} role={t.kind === "error" ? "alert" : "status"}>
            <span className={styles.text}>{t.text}</span>
            <button
              type="button"
              className={styles.close}
              aria-label={COMMON.close}
              onClick={() => {
                close(t.id);
              }}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </Context.Provider>
  );
}

/** show(text, kind) of the nearest ToastProvider. */
export function useToast(): ToastApi {
  const api = useContext(Context);
  if (api === null) throw new Error("useToast outside ToastProvider");
  return api;
}
