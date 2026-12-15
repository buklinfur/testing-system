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
  adminHome: "Обзор",
  label: "Разделы",
} as const;

export const SHELL = {
  skipToContent: "К содержимому",
  footer: "Solvr",
  comingSoon: "Разделы появятся на следующих этапах.",
} as const;

export const AUTH = {
  title: "Вход",
  login: "Логин",
  password: "Пароль",
  submit: "Войти",
  busy: "Входим…",
  qrHint: "Нет пароля? Войдите по QR-коду от учителя.",
  totpTitle: "Код подтверждения",
  code: "Код из приложения",
  codeHint: "6 цифр из приложения-аутентификатора",
  confirm: "Подтвердить",
  checking: "Проверяем…",
  back: "Назад",
  invalidPassword: "Неверный логин или пароль.",
  invalidCode: "Код не подошёл. Проверьте время на телефоне и введите новый код.",
  mfaExpired: "Время на ввод кода вышло. Войдите снова.",
  lockedLead: "Слишком много попыток. Повторить можно через",
  network: "Нет связи с сервером. Проверьте подключение.",
  server: "Сервер не ответил. Попробуйте ещё раз чуть позже.",
  refused: "Сервер отклонил запрос. Обновите страницу; если повторится — сообщите учителю.",
  qrTitle: "Вход по QR-коду",
  qrSending: "Входим по ссылке…",
  qrMissing: "Ссылка неполная. Отсканируйте QR-код ещё раз или попросите у учителя новый.",
  qrInvalid: "Ссылка недействительна: она уже использована или устарела. Попросите у учителя новую.",
  qrAsk: (name: string) => `Вы вошли как ${name}. Выйти и войти по QR?`,
  qrSwitch: "Выйти и войти",
  qrStay: "Остаться",
  toLogin: "Ко входу",
  logout: "Выйти",
  logoutFailed: "Не удалось выйти: сервер не ответил.",
  serverDown: "Сервер не отвечает. Попробуйте обновить страницу чуть позже.",
} as const;

export const ACCESS = {
  forbiddenTitle: "Нет доступа",
  forbidden: "Этот раздел — только для администратора.",
  notFoundTitle: "Страница не найдена",
  notFound: "Такой страницы нет. Проверьте адрес или вернитесь на главную.",
  home: "На главную",
  adminSoon: "Разделы администратора появятся в следующих сессиях. Пока всё делается через judgectl.",
} as const;

export const PROFILE = {
  student: "Ученик",
  admin: "Администратор",
  zoneTitle: "Часовой пояс",
  zoneNow: (zone: string, clock: string) => `Время показывается по поясу ${zone}, сейчас там ${clock}.`,
  zoneSearch: "Найти город или пояс",
  zoneSearchHint: "Например: Новосибирск, Москва, Europe/Berlin",
  zoneBrowser: (zone: string) => `Как в браузере (${zone})`,
  zoneNone: "Ничего не нашлось.",
  zoneSave: "Сохранить пояс",
  zoneSaved: "Пояс сохранён.",
  zoneInvalid: "Сервер не знает такого пояса.",
  passwordTitle: "Смена пароля",
  current: "Текущий пароль",
  next: "Новый пароль",
  nextHint: (min: number) => `Не короче ${String(min)} символов и не совпадает с логином.`,
  repeat: "Новый пароль ещё раз",
  code: "Код из приложения",
  change: "Сменить пароль",
  changing: "Меняем…",
  changed: "Пароль изменён. Другие сеансы завершены.",
  mismatch: "Пароли не совпадают.",
  wrongCurrent: "Неверный текущий пароль.",
  wrongCurrentOrCode: "Неверный текущий пароль или код.",
  sessionGone: "Сеанс закончился — войдите снова.",
  appearanceTitle: "Оформление",
  accountTitle: "Сеанс",
} as const;

