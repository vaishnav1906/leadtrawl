import { useMemo } from "react";

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A wobbly closed contour line around (cx, cy). */
function contour(cx: number, cy: number, r: number, seed: number, wob: number) {
  const N = 96;
  let d = "";
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const n = Math.sin(a * 2 + seed) * 0.5 + Math.sin(a * 3 + seed * 1.7) * 0.3 + Math.sin(a * 5 + seed * 0.6) * 0.2;
    const rr = r * (1 + wob * n);
    d += `${i ? "L" : "M"}${(cx + Math.cos(a) * rr * 1.3).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`;
  }
  return d + "Z";
}

const W = 1600;
const H = 1000;

/** Procedural topographic map: contours, graticule and street network, in three depth layers. */
export default function MapField() {
  const { contours, streets, roads } = useMemo(() => {
    const r = rng(5);
    const clusters = [
      { x: 360, y: 320, rings: 11, seed: 1.3 },
      { x: 1190, y: 650, rings: 12, seed: 4.1 },
      { x: 780, y: 900, rings: 8, seed: 7.7 },
      { x: 1340, y: 180, rings: 8, seed: 2.2 },
      { x: 120, y: 820, rings: 7, seed: 5.5 },
    ];
    const contours: { d: string; major: boolean }[] = [];
    for (const c of clusters) {
      for (let k = 1; k <= c.rings; k++) {
        contours.push({ d: contour(c.x, c.y, 34 + k * 36, c.seed + k * 0.28, 0.1 + k * 0.012), major: k % 4 === 0 });
      }
    }
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    const streets: string[] = [];
    for (let i = 0; i < 90; i++) {
      let x = r() * W, y = r() * H;
      let d = `M${x.toFixed(0)} ${y.toFixed(0)}`;
      let k = Math.floor(r() * 8);
      const steps = 6 + Math.floor(r() * 9);
      for (let s = 0; s < steps; s++) {
        if (r() > 0.55) k = (k + (r() > 0.5 ? 1 : 7)) % 8;
        const len = 40 + r() * 120;
        x += dirs[k][0] * len; y += dirs[k][1] * len;
        d += `L${x.toFixed(0)} ${y.toFixed(0)}`;
      }
      streets.push(d);
    }
    const roads: string[] = [];
    for (let i = 0; i < 7; i++) {
      const y0 = 80 + r() * (H - 160), y1 = 80 + r() * (H - 160);
      roads.push(`M-40 ${y0.toFixed(0)} C ${W * 0.3} ${(y0 + r() * 300 - 150).toFixed(0)}, ${W * 0.65} ${(y1 + r() * 300 - 150).toFixed(0)}, ${W + 40} ${y1.toFixed(0)}`);
    }
    return { contours, streets, roads };
  }, []);

  const grid = useMemo(() => {
    const lines: string[] = [];
    for (let x = 0; x <= W; x += 100) lines.push(`M${x} 0V${H}`);
    for (let y = 0; y <= H; y += 100) lines.push(`M0 ${y}H${W}`);
    return lines.join("");
  }, []);

  const svg = (cls: string, children: React.ReactNode) => (
    <svg className={`map__layer ${cls}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {children}
    </svg>
  );

  return (
    <div className="map" aria-hidden="true">
      {svg("map__layer--contours", (
        <g fill="none" strokeLinejoin="round">
          {contours.map((c, i) => (
            <path key={i} d={c.d} className={c.major ? "c-major" : "c-minor"} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
      ))}
      {svg("map__layer--grid", <path d={grid} fill="none" className="c-grid" vectorEffect="non-scaling-stroke" />)}
      {svg("map__layer--streets", (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {streets.map((d, i) => <path key={i} d={d} className="c-street" vectorEffect="non-scaling-stroke" />)}
          {roads.map((d, i) => <path key={`r${i}`} d={d} className="c-road" vectorEffect="non-scaling-stroke" />)}
        </g>
      ))}
    </div>
  );
}
