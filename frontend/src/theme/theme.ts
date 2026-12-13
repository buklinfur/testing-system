/**
 * The theme the user chose (D-111): light, dark or «as in the system» (auto, the default). The choice lives in
 * localStorage under THEME_KEY and is put on <html> as data-theme="light|dark"; auto removes the attribute, and then
 * tokens.css follows prefers-color-scheme. public/theme-init.js repeats readChoice/applyChoice before the first paint
 * (an inline script is not allowed by the CSP), so the page never flashes the wrong theme.
 */

export type ThemeChoice = "light" | "dark" | "auto";

export const THEME_KEY = "solvr-theme";
export const THEME_CHOICES: readonly ThemeChoice[] = ["light", "dark", "auto"];

type Reader = Pick<Storage, "getItem">;
type Writer = Pick<Storage, "setItem" | "removeItem">;

/** The saved choice; anything else — nothing saved, a broken value, storage unavailable or throwing — is auto. */
export function readChoice(storage: Reader | null | undefined): ThemeChoice {
  try {
    const value = storage?.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : "auto";
  } catch {
    return "auto";
  }
}

/** Saves the choice (auto removes the key); false when the storage refused — the choice then lasts for this page. */
export function writeChoice(storage: Writer | null | undefined, choice: ThemeChoice): boolean {
  if (storage === null || storage === undefined) return false;
  try {
    if (choice === "auto") storage.removeItem(THEME_KEY);
    else storage.setItem(THEME_KEY, choice);
    return true;
  } catch {
    return false;
  }
}

/** Puts the choice on the root element: data-theme for light and dark, no attribute for auto. */
export function applyChoice(root: { dataset: DOMStringMap }, choice: ThemeChoice): void {
  if (choice === "auto") delete root.dataset.theme;
  else root.dataset.theme = choice;
}

/** localStorage, or null where even touching it throws (some privacy modes). */
export function safeStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
