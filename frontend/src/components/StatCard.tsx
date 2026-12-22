type Color = "emerald" | "amber" | "orange" | "red" | "blue" | "slate";

interface Props {
  label: string;
  value: number;
  color: Color;
  subtitle?: string;
}

const COLOR_MAP: Record<Color, { bg: string; value: string; label: string; border: string }> = {
  emerald: { bg: "bg-emerald-50", value: "text-emerald-700", label: "text-emerald-600", border: "border-emerald-100" },
  amber:   { bg: "bg-amber-50",   value: "text-amber-700",   label: "text-amber-600",   border: "border-amber-100" },
  orange:  { bg: "bg-orange-50",  value: "text-orange-700",  label: "text-orange-600",  border: "border-orange-100" },
  red:     { bg: "bg-red-50",     value: "text-red-700",     label: "text-red-600",     border: "border-red-100" },
  blue:    { bg: "bg-blue-50",    value: "text-blue-700",    label: "text-blue-600",    border: "border-blue-100" },
  slate:   { bg: "bg-slate-50",   value: "text-slate-700",   label: "text-slate-500",   border: "border-slate-200" },
};

export default function StatCard({ label, value, color, subtitle }: Props) {
  const c = COLOR_MAP[color];
  return (
    <div className={`${c.bg} border ${c.border} rounded-xl p-4 text-center`}>
      <div className={`text-3xl font-bold tabular-nums ${c.value}`}>{value.toLocaleString()}</div>
      <div className={`text-xs font-semibold mt-1 ${c.label}`}>{label}</div>
      {subtitle && <div className="text-xs text-slate-400 mt-0.5">{subtitle}</div>}
    </div>
  );
}
