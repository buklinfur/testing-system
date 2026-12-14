import { describe, expect, it } from "vitest";

import { loadNote, showOnPhone, type LoadOut } from "./load.ts";

const BASE: LoadOut = {
  level: "busy",
  queue_length: 3,
  workers_online: 2,
  workers_busy: 2,
  typical_seconds: 4.5,
  my_position: null,
  my_wait_seconds: null,
  server_time: "2026-12-14T06:00:00Z",
};

describe("loadNote", () => {
  it("nothing to say: not loaded yet, or nothing of mine is queued", () => {
    expect(loadNote(undefined)).toBeNull();
    expect(loadNote(BASE)).toBeNull();
  });

  it("judging stands (no workers, something waits): said whatever my place", () => {
    expect(loadNote({ ...BASE, level: "offline", workers_online: 0, my_position: 2 })).toBe(
      "Проверка сейчас не идёт: посылки ждут в очереди.",
    );
  });

  it("no workers and nothing waits: nothing to say", () => {
    expect(loadNote({ ...BASE, level: "offline", workers_online: 0, workers_busy: 0, queue_length: 0 })).toBeNull();
  });

  it("my place and the expected wait", () => {
    expect(loadNote({ ...BASE, my_position: 2, my_wait_seconds: 130 })).toBe(
      "Ваша посылка — 2-я в очереди, ждать около 3 мин.",
    );
    expect(loadNote({ ...BASE, my_position: 1, my_wait_seconds: null })).toBe("Ваша посылка — 1-я в очереди.");
  });
});

describe("showOnPhone", () => {
  const OFF: LoadOut = { ...BASE, level: "offline", workers_online: 0, workers_busy: 0 };

  it("only when my submission waits or judging stands", () => {
    expect(showOnPhone({ ...BASE, my_position: 1 })).toBe(true);
    expect(showOnPhone(OFF)).toBe(true);
  });

  it("not for an ordinary queue, an idle judge without workers, or before the first answer", () => {
    expect(showOnPhone(BASE)).toBe(false);
    expect(showOnPhone({ ...OFF, queue_length: 0 })).toBe(false);
    expect(showOnPhone(undefined)).toBe(false);
  });
});
