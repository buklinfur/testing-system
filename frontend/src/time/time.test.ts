import { describe, expect, it } from "vitest";

import { clockIn, dayIn, effectiveZone, formatDateTime, formatRelative, formatWait, searchZones } from "./time.ts";

const NOW = new Date("2026-12-14T06:00:00Z");

describe("effectiveZone", () => {
  it("the profile's zone wins, else the browser's", () => {
    expect(effectiveZone({ timezone: "Asia/Novosibirsk" }, "Europe/Moscow")).toBe("Asia/Novosibirsk");
    expect(effectiveZone({ timezone: null }, "Europe/Moscow")).toBe("Europe/Moscow");
    expect(effectiveZone(null, "UTC")).toBe("UTC");
  });
});

describe("formatDateTime", () => {
  const iso = "2026-12-13T18:16:00Z";

  it("one moment in several zones", () => {
    expect(formatDateTime(iso, "UTC", NOW)).toBe("13 дек., 18:16");
    expect(formatDateTime(iso, "Asia/Novosibirsk", NOW)).toBe("14 дек., 01:16");
    expect(formatDateTime(iso, "America/New_York", NOW)).toBe("13 дек., 13:16");
  });

  it("shows the year only when it is not the current one", () => {
    expect(formatDateTime("2025-03-03T02:05:00Z", "Asia/Novosibirsk", NOW)).toBe("3 мар. 2025 г., 09:05");
  });

  it("the year boundary is the zone's: New Year has come in Novosibirsk but not in UTC", () => {
    const now = new Date("2026-12-31T20:00:00Z"); // 2027-01-01 03:00 in Novosibirsk
    expect(formatDateTime("2026-12-31T19:00:00Z", "Asia/Novosibirsk", now)).toBe("1 янв., 02:00");
    expect(formatDateTime("2026-12-31T19:00:00Z", "UTC", now)).toBe("31 дек., 19:00");
  });

  it("midnight is 00:00, never 24:00; a broken time is empty", () => {
    expect(formatDateTime("2026-06-01T17:00:00Z", "Asia/Novosibirsk", NOW)).toBe("2 июн., 00:00");
    expect(formatDateTime("not a time", "UTC", NOW)).toBe("");
  });

  it("follows daylight saving time (New York, 8 March 2026)", () => {
    expect(formatDateTime("2026-03-08T06:30:00Z", "America/New_York", NOW)).toBe("8 мар., 01:30"); // EST, −5
    expect(formatDateTime("2026-03-08T07:30:00Z", "America/New_York", NOW)).toBe("8 мар., 03:30"); // EDT, −4
  });
});

describe("dayIn", () => {
  it("the calendar day depends on the zone", () => {
    expect(dayIn("2026-12-13T18:16:00Z", "UTC")).toBe("2026-12-13");
    expect(dayIn("2026-12-13T18:16:00Z", "Asia/Novosibirsk")).toBe("2026-12-14");
    expect(dayIn("2026-12-14T03:00:00Z", "America/New_York")).toBe("2026-12-13");
  });
});

describe("formatRelative", () => {
  it.each([
    ["2026-12-14T05:59:55Z", "сейчас"],
    ["2026-12-14T05:59:00Z", "1 минуту назад"],
    ["2026-12-14T05:59:30Z", "30 секунд назад"],
    ["2026-12-14T05:55:00Z", "5 минут назад"],
    ["2026-12-14T03:00:00Z", "3 часа назад"],
    ["2026-12-14T06:05:00Z", "через 5 минут"],
    ["2026-12-15T06:00:00Z", "завтра"],
    ["2026-12-11T06:00:00Z", "3 дня назад"],
    ["2026-10-14T06:00:00Z", "2 месяца назад"],
    ["2024-12-14T06:00:00Z", "2 года назад"],
  ])("%s → %s", (iso, text) => {
    expect(formatRelative(iso, NOW)).toBe(text);
  });
});

describe("searchZones", () => {
  const zones = ["UTC", "Asia/Novosibirsk", "Europe/Moscow", "America/New_York", "Asia/Novokuznetsk"];

  it("finds by a Russian city, by the IANA name and with spaces for «_»", () => {
    expect(searchZones("новосиб", zones)).toEqual(["Asia/Novosibirsk"]);
    expect(searchZones("Москва", zones)).toEqual(["Europe/Moscow"]);
    expect(searchZones("new york", zones)).toEqual(["America/New_York"]);
    expect(searchZones("кемерово", zones)).toEqual(["Asia/Novokuznetsk"]);
  });

  it("the Russian zones come first; the limit holds", () => {
    expect(searchZones("", zones, 3)).toEqual(["Europe/Moscow", "Asia/Novosibirsk", "Asia/Novokuznetsk"]);
  });

  it("a zone the browser does not know is never offered", () => {
    expect(searchZones("омск", zones)).toEqual([]);
  });
});

describe("clockIn", () => {
  it("the time now in a zone", () => {
    expect(clockIn("Asia/Novosibirsk", NOW)).toBe("13:00");
  });
});

describe("formatWait", () => {
  it("under a minute, minutes rounded up, hours", () => {
    expect(formatWait(0)).toBe("меньше минуты");
    expect(formatWait(59)).toBe("меньше минуты");
    expect(formatWait(60)).toBe("около 1 мин");
    expect(formatWait(61)).toBe("около 2 мин");
    expect(formatWait(3599)).toBe("около 60 мин");
    expect(formatWait(5400)).toBe("около 2 ч");
    expect(formatWait(Number.NaN)).toBe("меньше минуты");
  });
});
