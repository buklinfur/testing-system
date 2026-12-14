/**
 * Times are stored and sent in UTC (D-014) and shown in the user's zone: the one of the profile, or the browser's
 * when the profile has none (D-024). Russian formats, 24-hour clock.
 */

export const FALLBACK_ZONE = "UTC";

/** The zone of this browser, or UTC when the browser names none. */
export function browserZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || FALLBACK_ZONE;
  } catch {
    return FALLBACK_ZONE;
  }
}

/** The zone to show times in: the profile's, else the browser's. */
export function effectiveZone(user: { timezone: string | null } | null, browser: string = browserZone()): string {
  return user?.timezone ?? browser;
}

function parts(date: Date, zone: string): { year: string; day: string } {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(date);
  const get = (type: string) => p.find((x) => x.type === type)?.value ?? "";
  return { year: get("year"), day: `${get("year")}-${get("month")}-${get("day")}` };
}

/** «14 дек., 01:16»; the year is shown only when it is not the current one in that zone: «3 мар. 2025 г., 09:05». */
export function formatDateTime(iso: string, zone: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const sameYear = parts(date, zone).year === parts(now, zone).year;
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: zone,
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

/** The calendar day of a moment in a zone, «2026-12-14»: for «today», «tomorrow» and deadlines by day. */
export function dayIn(iso: string, zone: string): string {
  return parts(new Date(iso), zone).day;
}

const UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ["second", 60],
  ["minute", 60],
  ["hour", 24],
  ["day", 30],
  ["month", 12],
  ["year", Number.POSITIVE_INFINITY],
];
const SECONDS: Readonly<Record<string, number>> = {
  second: 1,
  minute: 60,
  hour: 3600,
  day: 86_400,
  month: 2_592_000,
  year: 31_536_000,
};

/** «3 часа назад», «через 5 минут», «сейчас» (under 10 s), in the largest unit that fits. */
export function formatRelative(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffS = (date.getTime() - now.getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat("ru", { numeric: "auto" });
  if (Math.abs(diffS) < 10) return rtf.format(0, "second");
  for (const [unit, limit] of UNITS) {
    const value = diffS / (SECONDS[unit] ?? 1);
    if (Math.abs(value) < limit) return rtf.format(Math.trunc(value), unit);
  }
  return "";
}

/** An expected wait: «меньше минуты», «около 3 мин», «около 2 ч» (abbreviations: no plural forms to pick). */
export function formatWait(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 60) return "меньше минуты";
  if (seconds < 3600) return `около ${String(Math.ceil(seconds / 60))} мин`;
  return `около ${String(Math.round(seconds / 3600))} ч`;
}

/** Every zone this browser knows, with UTC (some engines leave it out of the list). */
export function knownZones(): readonly string[] {
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return zones.includes(FALLBACK_ZONE) ? zones : [FALLBACK_ZONE, ...zones];
}

/** The Russian names of the zones of Russia and neighbours the search should find by a city. */
export const ZONE_NAMES_RU: Readonly<Record<string, string>> = {
  "Europe/Kaliningrad": "Калининград",
  "Europe/Moscow": "Москва",
  "Europe/Samara": "Самара",
  "Asia/Yekaterinburg": "Екатеринбург",
  "Asia/Omsk": "Омск",
  "Asia/Novosibirsk": "Новосибирск",
  "Asia/Barnaul": "Барнаул",
  "Asia/Tomsk": "Томск",
  "Asia/Novokuznetsk": "Новокузнецк, Кемерово",
  "Asia/Krasnoyarsk": "Красноярск",
  "Asia/Irkutsk": "Иркутск",
  "Asia/Yakutsk": "Якутск",
  "Asia/Vladivostok": "Владивосток",
  "Asia/Magadan": "Магадан",
  "Asia/Kamchatka": "Камчатка",
  "Asia/Almaty": "Алматы",
  "Asia/Tashkent": "Ташкент",
  "Europe/Minsk": "Минск",
  UTC: "UTC",
};

/** The zones whose name or Russian city contains the query (case, «_» and «ё» ignored); the Russian ones first. */
export function searchZones(query: string, zones: readonly string[] = knownZones(), limit = 8): string[] {
  const norm = (s: string) => s.toLowerCase().replaceAll("_", " ").replaceAll("ё", "е");
  const q = norm(query.trim());
  const hit = (z: string) => q === "" || norm(z).includes(q) || norm(ZONE_NAMES_RU[z] ?? "").includes(q);
  const ru = Object.keys(ZONE_NAMES_RU).filter((z) => zones.includes(z) && hit(z));
  const rest = zones.filter((z) => !(z in ZONE_NAMES_RU) && hit(z));
  return [...ru, ...rest].slice(0, limit);
}

/** «01:16» now in a zone (the list of zones shows it next to each). */
export function clockIn(zone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("ru-RU", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(now);
}
