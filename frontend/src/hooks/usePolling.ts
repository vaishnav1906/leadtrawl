"use client";

import { useEffect, useRef } from "react";

/**
 * Calls `callback` every `intervalMs` milliseconds while `enabled` is true.
 * The callback ref is kept stable so callers never need to memoise it.
 */
export function usePolling(
  callback: () => void,
  intervalMs: number,
  enabled: boolean,
): void {
  const cbRef = useRef(callback);
  cbRef.current = callback;

  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => cbRef.current(), intervalMs);
    return () => clearInterval(id);
  }, [enabled, intervalMs]);
}
