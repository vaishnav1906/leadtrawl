import type { JobStatus } from "@/lib/api";

const STATUS: Record<JobStatus, { label: string; classes: string; dot: string; pulse?: boolean }> = {
  pending:   { label: "Queued",    classes: "bg-amber-50 text-amber-700 border-amber-200",      dot: "bg-amber-400" },
  running:   { label: "Running",   classes: "bg-blue-50 text-blue-700 border-blue-200",          dot: "bg-blue-500",  pulse: true },
  completed: { label: "Completed", classes: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  failed:    { label: "Failed",    classes: "bg-red-50 text-red-700 border-red-200",             dot: "bg-red-500" },
};

export function StatusBadge({ status }: { status: JobStatus }) {
  const cfg = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${cfg.classes}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot} ${cfg.pulse ? "animate-pulse" : ""}`} />
      {cfg.label}
    </span>
  );
}
