# Future-Pop — Web Application

A Flask web application, served entirely from **one process**, built
**around** the original, unmodified `Future-Pop-2.0` Python project. The
original project is used as a read-only library: every population figure,
density, growth rate, prediction, and service count you see in the browser
is produced by the original `Governorate` / `Urban` / `Rural` / `Mixed` /
`Border` classes and their existing methods — nothing is recalculated or
invented in the web layer.

## 1. Running it

```bash
cd web_app
pip install -r requirements.txt
python backend/app.py
```

Then open:

```
http://127.0.0.1:5000/
```

That's it — one command, one server. Flask serves the API **and** the
frontend pages (HTML, CSS, JS) from the same process. No separate static
file server is needed.

## 2. Architecture

```
Browser
   |
   v
Flask (backend/app.py)
   |
   +------------------------------+
   |                               |
   v                               v
Frontend pages                 REST API
(backend/routes/pages.py        (backend/routes/*.py)
 -> frontend/templates/*.html         |
 -> frontend/static/{css,js})         v
                              backend/services/project_service.py
                                       |
                                       v
                        Original Python project (READ ONLY)
                        original_project/Future-Pop-2.0/
```

- `original_project/Future-Pop-2.0/` — the original project, exactly as
  uploaded. **Nothing in this folder is ever edited.**
- `backend/services/project_service.py` — the only place that imports the
  original classes. It adds the original project's folder to `sys.path`
  (so its own `from Governorate import Governorate`-style imports keep
  working unmodified), builds the governorate objects, runs their existing
  methods, and converts the results to plain dictionaries.
- `backend/routes/` — thin Flask blueprints:
  - `pages.py` renders the frontend HTML pages (Jinja templates).
  - `governorates.py`, `predictions.py`, `services.py` return JSON under
    `/api/...`.
- `frontend/templates/` — server-rendered HTML pages (Dashboard,
  Governorates, Governorate detail, Predictions, Services), sharing a
  common `base.html` layout with the sidebar navigation.
- `frontend/static/` — CSS and vanilla JS. No build step, no framework.
  Every `fetch()` call uses a relative path (e.g. `fetch('/api/governorates')`),
  since the frontend and API are now served from the same origin.

## 3. Pages

| Page | Route | Purpose |
|---|---|---|
| Dashboard | `/` | National totals, population-over-time chart, governorate-type breakdown, total predicted services |
| Governorates | `/governorates` | Search, filter by type, sort, and switch between card/table views of all governorates |
| Governorate detail | `/governorates/<name>` | Full history, density, growth rate, historical-vs-predicted population chart, services, prediction table |
| Predictions | `/predictions` | Pick any governorate, see its 2028/2030/2032 predicted growth rate and population |
| Services | `/services` | Pick any governorate, see required schools/hospitals/police/ambulances/fire stations, plus a top-10 comparison table |

## 4. API endpoints

All responses are JSON in the shape `{"success": true, "data": ...}` or
`{"success": false, "error": "..."}`.

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Basic health check |
| GET | `/api/dashboard` | National summary statistics |
| GET | `/api/governorates` | Summary list of all governorates |
| GET | `/api/governorates/<n>` | Full detail for one governorate (history, density, growth, classification, predictions, services, future services) |
| GET | `/api/predictions/<n>` | Population history, growth classification, and predictions only |
| GET | `/api/services/<n>` | Current (2026) and future (2028/2030/2032) required services only |

`<n>` accepts either the governorate name or its slug (lowercase,
spaces replaced with `-`), e.g. `Cairo`, `cairo`, or `North Sinai` /
`north-sinai`.

## 5. Dependencies

```
Flask==3.0.3
pandas==2.2.2
openpyxl==3.1.2
```

The frontend loads Chart.js from a CDN (`cdnjs.cloudflare.com`) and the
Manrope / IBM Plex Mono fonts from Google Fonts — no npm install required.
(Flask-Cors was removed: it's no longer needed now that the frontend and
API are served from the same origin.)

## 6. No database

The original project reads directly from `Unified_Form_Formatted.xlsx` on
every process start; the web app preserves that behavior rather than
introducing a database. Data is loaded once per backend process (cached in
memory) and re-derived from the same Excel file and the same original
classes/methods every time the server restarts.

## 7. Important — do not modify the original project

`original_project/Future-Pop-2.0/` must remain exactly as uploaded:

- Do not edit `Governorate.py`, `Urban.py`, `Rural.py`, `Mixed.py`,
  `Border.py`, or `Create.py`.
- Do not edit or replace `Unified_Form_Formatted.xlsx`.
- If the web layer ever needs something the original classes don't
  provide, extend it in `backend/services/project_service.py` (a wrapper
  outside the original project), never inside the original files.

## 8. Known data quirk (not something to "fix")

A few governorate names/types in the source spreadsheet have trailing
whitespace (e.g. `"Qalyubia "`, `"Mixed "`). This is part of the original
data and is preserved as-is; the backend only trims whitespace when
generating URL-safe slugs, not when displaying the original values.

## 9. Original project version

`original_project/Future-Pop-2.0/` currently matches the version you
supplied on 2026-08-16, including its newer methods:

- `Calc_Density_Classification()`, `Calc_Growth_Rate_Classification()`,
  `Calc_Risk_Analysis()` — categorize a governorate's latest density,
  growth rate, and combined risk (e.g. "Stable", "Growing", "Critical").
  Shown as colored badges on the Governorates list, Governorate detail,
  Predictions, and Dashboard pages.
- `Future_Service()` — per-predicted-year (2028/2030/2032) service
  counts (schools, hospitals, police, ambulances, fire stations), shown
  as a dedicated table on the Governorate detail and Services pages.

All of these are called from `project_service.py` in the same order
`Create.py` calls them, and the results are only converted to JSON —
nothing is recalculated.
