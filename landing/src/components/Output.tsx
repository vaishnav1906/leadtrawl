import { useEffect, useRef, useState } from "react";
import data from "../data/export.json";
import { useScrollVar } from "../hooks/useScrollVar";

function CountUp({ to, suffix = "" }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / 1400);
        setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return <span ref={ref}>{n}{suffix}</span>;
}

const host = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");

export default function Output() {
  const ref = useScrollVar<HTMLElement>();
  const cols = data.columns.filter(c => c !== "address");
  return (
    <section ref={ref} className="output" id="output">
      <div className="wrap">
        <p className="eyebrow">Real output</p>
        <h2 className="h2">This is what comes out.</h2>
        <p className="lede">The file below is a real export from the run in the demo: GPS and timestamp columns left out, <code>name</code> renamed to <code>Cafe name</code>.</p>

        <div className="stats">
          <div><strong><CountUp to={10} /></strong><span>leads</span></div>
          <div><strong><CountUp to={111} suffix="s" /></strong><span>to collect them</span></div>
          <div><strong><CountUp to={8} /></strong><span>columns, your choice</span></div>
          <div><strong>2</strong><span>files: CSV + Excel</span></div>
        </div>

        <div className="sheet" role="table" aria-label="Exported leads">
          <div className="sheet__bar"><b>latest_rapid_leads.xlsx</b><span>preview · real data</span></div>
          <div className="sheet__scroll">
            <table>
              <thead><tr><th />{cols.map(c => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>
                {data.rows.map((r, i) => (
                  <tr key={i} style={{ ["--r" as string]: i }}>
                    <td className="rn">{i + 1}</td>
                    {cols.map(c => {
                      const v = (r as Record<string, string>)[c] ?? "";
                      return <td key={c} className={c === "rating" ? "num" : ""}>{c === "website" ? host(v) : v}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
