"use client";

import { FormEvent, useEffect, useState } from "react";
import { clearAccessKey, getAuthStatus, setAccessKey } from "@/lib/api";

type State = "checking" | "open" | "locked" | "offline";

/**
 * Shows the app when the server is open or already accepted our key; otherwise asks for
 * the access key (LEADTRAWL_ACCESS_KEY on the server).
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>("checking");
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function check() {
    try {
      const s = await getAuthStatus();
      setState(!s.required || s.valid ? "open" : "locked");
    } catch {
      setState("offline");
    }
  }

  useEffect(() => { check(); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setAccessKey(key.trim());
    try {
      const s = await getAuthStatus();
      if (!s.required || s.valid) setState("open");
      else { clearAccessKey(); setError("That access key isn't right."); }
    } catch {
      setError("Can't reach the server.");
    } finally {
      setBusy(false);
    }
  }

  if (state === "open") return <>{children}</>;

  if (state === "checking") {
    return <div className="py-24 text-center text-sm text-slate-400">Loading…</div>;
  }

  if (state === "offline") {
    return (
      <div className="max-w-md mx-auto py-24 text-center">
        <p className="text-sm font-semibold text-slate-700 mb-1">Can&apos;t reach the Leadtrawl server</p>
        <p className="text-xs text-slate-500 mb-4">Start the backend, then try again.</p>
        <button onClick={() => { setState("checking"); check(); }}
          className="text-sm bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg font-semibold">
          Retry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="max-w-sm mx-auto mt-20 bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-3">
      <h1 className="text-base font-bold text-slate-900">Enter your access key</h1>
      <p className="text-xs text-slate-500">This server is protected. Ask its owner for the key.</p>
      <input
        type="password"
        value={key}
        onChange={e => setKey(e.target.value)}
        autoFocus
        autoComplete="current-password"
        placeholder="Access key"
        aria-label="Access key"
        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <button type="submit" disabled={busy || !key.trim()}
        className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-slate-300 text-white text-sm font-semibold py-2.5 rounded-lg">
        {busy ? "Checking…" : "Unlock"}
      </button>
    </form>
  );
}
