import { useRef } from "react";

const ICONS = {
  live: <path d="M3 12h4l3-8 4 16 3-8h4" />,
  skip: <><circle cx="12" cy="12" r="9" /><path d="M8 12l3 3 5-6" /></>,
  cols: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16M15 4v16" /></>,
  file: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 13h6M9 17h6" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></>,
};

const FEATURES: { icon: keyof typeof ICONS; title: string; body: string; wide?: boolean }[] = [
  { icon: "live", title: "Live status, not a spinner", body: "Looking → searching → found N → hunting → done. You always know how far along it is, and how many leads actually exist for your search.", wide: true },
  { icon: "skip", title: "Never collect the same lead twice", body: "Matched by Google Maps listing and phone number across all your runs. Clear the memory any time." },
  { icon: "cols", title: "Your columns, your names", body: "Include or exclude columns, rename the headers, save presets like “Outreach sheet”." },
  { icon: "file", title: "CSV + Excel in one ZIP", body: "Ready for your CRM, your sheet, or your cold-email tool.", wide: true },
  { icon: "globe", title: "Any search, anywhere", body: "If you can search it on Google Maps, you can get the leads: any business type, any city, any country." },
  { icon: "lock", title: "Yours to host", body: "Runs on your machine or your server. Optional access key keeps strangers out." },
];

function Card({ f }: { f: (typeof FEATURES)[number] }) {
  const ref = useRef<HTMLElement>(null);
  const move = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <article ref={ref} className={`feat${f.wide ? " feat--wide" : ""}`} onPointerMove={move}>
      <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[f.icon]}</svg>
      <h3>{f.title}</h3>
      <p>{f.body}</p>
    </article>
  );
}

export default function Features() {
  return (
    <section className="features" id="features">
      <div className="wrap">
        <p className="eyebrow">Built for the boring parts</p>
        <h2 className="h2">The things you would have built yourself.</h2>
        <div className="bento">{FEATURES.map(f => <Card key={f.title} f={f} />)}</div>
      </div>
    </section>
  );
}
