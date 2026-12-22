/** The Leadtrawl mark: a map pin with radar ripples. */
export default function Mark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="-48 -42 96 100" aria-hidden="true">
      <path d="M0 -34 C-17 -34 -28 -22 -28 -8 C-28 12 0 38 0 38 S28 12 28 -8 C28 -22 17 -34 0 -34Z" fill="currentColor" />
      <circle cx="0" cy="-10" r="9" fill="var(--bg)" />
      <ellipse cx="0" cy="46" rx="26" ry="7" fill="none" stroke="currentColor" strokeWidth="3" />
      <ellipse cx="0" cy="46" rx="42" ry="11" fill="none" stroke="currentColor" strokeWidth="2" opacity=".5" />
    </svg>
  );
}
