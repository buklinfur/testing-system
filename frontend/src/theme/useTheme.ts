import { useSyncExternalStore } from "react";

import { applyChoice, readChoice, safeStorage, writeChoice, type ThemeChoice } from "./theme.ts";

// one choice for the whole page: every switch (header, profile) sees the same value
let current: ThemeChoice = readChoice(safeStorage());
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setChoice(choice: ThemeChoice): void {
  current = choice;
  writeChoice(safeStorage(), choice);
  applyChoice(document.documentElement, choice);
  listeners.forEach((l) => {
    l();
  });
}

/** The theme choice and its setter (D-111). */
export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const choice = useSyncExternalStore(subscribe, () => current);
  // setChoice is a module function: the same on every render
  return [choice, setChoice];
}
