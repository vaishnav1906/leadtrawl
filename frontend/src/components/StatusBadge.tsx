import type { JobStatus } from "@/lib/api";

const STATUS: Record<JobStatus, { label: string; cls: string; dot: string; pulse?: boolean }> = {
  pending:   { label: "Queued",    cls: "border-warn/35 bg-warn/10 text-warn",        dot: "bg-warn" },
  running:   { label: "Running",   cls: "border-cyan/35 bg-cyan/10 text-cyan",        dot: "bg-cyan", pulse: true },
  completed: { label: "Completed", cls: "border-lime/35 bg-lime/10 text-lime",        dot: "bg-lime" },
  failed:    { label: "Failed",    cls: "border-bad/40 bg-bad/10 text-bad",           dot: "bg-bad" },
};

export function StatusBadge({ status }: { status: JobStatus }) {
  const c = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] ${c.cls}`}>
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${c.dot} ${c.pulse ? "live-dot" : ""}`} />
      {c.label}
    </span>
  );
}
