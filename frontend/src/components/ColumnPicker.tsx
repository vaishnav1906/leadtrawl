"use client";

import { useEffect, useRef, useState } from "react";
import { getExportColumns, type ColumnMode, type ExportColumn } from "@/lib/api";
import { deletePreset, fitPreset, listPresets, savePreset, type ColumnPreset } from "@/lib/columnPresets";

export interface ColumnChoice {
  enabled: boolean;
  mode: Exclude<ColumnMode, "all">;
  /** Columns ticked: the ones to include (include mode) or drop (exclude mode). */
  selected: string[];
  /** Header the user typed per column key; empty / missing = keep the default. */
  names: Record<string, string>;
}

export const DEFAULT_COLUMN_CHOICE: ColumnChoice = { enabled: false, mode: "exclude", selected: [], names: {} };

const MAX_HEADER_LEN = 60;

/** Keys that end up in the file for this choice, in standard order. */
function exportedKeys(choice: ColumnChoice, keys: string[]): string[] {
  return choice.mode === "include"
    ? keys.filter(k => choice.selected.includes(k))
    : keys.filter(k => !choice.selected.includes(k));
}

/** Renames that actually apply: only exported columns, trimmed, different from the default header. */
export function effectiveNames(choice: ColumnChoice, keys: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of exportedKeys(choice, keys)) {
    const v = (choice.names[k] ?? "").trim();
    if (v && v !== k) out[k] = v;
  }
  return out;
}

/** Returns an error message for an invalid choice, or "" when it is fine to submit. */
export function validateColumnChoice(choice: ColumnChoice, keys: string[]): string {
  if (!choice.enabled || keys.length === 0) return "";
  const exported = exportedKeys(choice, keys);
  if (exported.length === 0) {
    return choice.mode === "include" ? "Tick at least one column to include" : "You can't exclude every column";
  }
  const names = effectiveNames(choice, keys);
  for (const [k, v] of Object.entries(names)) {
    if (v.length > MAX_HEADER_LEN) return `Name for "${k}" is too long (max ${MAX_HEADER_LEN})`;
    if (/^[=+\-@]/.test(v)) return `Name "${v}" can't start with = + - or @`;
  }
  const finals = exported.map(k => (names[k] ?? k).toLowerCase());
  const dup = finals.find((h, i) => finals.indexOf(h) !== i);
  if (dup) return `Two columns are both called "${dup}" — names must be unique`;
  return "";
}

/** True when the choice changes the file in any way (selection or renames). */
export function isCustomChoice(choice: ColumnChoice, keys: string[]): boolean {
  if (!choice.enabled) return false;
  return exportedKeys(choice, keys).length !== keys.length || Object.keys(effectiveNames(choice, keys)).length > 0;
}

interface Props {
  value: ColumnChoice;
  onChange: (next: ColumnChoice) => void;
  onColumnsLoaded?: (keys: string[]) => void;
}

const PRESET_SCOPE = "leads";

/**
 * Lets the user trim the export to the columns they care about and rename the headers.
 * Only columns the scraper really produces can be chosen.
 */
