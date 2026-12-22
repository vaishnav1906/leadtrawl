/** Top-down hawk, the Pinhawk mark: swept, feathered wings and a fanned tail. */
export default function HawkMark({ className }: { className?: string }) {
  const half = "M0 -30 C4 -30 6 -26 6 -20 L6 -12 C22 -22 44 -24 64 -12 L52 -8 L58 2 L46 2 L48 12 L36 10 L32 20 L18 18 L12 30 L10 44 L0 54 Z";
  return (
    <svg className={className} viewBox="-70 -36 140 96" aria-hidden="true">
      <path d={half} fill="currentColor" />
      <path d={half} fill="currentColor" transform="scale(-1 1)" />
    </svg>
  );
}
