"use client";

import { useCallback, useEffect, useState } from "react";
import { checkHealth } from "@/lib/api";
import { usePolling } from "@/hooks/usePolling";

export default function BackendStatus() {
  const [ok, setOk] = useState<boolean | null>(null);
  const check = useCallback(async () => setOk(await checkHealth()), []);
  useEffect(() => { check(); }, [check]);
  usePolling(check, 5000, true);
  if (ok === null) return null;
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] ${
      ok ? "border-lime/30 bg-lime/10 text-lime" : "border-bad/40 bg-bad/10 text-bad"
    }`}>
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-lime live-dot" : "bg-bad"}`} />
      {ok ? "Backend online" : "Backend offline"}
    </span>
  );
}
