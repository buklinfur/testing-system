/**
 * Every text of the interface in one place (Russian). Verdicts: only the short labels of the capsules live here; the
 * full name and the hint of a verdict always come from the server (verdict_text, hint — protocol/verdicts.py), never
 * duplicated. strings.test.ts checks that every verdict code of protocol/verdicts.py has a label, and no extra ones.
 */

export const NAV = {
  contests: "Контесты",
  feed: "Лента",
  works: "Мои работы",
  materials: "Материалы",
  profile: "Профиль",
  label: "Разделы",
} as const;

export const SHELL = {
  skipToContent: "К содержимому",
  footer: "Solvr",
  comingSoon: "Разделы появятся на следующих этапах.",
} as const;

export const THEME = {
  label: "Тема",
  light: "Светлая",
  dark: "Тёмная",
  auto: "Как в системе",
} as const;

/** The verdict codes of the judge (backend models.Verdict, protocol/verdicts.py). */
export type VerdictCode = "OK" | "WA" | "PE" | "TL" | "ML" | "RE" | "CE" | "OL" | "PARTIAL" | "SKIPPED" | "IE";

/** Short labels of the capsules. Codes of errors stay codes (mono), the rest are words. */
export const VERDICT_SHORT: Readonly<Record<VerdictCode, string>> = {
  OK: "ЗАЧТЕНО",
  WA: "WA",
  PE: "PE",
  TL: "TL",
  ML: "ML",
  RE: "RE",
  CE: "CE",
  OL: "OL",
  PARTIAL: "ЧАСТИЧНО",
  SKIPPED: "НЕ ПРОВЕРЯЛОСЬ",
  IE: "СБОЙ СИСТЕМЫ",
};

/** Statuses of a submission before its verdict (student view: queued | judging). */
export const SUBMISSION_STATUS = {
  queued: "В ОЧЕРЕДИ",
  judging: "ПРОВЕРЯЕТСЯ",
} as const;

export const VERDICT = {
  test: (n: number) => `тест ${String(n)}`,
  points: (score: number, max: number) => `${String(score)}/${String(max)}`,
} as const;

/** The grade of a manual work (grading: points | passed). */
export const GRADE = {
  passed: "ЗАЧТЕНО",
  failed: "НЕ ЗАЧТЕНО",
  points: (score: number, max: number) => `${String(score)} / ${String(max)}`,
  label: "Оценка",
} as const;

export const LOAD = {
  queue: "в очереди",
  judging: "проверяется",
  aria: (queue: number, judging: number) => `В очереди: ${String(queue)}, проверяется: ${String(judging)}`,
} as const;

export const COMMON = {
  loading: "Загрузка…",
  retry: "Повторить",
  close: "Закрыть",
  emptyTitle: "Тут пока пусто",
  errorTitle: "Что-то пошло не так",
} as const;

export const GUESTBOOK = {
  title: "Гостевая книга",
  empty: "Записей пока нет.",
} as const;

export const BANNERS = [
  { id: "cpp", top: "C/C++", bottom: "powered", alt: "C/C++ powered" },
  { id: "nsk", top: "Сделано в", bottom: "Новосибирске", alt: "Сделано в Новосибирске" },
  { id: "any", top: "Лучше всего смотреть", bottom: "в любом браузере", alt: "Лучше всего смотреть в любом браузере" },
] as const;
