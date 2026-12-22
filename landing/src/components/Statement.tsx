import { useEffect, useRef } from "react";
import { onProgress, useScrollVar } from "../hooks/useScrollVar";

const SCENES = [
  { q: "cafes in Mumbai", big: "Cafes", color: "#b6ff3b" },
  { q: "tourist spots in Goa", big: "Tourist spots", color: "#67e8f9" },
  { q: "plumbers in Berlin", big: "Plumbers", color: "#a78bfa" },
  { q: "gyms near the station", big: "Gyms", color: "#2dd4bf" },
  { q: "anything, anywhere", big: "Anything.", color: "#eaff8a" },
];
const FIELDS = ["name", "phone", "address", "website", "rating"];

/** Pinned scene: a search box types different queries as you scroll. */
export default function Statement() {
  const ref = useScrollVar<HTMLElement>();
  const typedRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return onProgress(el, p => {
      const n = SCENES.length;
      const idx = Math.min(n - 1, Math.floor(p * n));
      const local = Math.min(1, p * n - idx);
      const typedFrac = Math.min(1, local / 0.42);
      const q = SCENES[idx].q;
      if (typedRef.current) typedRef.current.textContent = q.slice(0, Math.ceil(typedFrac * q.length));
      el.dataset.i = String(idx);
      el.dataset.done = typedFrac >= 1 ? "1" : "0";
      el.style.setProperty("--accent", SCENES[idx].color);
    });
  }, [ref]);

  return (
    <section ref={ref} className="statement" data-i="0" data-done="0">
      <div className="statement__pin">
        <div className="statement__rings" aria-hidden="true"><i /><i /><i /></div>
        <p className="eyebrow">One box. Any search.</p>
        <div className="searchbox" role="img" aria-label="A search box typing different queries">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          <span ref={typedRef} className="searchbox__text" />
          <i className="searchbox__caret" />
        </div>
        <div className="bigword" aria-hidden="true">
          {SCENES.map((s, i) => <span key={i} className="bigword__w">{s.big}</span>)}
        </div>
        <ul className="fields" aria-label="What you get for every lead">
          {FIELDS.map((f, i) => <li key={f} style={{ ["--k" as string]: i }}>{f}</li>)}
        </ul>
      </div>
    </section>
  );
}
