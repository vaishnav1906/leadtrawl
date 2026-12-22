/**
 * Saved column choices ("presets"), kept in this browser's localStorage, per mode.
 * e.g. an "Outreach sheet" preset that keeps only name, phone and address.
 */

export interface ColumnPreset {
  mode: "include" | "exclude";
  selected: string[];
  names: Record<string, string>;
}

const KEY = "leadtrawl.columnPresets.v1";

type Store = Record<string, Record<string, ColumnPreset>>;   // jobMode -> presetName -> preset

function readStore(): Store {
  try {
    const raw = typeof window === "undefined" ? null : window.localStorage.getItem(KEY);
    const data = raw ? JSON.parse(raw) : {};
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

function writeStore(store: Store): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage full or blocked: presets just won't persist */
  }
}

export function listPresets(jobMode: string): Record<string, ColumnPreset> {
  return readStore()[jobMode] ?? {};
}

export function savePreset(jobMode: string, name: string, preset: ColumnPreset): void {
  const store = readStore();
  store[jobMode] = { ...(store[jobMode] ?? {}), [name]: preset };
  writeStore(store);
}

export function deletePreset(jobMode: string, name: string): void {
  const store = readStore();
  if (store[jobMode]) {
    delete store[jobMode][name];
    writeStore(store);
  }
}

/** Drop selections / renames for columns that don't exist in the current catalog. */
export function fitPreset(preset: ColumnPreset, keys: string[]): ColumnPreset {
  const ok = new Set(keys);
  return {
    mode: preset.mode,
    selected: preset.selected.filter(k => ok.has(k)),
    names: Object.fromEntries(Object.entries(preset.names).filter(([k]) => ok.has(k))),
  };
}
