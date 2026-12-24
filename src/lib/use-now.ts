"use client";

import { useEffect, useState } from "react";

// the current time, refreshed every intervalMs, for UI that unlocks at a given moment
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
