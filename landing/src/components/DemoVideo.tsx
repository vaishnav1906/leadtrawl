import { useEffect, useRef } from "react";

const CHAPTERS = [
  { t: 0, label: "Type it" },
  { t: 20, label: "Watch it hunt" },
  { t: 31, label: "Your leads" },
  { t: 36, label: "Filter & sort" },
  { t: 44, label: "Download" },
  { t: 50, label: "Search anything" },
  { t: 81, label: "Your file" },
];

export default function DemoVideo() {
  const v = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = v.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) el.play().catch(() => {});
      else el.pause();
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const seek = (t: number) => {
    const el = v.current;
    if (!el) return;
    el.currentTime = t;
    el.play().catch(() => {});
  };

  return (
    <section className="demo" id="demo">
      <div className="wrap">
        <p className="eyebrow">Demo</p>
        <h2 className="h2">See it work, start to finish.</h2>
        <p className="lede">A real run, not a mock-up: “cafes in Mumbai”, then “tourist spots in Goa”. The two long scraping waits are sped up 8×; everything else is real time.</p>
        <div className="demo__frame">
          <video ref={v} controls muted loop playsInline preload="metadata" poster="/poster.jpg" aria-label="Leadtrawl demo video">
            <source src="/demo.webm" type="video/webm" />
            <source src="/demo.mp4" type="video/mp4" />
          </video>
        </div>
        <div className="chapters" role="group" aria-label="Jump to a chapter">
          {CHAPTERS.map(c => <button key={c.t} type="button" onClick={() => seek(c.t)}>{c.label}</button>)}
        </div>
      </div>
    </section>
  );
}