export default function ColumnPicker({ value, onChange, onColumnsLoaded }: Props) {
  const [columns, setColumns] = useState<ExportColumn[]>([]);
  const [loadError, setLoadError] = useState("");
  const [presets, setPresets] = useState<Record<string, ColumnPreset>>({});

  useEffect(() => { setPresets(listPresets(PRESET_SCOPE)); }, []);

  useEffect(() => {
    if (!value.enabled || columns.length > 0) return;
    let cancelled = false;
    getExportColumns()
      .then(cols => { if (!cancelled) { setColumns(cols); onColumnsLoaded?.(cols.map(c => c.key)); } })
      .catch(() => { if (!cancelled) setLoadError("Couldn't load the column list"); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value.enabled, columns.length]);

  const keys = columns.map(c => c.key);
  const isInclude = value.mode === "include";
  const error = validateColumnChoice(value, keys);

  function toggleColumn(key: string) {
    const selected = value.selected.includes(key)
      ? value.selected.filter(k => k !== key)
      : [...value.selected, key];
    onChange({ ...value, selected });
  }

  function setName(key: string, name: string) {
    onChange({ ...value, names: { ...value.names, [key]: name } });
  }

  // ── presets ────────────────────────────────────────────
  function applyPreset(name: string) {
    const preset = presets[name];
    if (!preset) return;
    const fit = fitPreset(preset, keys);
    onChange({ enabled: true, mode: fit.mode, selected: fit.selected, names: fit.names });
  }

  function saveCurrent() {
    const name = window.prompt("Name this column preset (e.g. “Outreach sheet”):")?.trim();
    if (!name) return;
    savePreset(PRESET_SCOPE, name, { mode: value.mode, selected: value.selected, names: effectiveNames(value, keys) });
    setPresets(listPresets(PRESET_SCOPE));
  }

  function removePreset(name: string) {
    if (!window.confirm(`Delete the preset “${name}”?`)) return;
    deletePreset(PRESET_SCOPE, name);
    setPresets(listPresets(PRESET_SCOPE));
  }

  const modeBtn = (active: boolean) =>
    `flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
      active ? "bg-lime text-[#04120a] shadow-sm" : "text-ink/55 hover:text-ink"
    }`;

  const presetNames = Object.keys(presets);

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03]">
      <label className="flex items-center gap-2 px-3 py-2.5 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={e => onChange({ ...value, enabled: e.target.checked })}
          className="rounded border-white/20 text-lime focus:ring-lime"
        />
        <span className="text-xs font-medium text-ink/80">Choose or rename export columns</span>
        <span className="text-xs text-ink/45">(optional)</span>
      </label>

      {value.enabled && (
        <div className="px-3 pb-3 space-y-2.5 border-t border-white/10 pt-2.5">
          {/* Presets */}
          <div className="flex items-center gap-1.5">
            <select
              value=""
              onChange={e => e.target.value && applyPreset(e.target.value)}
              disabled={presetNames.length === 0 || keys.length === 0}
              aria-label="Load a saved column preset"
              className="flex-1 min-w-0 text-xs border border-white/10 rounded-md px-2 py-1 bg-surface disabled:text-ink/25 disabled:bg-white/5"
            >
              <option value="">{presetNames.length ? "Load a saved preset…" : "No saved presets yet"}</option>
              {presetNames.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
            <button type="button" onClick={saveCurrent} disabled={keys.length === 0 || !!error}
              className="text-xs px-2 py-1 rounded-md border border-white/10 text-ink/70 hover:bg-white/10 disabled:text-ink/25 whitespace-nowrap">
              Save as preset
            </button>
          </div>
          {presetNames.length > 0 && (
            <div className="flex flex-wrap gap-1.5 -mt-1">
              {presetNames.map(n => (
                <span key={n} className="inline-flex items-center gap-1 text-[11px] bg-white/5 border border-white/10 rounded-full pl-2 pr-1 py-0.5 text-ink/55">
                  {n}
                  <button type="button" onClick={() => removePreset(n)} aria-label={`Delete preset ${n}`}
                    className="w-4 h-4 rounded-full hover:bg-white/15 text-ink/45 leading-none">×</button>
                </span>
              ))}
            </div>
          )}

          <div className="flex gap-1 p-0.5 bg-white/10 rounded-lg" role="radiogroup" aria-label="Column mode">
            <button type="button" role="radio" aria-checked={isInclude}
              className={modeBtn(isInclude)}
              onClick={() => onChange({ ...value, mode: "include", selected: [] })}>
              Include only ticked
            </button>
            <button type="button" role="radio" aria-checked={!isInclude}
              className={modeBtn(!isInclude)}
              onClick={() => onChange({ ...value, mode: "exclude", selected: [] })}>
              Exclude ticked
            </button>
          </div>

          {loadError ? (
            <p className="text-xs text-bad">{loadError}</p>
          ) : (
            <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
              <div className="grid grid-cols-[1fr_1.1fr] gap-2 text-[10px] uppercase tracking-wide text-ink/45 px-0.5 sticky top-0 bg-surface">
                <span>{isInclude ? "Include" : "Exclude"}</span>
                <span>Name in file</span>
              </div>
              {columns.map(col => {
                const ticked = value.selected.includes(col.key);
                const exported = isInclude ? ticked : !ticked;
                return (
                  <div key={col.key} className="grid grid-cols-[1fr_1.1fr] gap-2 items-center">
                    <label className="flex items-center gap-1.5 text-xs text-ink/70 cursor-pointer select-none min-w-0">
                      <input
                        type="checkbox"
                        checked={ticked}
                        onChange={() => toggleColumn(col.key)}
                        className={`rounded border-white/20 focus:ring-lime ${
                          isInclude ? "text-lime" : "text-bad"
                        }`}
                      />
                      <span title={col.key} className={`truncate ${!exported ? "line-through text-ink/45" : ""}`}>{col.label}</span>
                    </label>
                    <input
                      type="text"
                      value={value.names[col.key] ?? ""}
                      onChange={e => setName(col.key, e.target.value)}
                      disabled={!exported}
                      maxLength={MAX_HEADER_LEN}
                      placeholder={col.key}
                      aria-label={`Name in file for ${col.label}`}
                      className="w-full text-xs border border-white/10 rounded-md px-2 py-1 placeholder:text-ink/25 focus:outline-none focus:ring-1 focus:ring-lime disabled:bg-white/5 disabled:text-ink/25"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {error && <p className="text-xs text-bad">{error}</p>}
        </div>
      )}
    </div>
  );
}
