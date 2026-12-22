"use client";

import { useMemo } from "react";

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}

const MAX_PINS = 90;

/** A radar that fills with pins as leads are collected. Pure CSS, no canvas. */
export default function Radar({ count = 0, active = true, className = "" }: { count?: number; active?: boolean; className?: string }) {
  const pins = useMemo(() => {
    const r = seeded(31);
    return Array.from({ length: MAX_PINS }, () => {
      const ang = r() * Math.PI * 2;
      const dist = Math.sqrt(r()) * 44;
      return { x: 50 + Math.cos(ang) * dist, y: 50 + Math.sin(ang) * dist };
    });
  }, []);
  const shown = Math.max(0, Math.min(count, MAX_PINS));

  return (
    <div className={`radar2 ${active ? "" : "radar2--idle"} ${className}`} aria-hidden="true">
      <div className="radar2__rings" />
      <div className="radar2__cross" />
      <div className="radar2__sweep" />
      {pins.slice(0, shown).map((p, i) => (
        <div key={i} className="radar2__pin" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
          <i /><b />
        </div>
      ))}
    </div>
  );
}
