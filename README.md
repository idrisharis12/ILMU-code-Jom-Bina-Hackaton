# BanjirSim 3D (MonsoonGuard MY) — ILMUcode: Jom Bina Hackathon 2026

> **Hyper-local 3D Malaysian monsoon flood, doorstep breach, and barrier defense simulator.**

Solo builder submission by **Team `6ix7even`** (`@idrisharis12` — Blakie / Idris Haris) for the **ILMUcode: Jom Bina Hackathon 2026** organized by **YTL AI Labs** (`Track: ILMUcode`).

- **Live Web App (GitHub Pages):** [https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/](https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/)
- **Who It Is For:** Malaysian households, campus safety teams, and local councils in flood-prone zones (e.g. Taman Sri Muda Shah Alam, Kajang, Kampung Baru, Rantau Panjang, APU Bukit Jalil) who need actionable doorstep breach thresholds, sandbag/floodgate specs, electrical cutoff heights, and high-ground evacuation vectors instead of raw 2D rainfall alerts.
- **Built With:** **ILMUcode** (`Section 8.2`), Three.js, Vite, and live Malaysian open data APIs (see [Third-Party Credits](#third-party-components--credits-section-94)).

---

## What It Does

1. **Real 7×7 Copernicus DEM 3D Terrain & Live Malaysian Data:**
   - Search any Malaysian address or postcode (`Nominatim`) or pin your GPS to fetch a live **49-point (7×7) elevation grid** (`Open-Meteo Elevation API`), **live METMalaysia weather warnings** (`api.data.gov.my/weather/warning/`), and **72-hour rainfall + GloFAS river discharge** (`Open-Meteo Forecast & Flood API`).
2. **Doorstep Breach Mode (Calibrated to a Real House):**
   - Adjust your real car porch step (`cm`), front doorstep (`cm`), ground-floor wall sockets / DB height (`cm`), and gate width (`m`), then drag the vertical **JPS Flood Staff Gauge (`0.00 m – +2.50 m`)** to watch water fill the roadside `longkang`, flood the porch, and trigger exact defense outputs:
   - **Auto-calculated Sandbag Pyramid / Modular Aluminum Floodgate Spec** (rendered in 3D across the front gate) with bag counts, polythene sheeting length, `RM` cost estimate, and a hard **0.90 m hydrostatic safety ceiling** that switches to **Mandatory PPS Evacuation**.
   - **High-Ground & PPS Escape Vector** computed from the real 7×7 DEM grid with glowing 3D evacuation beacon & route arc.
   - **1-Tap WhatsApp Preparedness Card (`BM` / `EN`)** & **Downloadable PNG Card** for family sharing.
3. **Campus Flood Drill & Council Triage Modes:**
   - **Campus Drill:** Models ground-floor lab/lift cutoffs and elevated Level 3+ evacuation routing (preset: APU Bukit Jalil).
   - **Council Triage (`MBSA` / `MBPJ`):** Adds a `longkang` silt-blockage surcharge slider (`0%–100%`) to count breached neighborhood blocks and calculate municipal sandbag pallet dispatches.
4. **Historical Benchmark & A/B Comprehension Timer:**
   - Built-in **Taman Sri Muda (Dec 18–19, 2021)** stage validation table + interactive 2D text alert vs. 3D slider comprehension timer.
5. **Hi3D `.glb` Ready Asset Adapter:**
   - Uses clean procedural Malaysian terrace/campus/sandbag/floodgate 3D geometry today via [src/scene/assetAdapter.js](src/scene/assetAdapter.js), with `GLTFLoader` + `HI3D_ASSET_MANIFEST` ready to drop in Hi3D `.glb` assets later without changing simulation logic.

---

## Quick Start (Local Development)

```bash
npm install
npm test        # Runs Node built-in unit tests for flood physics & sandbag BOM
npm run dev     # Starts Vite dev server
npm run build   # Builds production bundle into dist/
```

---

## Privacy & T&Cs Compliance (`Section 16`)

- **Zero sensitive personal data collected (`Section 16.2`):** No health, financial account, religious, or identity card (IC) data is ever requested or stored. House step calibrations live solely in browser `localStorage`.
- **Real User Consent (`Section 16.1`):** Prior agreement is collected before any Real User tests the app or appears in submission proof (templates in [docs/TERMS_AND_CONDITIONS.md](docs/TERMS_AND_CONDITIONS.md)).

## Third-Party Components & Credits (`Section 9.4`)

| Component | Purpose | License / Source |
| :--- | :--- | :--- |
| **ILMUcode** | Primary AI coding platform for Build Week | YTL AI Labs |
| **Three.js** (`three`) | Interactive 3D WebGL terrain, water volume, buildings, and barrier rendering | MIT License |
| **Vite** (`vite`) | Frontend build tool and dev server | MIT License |
| **METMalaysia Weather Warnings API** | Live official Malaysian weather advisories (`EN` / `BM`) | Open Data via `api.data.gov.my` |
| **Open-Meteo Elevation, Forecast & GloFAS Flood APIs** | 7×7 Copernicus DEM elevation grid, 72h rainfall, and river discharge (`m³/s`) | CC BY 4.0 / Open-Meteo |
| **OpenStreetMap Nominatim** | Malaysian address and postcode geocoding | ODbL / OpenStreetMap Contributors |
| **Pasar API** (`pasarapi.xyz`) | Malaysian open-data API discovery & endpoint freshness audit | Community Directory |

---

## Submission Deliverables (Due Tue, 8 Dec 2026 · 11:59 AM MYT)

- [x] **Work Link (Live URL):** [https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/](https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/) *(deployed via GitHub Actions Pages; stays online through 14 Dec & Finals Day)*
- [x] **GitHub Repository:** Public repo with clean Build Week commits (`1 Dec – 8 Dec 11:59 AM MYT`)
- [ ] **Real User Proof (`30%`):** Onboard 18+ Real User (with prior consent), capture screenshot/quote/screen recording in `docs/proof/`
- [ ] **Demo Video (Max 2 Minutes, `10%`):** Record clear end-to-end walkthrough before 8 Dec, 11:59 AM MYT

## Workspace Docs

- [docs/TERMS_AND_CONDITIONS.md](docs/TERMS_AND_CONDITIONS.md) — Official Terms of Competition summary, compliance checklist & consent templates ([Raw PDF](docs/reference/ILMUcode-Jom-Bina-Terms-of-Competition.pdf))
- [docs/HACKATHON_BRIEF.md](docs/HACKATHON_BRIEF.md) — Official brief, Discord announcements & rubric weights
- [docs/IDEATION.md](docs/IDEATION.md) — Locked **BanjirSim 3D** concept & PDPA guardrails
- [docs/TASKS.md](docs/TASKS.md) — 7-day solo sprint board synced with GitHub Issues `#1`–`#4`
