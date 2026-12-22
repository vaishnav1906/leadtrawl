type Color = "lime" | "teal" | "slate";

interface Props {
  label: string;
  value: number;
  color?: Color;
  subtitle?: string;
}

const VALUE: Record<Color, string> = { lime: "text-lime", teal: "text-teal", slate: "text-ink" };

export default function StatCard({ label, value, color = "lime", subtitle }: Props) {
  return (
    <div className="panel px-5 py-4">
      <div className={`font-mono text-4xl font-semibold tabular-nums leading-none ${VALUE[color]}`}>{value.toLocaleString()}</div>
      <div className="label mt-3 !text-ink/80">{label}</div>
      {subtitle && <div className="mt-1 text-xs text-ink/45">{subtitle}</div>}
    </div>
  );
}
