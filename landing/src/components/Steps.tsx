import { useEffect } from "react";
import { onProgress, useScrollVar } from "../hooks/useScrollVar";

const STEPS = [
  { n: "01", title: "Type it.", img: "form", body: "Any search you would make on Google Maps: “cafes in Mumbai”, “tourist spots in Goa”, “plumbers in Berlin”. Pick how many leads and which columns to keep." },
  { n: "02", title: "Watch it hunt.", img: "status-hunting", body: "A live status says what is happening: looking, searching, found, hunting. Leads you already extracted in earlier runs are skipped." },
  { n: "03", title: "Slice it.", img: "filters", body: "Filter by rating, phone or website. Search inside the results, sort them, and open any place on Google Maps." },
  { n: "04", title: "Take it.", img: "results-top", body: "One click gives you a ZIP with CSV and Excel, using the headers you chose." },
];

/** Pinned storyboard: the step list advances while real screenshots cross-fade. */
export default function Steps() {
  const ref = useScrollVar<HTMLElement>();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return onProgress(el, p => { el.dataset.i = String(Math.min(STEPS.length - 1, Math.floor(p * STEPS.length))); });
  }, [ref]);

  return (
    <section ref={ref} className="steps" id="how" data-i="0">
      <div className="steps__pin">
        <div className="steps__left">
          <p className="eyebrow">How it works</p>
          <h2 className="h2">Four moves.<br />No setup tour.</h2>
          <ol className="steplist">
            {STEPS.map(s => (
              <li key={s.n} className="step">
                <span className="step__n">{s.n}</span>
                <div><h3>{s.title}</h3><p>{s.body}</p></div>
              </li>
            ))}
          </ol>
          <div className="steps__rail" aria-hidden="true"><i /></div>
        </div>
        <div className="steps__right">
          <div className="frame">
            <div className="frame__bar"><i /><i /><i /><span>localhost:3002</span></div>
            <div className="frame__body">
              {STEPS.map((s, i) => (
                <img key={s.img} className="shot" src={`/shots/${s.img}.webp`} alt={`Leadtrawl screenshot: ${s.title}`} loading={i ? "lazy" : "eager"} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
