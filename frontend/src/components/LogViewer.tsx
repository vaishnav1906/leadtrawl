"use client";

import { useEffect, useRef, useState } from "react";

interface Props {
  lines: string[];
  isLive: boolean;
  maxHeight?: string;
}

function lineClass(line: string): string {
  if (!line.trim())                                          return "opacity-20";
  if (/[=\-]{3,}/.test(line))                               return "text-slate-600";
  if (/❌|ERROR|permanently failed/i.test(line))        return "text-red-400";
  if (/⚠️|Warning|warn|retry|Retry/i.test(line))  return "text-yellow-400";
  if (/✅|VERIFIED|complete|saved|accepted/i.test(line)) return "text-emerald-400";
  if (/\[(\d+)\/(\d+)\]/.test(line))                        return "text-amber-300 font-medium";
  if (/🗺️|Maps query|Maps search|STAGE.*MAP/i.test(line)) return "text-sky-400";
  if (/MODE|STAGE|EXPORT COMPLETE/i.test(line))             return "text-cyan-300 font-semibold";
  if (/Cache hit|cache HIT/i.test(line))                    return "text-slate-500";
  return "text-green-300";
}

export default function LogViewer({ lines, isLive, maxHeight = "480px" }: Props) {
  const containerRef               = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [copyDone,   setCopyDone]   = useState(false);

  useEffect(() => {
    if (autoScroll && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [lines, autoScroll]);

  function handleScroll() {
    const el = containerRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    setAutoScroll(nearBottom);
  }

  function scrollToBottom() {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
    setAutoScroll(true);
  }

  async function copyLogs() {
    await navigator.clipboard.writeText(lines.join("\n"));
    setCopyDone(true);
    setTimeout(() => setCopyDone(false), 2000);
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.4)]">
      {/* Terminal toolbar */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-surface2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-red-500/70" />
          <span className="w-3 h-3 rounded-full bg-amber-500/70" />
          <span className="w-3 h-3 rounded-full bg-emerald-500/70" />
          <span className="ml-3 font-mono text-[11px] uppercase tracking-[0.16em] text-ink/55">Pipeline Log</span>
        </div>
        <div className="flex items-center gap-3">
          {isLive && (
            <span className="flex items-center gap-1.5 font-mono text-[11px] text-lime font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-lime live-dot" />
              Live
            </span>
          )}
          <span className="text-xs text-slate-500">{lines.length} lines</span>
          <button
            onClick={copyLogs}
            className="text-xs text-slate-400 hover:text-slate-200 transition-colors px-2 py-0.5 rounded hover:bg-slate-700"
          >
            {copyDone ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      {/* Log body — wrapper is relative so jump button anchors here, not to outer (overflow-hidden) */}
      <div className="relative">
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="log-terminal overflow-y-auto bg-[#030909] font-mono text-xs leading-relaxed p-4 select-text"
          style={{ maxHeight }}
        >
          {lines.length === 0 ? (
            <span className="text-slate-600">
              {isLive ? "Waiting for pipeline output..." : "No log output available."}
            </span>
          ) : (
            lines.map((line, i) => (
              <div key={i} className={`whitespace-pre-wrap break-all ${lineClass(line)}`}>
                {line || " "}
              </div>
            ))
          )}
        </div>

        {!autoScroll && lines.length > 0 && (
          <div className="absolute bottom-4 right-4 z-10">
            <button
              onClick={scrollToBottom}
              className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-full border border-slate-600 shadow-lg transition-colors"
            >
              &#x2193; Jump to bottom
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
