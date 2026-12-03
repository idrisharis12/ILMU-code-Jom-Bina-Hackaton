# BanjirFlow (BanjirSim 3D) · Selangor & KL Flood Basins in 3D

> **Hyper-local 3D & 2D monsoon flood, river-corridor, and doorstep defense simulator — scoped to Selangor & Kuala Lumpur first, architected for all of Malaysia.**

Solo builder submission by **Team `6ix7even`** (`@idrisharis12` — Blakie / Idris Haris) for the **ILMUcode: Jom Bina Hackathon 2026** organized by **YTL AI Labs** (`Track: ILMUcode`).

- **Live Web App (GitHub Pages):** [https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/](https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/)
- **Visual & UX Inspiration:** Full-screen floating HUD, `3D | 2D` OpenFreeMap switcher, `Light / Tactical / Hacker` looks, camera shot cards, and 72-hour timeline scrubber inspired by [klflow.app](https://klflow.app/) (100% original code).
- **50-Improvement Roadmap:** See [docs/ROADMAP_50_IMPROVEMENTS.md](docs/ROADMAP_50_IMPROVEMENTS.md) for the full 50-item engineering & Malaysia-wide rollout plan.

---

## Selangor & KL Scope (Phase 1 of Malaysia Rollout)

- **Real Copernicus DEM Relief (`src/data/klangValleyDem.js`):** 3D topographic relief of Selangor, W.P. Kuala Lumpur & Putrajaya (`Port Klang 0 m` -> `Banjaran Titiwangsa 1,511 m`).
- **6 Real Klang Valley River Corridors:** `Sungai Klang`, `Sungai Gombak & Batu`, `SMART Storm Diversion (Modes 1–4)`, `Sungai Damansara`, `Sungai Langat & Jelok`, and `Sungai Kuyoh & Kerayong`.
- **12 Local Council (`PBT`) Hotspots:** `Taman Sri Muda (MBSA)`, `Masjid Jamek (DBKL)`, `Kampung Baru (DBKL)`, `APU Bukit Jalil (DBKL)`, `Bandar Kajang (MPKj)`, `Hulu Langat (MPKj)`, `TTDI Jaya / Subang (MBSA)`, `Meru Klang (MBDK)`, `Puchong IOI (MBSJ)`, `Dengkil (MPSepang)`, `Batu Caves (MPS)`, and `Ampang / Melawati (MPAJ)`.
- **Dual-Scale 3D Engine (`src/scene/valleyScene.js` & `src/scene/assetAdapter.js`):**
  - **Whole Valley / KL Core & SMART / Fly Sg. Klang:** Macro Selangor & KL 3D relief with animated downstream surge pulses, dynamic floodplain rise, and clickable PBT hotspots.
  - **Dive Doorstep:** Smoothly transitions into a 1:1 3D Malaysian terrace/campus block with recessed `longkang`, parked car, calibrated doorstep & DB socket thresholds, dynamic 3D sandbag pyramid / aluminum floodgate, and high-ground evacuation arc (with `GLTFLoader` + `HI3D_ASSET_MANIFEST` ready for future Hi3D `.glb` drop-in assets).
- **2D Street Map (`src/scene/map2d.js`):** Lazy-loaded MapLibre GL JS + OpenFreeMap (`positron` / `dark`) showing all 6 river corridors and live flood halos.
- **3 Visual Looks & Bilingual (`EN | BM`):** `Light` (frosted clean panels + Bayer 4×4 pixel-dither gloss), `Tactical` (night-ops cyan HUD + live cursor `lat/lon · m ASL` reticle), and `Hacker` (green terminal HUD).

---

## Quick Start

```bash
npm install
npm test        # Runs Node built-in unit tests for flood physics, SMART modes & BOM
npm run dev     # Starts Vite dev server
npm run build   # Builds production bundle into dist/
```

---

## Privacy & Third-Party Credits (`Sections 9.4 & 16.2`)

- **Zero sensitive personal data collected (`Section 16.2`):** No health, financial account, religious, or IC data is collected; house step calibrations stay in browser `localStorage`.

| Component | Purpose | License / Source |
| :--- | :--- | :--- |
| **ILMUcode** | Primary AI coding platform for Build Week | YTL AI Labs |
| **Three.js** (`three`) | Interactive 3D WebGL valley relief, rivers, water volume, and doorstep diorama | MIT License |
| **MapLibre GL JS** (`4.7.1`) & **OpenFreeMap** | 2D Selangor & KL street map view (`positron` / `dark`) | BSD-3 / OpenStreetMap ODbL |
| **Vite** (`vite`) | Frontend build tool and dev server | MIT License |
| **METMalaysia Weather Warnings API** | Live official Malaysian weather advisories (`EN` / `BM`) | Open Data via `api.data.gov.my` |
| **Open-Meteo Elevation, Forecast & GloFAS Flood APIs** | Copernicus DEM terrain, 72h rainfall, and river discharge (`m³/s`) | CC BY 4.0 / Open-Meteo |
| **OpenStreetMap Nominatim** | Selangor & KL address/postcode geocoding | ODbL / OpenStreetMap Contributors |
| **Pasar API** (`pasarapi.xyz`) | Malaysian open-data API discovery & endpoint freshness audit | Community Directory |

## Workspace Docs

- [docs/ROADMAP_50_IMPROVEMENTS.md](docs/ROADMAP_50_IMPROVEMENTS.md) — 50 concrete improvements from Selangor & KL to all 16 Malaysian states
- [docs/TERMS_AND_CONDITIONS.md](docs/TERMS_AND_CONDITIONS.md) — Official Terms of Competition summary & Real-User consent templates ([Raw PDF](docs/reference/ILMUcode-Jom-Bina-Terms-of-Competition.pdf))
- [docs/HACKATHON_BRIEF.md](docs/HACKATHON_BRIEF.md) · [docs/IDEATION.md](docs/IDEATION.md) · [docs/TASKS.md](docs/TASKS.md)
