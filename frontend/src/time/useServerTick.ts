import { useEffect, useRef, useState } from "react";

import { passed, serverNow, TICK_MS } from "./clock.ts";

/**
 * The server's «now», re-rendered every TICK_MS (a local tick, no request). When one of `deadlines` (ms, server
 * clock) is passed, `onPassed` runs once for that tick, however many passed in it (a tab back from the background
 * may jump over several).
 */
export function useServerTick(deadlines: readonly number[], onPassed: () => void): number {
  const [now, setNow] = useState(() => serverNow());
  const last = useRef(now);
  const watched = useRef(deadlines);
  const handler = useRef(onPassed);
  useEffect(() => {
    watched.current = deadlines;
    handler.current = onPassed;
  });
  useEffect(() => {
    const id = window.setInterval(() => {
      const t = serverNow();
      if (passed(watched.current, last.current, t)) handler.current();
      last.current = t;
      setNow(t);
    }, TICK_MS);
    return () => {
      window.clearInterval(id);
    };
  }, []);
  return now;
}
