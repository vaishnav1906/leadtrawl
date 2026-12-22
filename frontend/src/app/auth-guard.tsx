"use client";

import { FormEvent, useEffect, useState } from "react";
import { clearAccessKey, getAuthStatus, setAccessKey } from "@/lib/api";
import Radar from "@/components/Radar";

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
    return <div className="py-32 text-center font-mono text-xs uppercase tracking-[0.2em] text-ink/40">Locating server…</div>;
  }

  if (state === "offline") {
    return (
      <div className="panel mx-auto mt-16 max-w-md p-8 text-center">
        <div className="mx-auto mb-5 w-28"><Radar active={false} /></div>
        <p className="font-display text-xl font-bold">Can&apos;t reach the Leadtrawl server</p>
        <p className="mb-5 mt-1 text-sm text-ink/50">Start the backend, then try again.</p>
        <button onClick={() => { setState("checking"); check(); }} className="btn-lime">Retry</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="panel panel--glow mx-auto mt-16 max-w-sm space-y-4 p-8">
      <div className="mx-auto w-24"><Radar active /></div>
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold">Enter your access key</h1>
        <p className="mt-1 text-sm text-ink/50">This server is protected. Ask its owner for the key.</p>
      </div>
      <input
        type="password"
        value={key}
        onChange={e => setKey(e.target.value)}
        autoFocus
        autoComplete="current-password"
        placeholder="Access key"
        aria-label="Access key"
        className="field text-center font-mono"
      />
      {error && <p className="text-center text-xs text-bad">{error}</p>}
      <button type="submit" disabled={busy || !key.trim()} className="btn-lime w-full">
        {busy ? "Checking…" : "Unlock"}
      </button>
    </form>
  );
}
