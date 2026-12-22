<div align="center">

# Leadtrawl

**Search anything on Google Maps. Get contact-ready leads.**

Type `cafes in Mumbai`, `tourist spots in Goa` or `plumbers in Berlin`. Leadtrawl collects the name, phone, address, website, rating and coordinates of every place and exports them as CSV and Excel.

![Leadtrawl demo](docs/demo.gif)

*A real run. The full 80-second video is in [`landing/public/demo.mp4`](landing/public/demo.mp4).*

</div>

---

## What it does

- **Any search.** If you can search it on Google Maps, you can get the leads: any business type, any city, any country.
- **Live status.** Not a spinner: *looking → searching → found N → hunting X of N → done*. It tells you how many leads actually exist for the search, not just how many you asked for.
- **Never collects the same lead twice.** Leads are matched by their Google Maps listing and phone number across all your runs. Clear the memory any time.
- **Your columns, your headers.** Include or exclude columns, rename the headers, save presets such as *Outreach sheet*.
- **Filter and sort the results** (rating, has phone, has website, text search) before you download.
- **CSV + Excel in one ZIP.**
- **Yours to host.** Runs on your machine or your server. An optional access key keeps strangers out.

## Screenshots

| | |
|---|---|
| ![Search](docs/img/01-search.png) **1 · Type it**, with optional column choices | ![Live status](docs/img/02-live-status.png) **2 · Watch it hunt** |
| ![Results](docs/img/03-results.png) **3 · Your leads** | ![Filter and sort](docs/img/04-filter-sort.png) **4 · Filter and sort** |
| ![Any search](docs/img/05-any-search.png) **Any search works**: here, *tourist spots in Goa* | ![Export](docs/img/06-export.png) **5 · Your export** (the real file from the demo run) |

In the demo run, 10 cafes took 73 seconds at the default, deliberately polite pace (about 7 s per lead).

## Quick start

You need **Python 3.12+** (developed and tested on 3.14) and **Node 20+**.

```bash
git clone https://github.com/vaishnav1906/leadtrawl.git
cd leadtrawl

# 1 · backend
python -m venv .venv
.venv/bin/pip install -r requirements.txt            # Windows: .venv\Scripts\pip
.venv/bin/playwright install chromium                # Windows: .venv\Scripts\playwright
.venv/bin/uvicorn backend.main:app --port 8000       # Windows: .venv\Scripts\uvicorn

# 2 · web app (second terminal)
cd frontend
npm install
npm run dev                                          # → http://localhost:3002
```

Open <http://localhost:3002>, type a search, press **Find leads**.

### Command line only

```bash
.venv/bin/python main.py "cafes in Mumbai" --max 20
# → output/RAPID_LEADS/latest/latest_rapid_leads.csv and .xlsx
```

### Docker

```bash
cp .env.example .env        # set LEADTRAWL_ACCESS_KEY first
docker compose up --build   # → http://localhost:3002
```

> The compose file passes `docker compose config` but has **not been run end to end**, so treat it as a starting point.

## Configuration

Copy `.env.example` to `.env` (the backend reads it).

| Variable | Default | Purpose |
|---|---|---|
| `LEADTRAWL_ACCESS_KEY` | *(empty = open)* | When set, every API request needs this key. The web app asks for it once and remembers it. **Set it before exposing the server.** |
| `ALLOWED_ORIGINS` | local dev origins | Origins allowed to call the API directly. Required when `ENVIRONMENT` is not `development`. |
| `LEADTRAWL_LOCALE` / `LEADTRAWL_TIMEZONE` | `en-US` / `Asia/Kolkata` | Browser locale and timezone presented to Google Maps. |
| `MAX_CONCURRENT_JOBS` | `1` | Searches that may run at once (each launches its own browser). |
| `OUTPUT_RETENTION_DAYS` | `7` | How long finished jobs are kept. |

Frontend (optional, see `frontend/.env.example`): `LEADTRAWL_BACKEND_URL` (where `/api` is proxied, default `http://localhost:8000`).

## How it works

```
 Browser ──► Next.js app (:3002) ──/api──► FastAPI (:8000) ──► job runner
                                                              │ one subprocess per search
                                                              ▼
                                         main.py → Playwright (Chromium) → Google Maps
                                                              │
                                  scroll results → open each listing → extract fields
                                                              ▼
                                       CSV + XLSX in backend/data/outputs/<job>/RAPID_LEADS
```

- **Jobs** are rows in a small SQLite database. Each search runs as an isolated subprocess with its own output folder and log; the UI polls the log for the live status.
- **Status stages** are derived from the log: *queued → looking → searching → found → hunting → wrapping up*.
- **"Skip leads I've already extracted"**: the pipeline records every collected lead (Maps place id + phone number) in `backend/data/seen_leads.db` and, when the box is ticked, skips known ones before opening them.
- **Columns** come from a fixed catalogue (`name, phone, address, category, rating, reviews, website, maps_url, latitude, longitude, extracted_at`). You choose and rename; you cannot invent columns.

### API

| Endpoint | |
|---|---|
| `GET /api/health` · `GET /api/auth/status` | liveness · does the server want a key? |
| `POST /api/jobs/start` | `{search_query, max_leads (1–500), column_mode, columns, column_names, skip_seen}` |
| `GET /api/jobs` · `GET /api/jobs/{id}` | list · detail (with live `progress`) |
| `GET /api/jobs/{id}/leads` · `/logs` · `/download` | parsed leads · log tail · ZIP (CSV + XLSX) |
| `POST /api/jobs/{id}/cancel` · `DELETE /api/jobs/{id}` | cancel · delete |
| `GET /api/export-columns` | the column catalogue |
| `GET` / `DELETE /api/seen-leads` | size of the "already extracted" memory · clear it |

Interactive docs: <http://localhost:8000/api/docs>. With an access key set, send it as `X-Access-Key` (or `?key=` for plain links such as the download).

## Tests

```bash
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m pytest tests -q          # 58 tests
cd frontend && npx tsc --noEmit
```

## The landing page

`landing/` is a separate scroll-driven site (Vite + React + TypeScript): a radar sweeping a map, pinned scenes, the real demo video and a real export.

```bash
cd landing && npm install && npm run dev      # → http://localhost:5173
```

Deploy it on **Vercel**: import the repository and set **Root Directory** to `landing`. The GitHub link in the nav comes from `REPO` in `landing/src/components/Nav.tsx`.

## Project layout

```
main.py                  CLI entry point
app/
  retrieval/scraper.py   Google Maps scraper (Playwright)
  pipeline/              the Rapid pipeline
  exporters/             CSV / XLSX writers, column selection
  models/                MapsListing
  utils/seen_leads.py    "already extracted" memory
backend/                 FastAPI: jobs API, runner, storage, access key
frontend/                Next.js web app
landing/                 scroll-driven landing page
tests/                   pytest suite
```

## Good to know

- **It scrapes a web page.** If Google changes the Maps layout the selectors in `app/retrieval/scraper.py` may need updating.
- **Data quality is whatever the listing contains.** Many places have no website, and phone numbers are as the owner entered them. Nothing is verified.
- **Pace.** Delays between listings are intentionally human-like (see `config/__init__.py`). Going faster risks being blocked.

## Responsible use

Leadtrawl reads publicly visible Google Maps listings. You are responsible for following Google's terms of service, your local privacy and anti-spam laws (for example GDPR, CAN-SPAM, TCPA, India's DPDP Act), and for how you use the data you collect. Don't use it to spam people.
