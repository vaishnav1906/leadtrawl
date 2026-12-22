import { useState } from "react";
import { REPO } from "./Nav";

const STEPS = [
  { title: "1 · Get it", code: `git clone ${REPO}.git\ncd leadtrawl` },
  { title: "2 · Start the backend", code: `python -m venv .venv\n.venv/bin/pip install -r requirements.txt\n.venv/bin/playwright install chromium\n.venv/bin/uvicorn backend.main:app --port 8000` },
  { title: "3 · Start the app", code: `cd frontend\nnpm install\nnpm run dev      # → http://localhost:3002` },
];

function Block({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* clipboard blocked */ }
  };
  return (
    <div className="term">
      <div className="term__bar"><span>{title}</span><button type="button" onClick={copy}>{copied ? "Copied ✓" : "Copy"}</button></div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

export default function GetStarted() {
  return (
    <section className="start" id="start">
      <div className="wrap">
        <p className="eyebrow">Run it yourself</p>
        <h2 className="h2">Three commands to your first lead.</h2>
        <p className="lede">Needs Python 3.12+ and Node 20+. On Windows use <code>.venv\Scripts\</code> instead of <code>.venv/bin/</code>. The README has Docker and access-key setup for putting it on a server.</p>
        <div className="terms">{STEPS.map(s => <Block key={s.title} {...s} />)}</div>
        <div className="start__cta">
          <a className="btn btn--primary" href={REPO} target="_blank" rel="noopener noreferrer">Open on GitHub ↗</a>
        </div>
      </div>
    </section>
  );
}