export const PASSWORD_POLICY = {
  tooShort: (n: string) => `Пароль должен быть не короче ${n} символов.`,
  tooLong: (n: string) => `Пароль должен быть не длиннее ${n} символов.`,
  blank: "Пароль не может состоять из одних пробелов.",
  sameAsLogin: "Пароль должен отличаться от логина.",
  common: "Этот пароль слишком распространён — придумайте другой.",
  other: "Сервер не принял новый пароль.",
} as const;

export const PROBLEM = {
  serverDownTitle: "Сервер недоступен",
  crashedTitle: "Страница сломалась",
  crashed: "Во время показа страницы случилась ошибка. Обновите страницу; если повторится — сообщите учителю.",
  newVersion: "Сайт обновился, а эта вкладка открыта со старой версией. Обновите страницу.",
  reload: "Обновить страницу",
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
  unknown: "Загрузка проверки пока неизвестна",
  stale: "данные устарели",
  offline: "Проверка сейчас не идёт: посылки ждут в очереди.",
  mine: (place: number) => `Ваша посылка — ${String(place)}-я в очереди`,
  wait: (text: string) => `, ждать ${text}.`,
} as const;

export const COMMON = {
  loading: "Загрузка…",
  retry: "Повторить",
  close: "Закрыть",
  cancel: "Отмена",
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

export const CONTESTS = {
  running: "Идут",
  before: "Скоро",
  over: "Завершены",
  emptyTitle: "Контестов пока нет",
  empty: "Когда учитель откроет контест для вас, он появится здесь.",
  loadFailed: "Не удалось загрузить контесты.",
  // chips
  byCode: "по коду",
  forGroup: "для группы",
  personal: (duration: string) => `личный таймер · ${duration}`,
  joined: "вы участвуете",
  ownResults: "только ваши результаты",
  // time lines
  starts: (at: string) => `Начнётся ${at}`,
  startsIn: "через",
  ends: (at: string) => `До ${at}`,
  endsIn: "осталось",
  noEnd: "Без срока окончания",
  startUntil: (at: string) => `Начать можно до ${at}`,
  startAnytime: "Начать можно в любой момент",
  myTime: "Ваше время: осталось",
  myTimeOver: "Ваше время вышло",
  ended: (at: string) => `Закончился ${at}`,
  endedNoDate: "Закончился",
  // actions
  codeLabel: "Код приглашения",
  codeEnter: "Войти",
  codeHint: "Код даёт учитель. Регистр, пробелы и дефисы не важны.",
  join: "Участвовать",
  start: "Начать",
  // the start dialog
  startTitle: (title: string) => `Начать «${title}»?`,
  startWindow: (duration: string) => `У вас будет ${duration} с момента нажатия «Начать».`,
  startLimit: (at: string) => `Но не дольше конца контеста: ${at}.`,
  startWarning: "Таймер нельзя остановить или начать заново — даже если закрыть страницу.",
  startConfirm: "Начать сейчас",
  // outcomes
  entered: "Вы участвуете в контесте",
  rejoined: "Доступ по коду восстановлен",
  started: "Таймер пошёл. Удачи!",
  wait: (left: string) => `Слишком много попыток. Попробовать снова можно через ${left}.`,
  refused: {
    wrong_code: "Код не подошёл. Проверьте его у учителя.",
    contest_over: "Контест уже закончился.",
    already_joined: "Вы уже участвуете.",
    already_started: "Таймер уже запущен.",
    not_started_yet: "Контест ещё не начался.",
    no_access: "У вас нет доступа к этому контесту.",
    contest_not_found: "Контест не найден: возможно, его закрыли.",
    not_published: "Контест сейчас закрыт.",
  } as Readonly<Record<string, string>>,
  network: "Нет связи с сервером. Попробуйте ещё раз.",
  server: "Сервер не смог ответить. Попробуйте ещё раз чуть позже.",
  other: "Не получилось. Обновите страницу и попробуйте снова.",
  pageSoon: "Страница контеста появится на следующем этапе.",
  back: "← Все контесты",
} as const;
