import type { ButtonHTMLAttributes, Ref } from "react";

import styles from "./Button.module.css";
import { cx } from "./cx.ts";

export type ButtonKind = "normal" | "primary" | "danger" | "success";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  kind?: ButtonKind;
  ref?: Ref<HTMLButtonElement>;
}

/** A gel button, «drop» (D-110): a pill with a highlight in the upper half; pressed — the highlight fades. ≥ 44 px. */
export function Button({ kind = "normal", className, type = "button", ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      data-gel={kind === "normal" ? "" : kind}
      className={cx(styles.button, className)}
    />
  );
}
