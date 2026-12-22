import { useScrollVar } from "../hooks/useScrollVar";

const A = ["cafes", "gyms", "tourist spots", "plumbers", "hotels", "bakeries", "salons", "ev chargers"];
const B = ["co-working", "pet shops", "wedding photographers", "bookstores", "florists", "pharmacies", "museums", "mechanics"];

function Row({ words, dir }: { words: string[]; dir: 1 | -1 }) {
  const list = [...words, ...words, ...words];
  return (
    <div className="marquee__row" data-dir={dir}>
      {list.map((w, i) => <span key={i}>{w}<i /></span>)}
    </div>
  );
}

/** Rows of search ideas that slide sideways as you scroll past. */
export default function Marquee() {
  const ref = useScrollVar<HTMLElement>();
  return (
    <section ref={ref} className="marquee" aria-label="Things people can search for">
      <Row words={A} dir={1} />
      <Row words={B} dir={-1} />
    </section>
  );
}
