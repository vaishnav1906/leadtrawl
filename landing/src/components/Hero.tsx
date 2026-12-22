import { useEffect, useMemo, useRef } from "react";
import MapField from "./MapField";
import HawkMark from "./HawkMark";
import { onProgress, useScrollVar } from "../hooks/useScrollVar";

const WORDS = ["cafe", "gym", "hotel", "salon", "bakery", "museum", "plumber", "bookshop", "florist", "pharmacy"];

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}

const TITLE = "PINHAWK".split("");

export default function Hero() {
  const ref = useScrollVar<HTMLElement>();
  const foundRef = useRef<HTMLSpanElement>(null);
  const zoomRef = useRef<HTMLSpanElement>(null);
  const latRef = useRef<HTMLSpanElement>(null);
  const lngRef = useRef<HTMLSpanElement>(null);

  // Pins sit inside the radar disk. Each lights up when the "scan" reaches it.
  const pins = useMemo(() => {
    const r = seeded(11);
    return Array.from({ length: 36 }, (_, i) => {
      const ang = r() * Math.PI * 2;
      const dist = Math.sqrt(r()) * 46;                    // % of radar radius box
      return {
        i,
        x: 50 + Math.cos(ang) * dist,
        y: 50 + Math.sin(ang) * dist,
        st: 0.1 + (dist / 46) * 0.55 + r() * 0.08,
        label: i % 4 === 0 ? WORDS[(i / 4) % WORDS.length | 0] : "",
      };
    });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return onProgress(el, p => {
      el.dataset.past = p > 0.28 ? "1" : "0";
      const found = Math.round(Math.min(1, Math.max(0, (p - 0.08) / 0.74)) * 248);
      if (foundRef.current) foundRef.current.textContent = String(found).padStart(4, "0");
      if (zoomRef.current) zoomRef.current.textContent = (1 + p * 2.4).toFixed(1) + "×";
      if (latRef.current) latRef.current.textContent = (19.0412 + p * 0.0621).toFixed(4) + "°";
      if (lngRef.current) lngRef.current.textContent = (72.8101 + p * 0.0872).toFixed(4) + "°";
    });
  }, [ref]);

  return (
    <section ref={ref} className="hero" id="top">
      <div className="hero__pin">
        <MapField />
        <div className="hero__vignette" />

        <div className="radar">
          <div className="radar__rings" />
          <div className="radar__cross" />
          <div className="radar__sweep" />
          {pins.map(p => (
            <div key={p.i} className="rpin" style={{ left: `${p.x}%`, top: `${p.y}%`, ["--st" as string]: p.st }}>
              <i /><b />
              {p.label && <span>{p.label}</span>}
            </div>
          ))}
        </div>

        <div className="hero__hud" aria-hidden="true">
          <div className="hud hud--tl"><em>LAT</em> <span ref={latRef}>19.0412°</span><br /><em>LNG</em> <span ref={lngRef}>72.8101°</span></div>
          <div className="hud hud--tr"><em>LEADS FOUND</em><br /><strong ref={foundRef}>0000</strong></div>
          <div className="hud hud--bl"><em>ZOOM</em> <span ref={zoomRef}>1.0×</span></div>
          <div className="hud hud--br"><em>SOURCE</em> Google Maps<br /><em>STATUS</em> <b className="live">SCANNING</b></div>
          <i className="corner corner--tl" /><i className="corner corner--tr" /><i className="corner corner--bl" /><i className="corner corner--br" />
        </div>

        <div className="hero__title">
          <HawkMark className="hero__mark" />
          <p className="eyebrow">Search anything · get the contacts</p>
          <h1 aria-label="Pinhawk">
            {TITLE.map((c, i) => (
              <span key={i} style={{ ["--i" as string]: i }} aria-hidden="true">{c}</span>
            ))}
          </h1>
          <p className="hero__lede">Type what you want to find on Google Maps.<br />Get names, phones, addresses and websites, ready to use.</p>
          <div className="hero__cta">
            <a className="btn btn--primary" href="#demo">Watch it work</a>
            <a className="btn btn--ghost" href="#start">Run it yourself</a>
          </div>
        </div>

        <div className="hero__line" aria-hidden="true"><span>Every pin<br />is a lead.</span></div>

        <div className="hero__scroll" aria-hidden="true"><i /> scroll</div>
      </div>
    </section>
  );
}
