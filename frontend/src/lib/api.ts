/**
 * Typed API client for the Leadtrawl backend.
 *
 * Requests go to the same origin by default (Next rewrites /api/* to the backend).
 * Set NEXT_PUBLIC_API_URL to talk to a backend on another origin.
 */

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export type JobStatus = "pending" | "running" | "completed" | "failed";

export type ProgressStage =
  | "queued" | "looking" | "searching" | "found" | "hunting" | "wrapping_up";

/** Stage-based progress for a job while it is active. */
export interface JobProgress {
  stage: ProgressStage;
  message: string;
  percent: number;          // 0-100
  found: number | null;     // leads Google Maps actually returned
  collected: number;        // leads extracted so far
  skipped?: number;         // leads skipped because earlier jobs already extracted them
}

export interface Job {
  id: string;
  mode: "rapid";
  status: JobStatus;
  progress?: JobProgress;
  search_query: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  error_message: string | null;
  total_rows: number | null;
  processed_rows: number;
  /** How many leads the job collected. */
  lead_count: number;
  max_leads: number;
  has_output: boolean;
  /** Columns exported when the user customised them (null = standard set). */
  export_columns?: string[] | null;
  /** Renamed headers, {column_key: new header}; null when none. */
  export_renames?: Record<string, string> | null;
  custom_columns?: boolean;
  log_tail?: string[];
}

export type ColumnMode = "all" | "include" | "exclude";

export interface StartJobPayload {
  search_query: string;
  max_leads?: number;
  column_mode?: ColumnMode;
  columns?: string[];
  column_names?: Record<string, string>;   // {column_key: new header}
  skip_seen?: boolean;
}

export interface ExportColumn {
  key: string;
  label: string;
}

/** One collected lead. Keys are the standard column keys (name, phone, address, …). */
export type Lead = Record<string, string>;

// ── Access key ──────────────────────────────────────────────

const KEY_STORAGE = "leadtrawl.accessKey";

export function getAccessKey(): string {
  try { return window.localStorage.getItem(KEY_STORAGE) ?? ""; } catch { return ""; }
}
export function setAccessKey(key: string): void {
  try { window.localStorage.setItem(KEY_STORAGE, key); } catch { /* storage blocked */ }
}
export function clearAccessKey(): void {
  try { window.localStorage.removeItem(KEY_STORAGE); } catch { /* storage blocked */ }
}

/** fetch() that attaches the access key when one is stored. */
function apiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const key = getAccessKey();
  const headers = new Headers(init.headers);
  if (key) headers.set("X-Access-Key", key);
  return fetch(url, { ...init, headers });
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(typeof body.detail === "string" ? body.detail : `HTTP ${res.status}`);
  }
  return res.json();
}

// ── Health / auth ───────────────────────────────────────────

export async function checkHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE}/health`, { signal: AbortSignal.timeout(4000) });
    return res.ok;
  } catch {
    return false;
  }
}

/** Does the server want an access key, and is the stored one accepted? */
export async function getAuthStatus(): Promise<{ required: boolean; valid: boolean }> {
  const res = await apiFetch(`${BASE}/api/auth/status`);
  return handleResponse(res);
}

// ── Extraction history ("skip already-extracted") ───────────

export async function getSeenLeadCount(): Promise<number> {
  const res = await apiFetch(`${BASE}/api/seen-leads`);
  return (await handleResponse<{ count: number }>(res)).count;
}

export async function clearSeenLeads(): Promise<number> {
  const res = await apiFetch(`${BASE}/api/seen-leads`, { method: "DELETE" });
  return (await handleResponse<{ cleared: number }>(res)).cleared;
}

// ── Export columns ──────────────────────────────────────────

export async function getExportColumns(): Promise<ExportColumn[]> {
  const res = await apiFetch(`${BASE}/api/export-columns`);
  return (await handleResponse<{ columns: ExportColumn[] }>(res)).columns;
}

// ── Jobs ────────────────────────────────────────────────────

export async function startJob(payload: StartJobPayload): Promise<Job> {
  const res = await apiFetch(`${BASE}/api/jobs/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "rapid", ...payload }),
  });
  return handleResponse(res);
}

export async function listJobs(limit = 50): Promise<Job[]> {
  return handleResponse(await apiFetch(`${BASE}/api/jobs?limit=${limit}`));
}

export async function getJob(id: string, logLines = 0): Promise<Job> {
  return handleResponse(await apiFetch(`${BASE}/api/jobs/${id}?log_lines=${logLines}`));
}

export async function getJobLogs(id: string, tail = 100): Promise<{ lines: string[]; status: JobStatus }> {
  return handleResponse(await apiFetch(`${BASE}/api/jobs/${id}/logs?tail=${tail}`));
}

/** Plain link (the browser can't send headers), so the key rides along as ?key=. */
export function downloadUrl(id: string): string {
  const key = getAccessKey();
  return `${BASE}/api/jobs/${id}/download${key ? `?key=${encodeURIComponent(key)}` : ""}`;
}

export async function cancelJob(id: string): Promise<void> {
  await handleResponse(await apiFetch(`${BASE}/api/jobs/${id}/cancel`, { method: "POST" }));
}

export async function deleteJob(id: string): Promise<void> {
  await handleResponse(await apiFetch(`${BASE}/api/jobs/${id}`, { method: "DELETE" }));
}

/**
 * The job's leads. If the user renamed export headers, they are mapped back to the
 * standard keys so the cards and filters keep working.
 */
export async function getJobLeads(
  id: string,
  renames?: Record<string, string> | null,
  limit = 500,
): Promise<{ leads: Lead[]; total: number }> {
  const data = await handleResponse<{ leads: Lead[]; total: number }>(
    await apiFetch(`${BASE}/api/jobs/${id}/leads?limit=${limit}`),
  );
  if (renames && Object.keys(renames).length > 0) {
    data.leads = data.leads.map(row => {
      const out: Lead = { ...row };
      for (const [key, header] of Object.entries(renames)) {
        if (header in row) out[key] = row[header];
      }
      return out;
    });
  }
  return data;
}
