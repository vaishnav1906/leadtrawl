import { useEffect, useRef } from "react";

/**
 * Writes the scroll progress of a (tall, sticky-pinned) section into CSS variables on it,
 * without re-rendering React:
 *   --p  0 → 1 across the pinned distance (section height minus one viewport)
 *   --e  0 → 1 while the section's top travels from the viewport bottom to the viewport top
 * Also dispatches a `scrollvar` event so a component can react to thresholds.
 */
export function useScrollVar<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    let visible = true;

    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const total = r.height - vh;
      const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
      const e = Math.min(1, Math.max(0, 1 - r.top / vh));
      el.style.setProperty("--p", p.toFixed(4));
      el.style.setProperty("--e", e.toFixed(4));
      el.dispatchEvent(new CustomEvent("scrollvar", { detail: { p, e } }));
    };
    const schedule = () => {
      if (visible && !raf) raf = requestAnimationFrame(update);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) schedule();
      },
      { rootMargin: "50% 0px 50% 0px" },
    );
    io.observe(el);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();

    return () => {
      io.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(raf);
    };
  }, []);

  return ref;
}

/** Subscribe to the progress of a section without re-rendering React. */
export function onProgress(el: HTMLElement, fn: (p: number, e: number) => void): () => void {
  const handler = (ev: Event) => {
    const d = (ev as CustomEvent<{ p: number; e: number }>).detail;
    fn(d.p, d.e);
  };
  el.addEventListener("scrollvar", handler);
  return () => el.removeEventListener("scrollvar", handler);
}
