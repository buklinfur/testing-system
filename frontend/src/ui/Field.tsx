import { useId, type InputHTMLAttributes, type ReactNode } from "react";

import styles from "./Field.module.css";
import { cx } from "./cx.ts";

/** What a control inside a Field must carry: its id and the links to the hint and the error. */
export interface FieldControl {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

export interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  /** The error under the control; a non-empty one marks the control invalid. */
  error?: ReactNode;
  children: (control: FieldControl) => ReactNode;
  className?: string | undefined;
}

/** A label, the control, a hint and an error, tied together for screen readers. */
export function Field({ label, hint, error, children, className }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const hasError = error !== undefined && error !== null && error !== false && error !== "";
  const hasHint = hint !== undefined && hint !== null && hint !== false && hint !== "";
  const described = [hasHint ? hintId : "", hasError ? errorId : ""].filter((x) => x !== "").join(" ");
  const control: FieldControl = { id };
  if (described !== "") control["aria-describedby"] = described;
  if (hasError) control["aria-invalid"] = true;
  return (
    <div className={cx(styles.field, className)}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {children(control)}
      {hasHint ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {hasError ? (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
}

/** A text field (opaque panel, 16 px so that phones do not zoom in, ≥ 44 px). */
export function TextInput({ label, hint, error, className, ...rest }: TextInputProps) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(control) => <input {...rest} {...control} className={styles.input} />}
    </Field>
  );
}
