# AQUASENSE · Snap it · Own it · Save every litre

> **A photo-first water leak & facilities fault logbook: snap the leak, it becomes someone's job, and the app counts the litres saved when it's fixed.** Plus a **Leak Detective** for the invisible case — *"bill is high, but can't find where the pipe leaks."*

Solo builder submission by **Team `6ix7even`** (`@idrisharis12` — Blakie / Idris Haris) for the **ILMUcode: Jom Bina Hackathon 2026** organized by **YTL AI Labs** (`Track: ILMUcode`).

- **Live Web App (GitHub Pages):** [https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/](https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/)
- **Preloaded Household Case (BM):** [https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/?case=umi&lang=bm](https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/?case=umi&lang=bm)
- **2-Minute Demo Video (1080p MP4, `1:55`, transitions + word-highlighted subtitles):** [docs/demo/aquasense-demo.mp4](docs/demo/aquasense-demo.mp4) · [SRT](docs/demo/aquasense-demo.srt) · [VTT](docs/demo/aquasense-demo.vtt) · [Submission Package](docs/demo/SUBMISSION_PACKAGE.md)
- **Interactive Architecture Workflow:** [docs/demo/aquasense-workflow.html](docs/demo/aquasense-workflow.html)
- **One real user's story & Phase 3 proof:** [docs/proof/REAL_USER_PROOF.md](docs/proof/REAL_USER_PROOF.md)
- **Project plan & brainstorm:** [docs/AQUASENSE_PLAN.md](docs/AQUASENSE_PLAN.md)

![AQUASENSE live demo preview](docs/demo/aquasense-preview.gif)

---

## The problem it solves

At home, in a shop, hostel or surau, water leaks are reported where work goes to die — the WhatsApp group:

- "paip dapur bocor" gets a 🙏 and nothing else.
- Nobody owns the fix. The owner assumes someone else called the plumber.
- A dripping tap is invisible damage: ~30 litres a day, quietly, for months — and when the bill jumps, **nobody can find where it leaks.**

AQUASENSE replaces that with a **10-second report loop with ownership, a scoreboard, and a self-diagnosis flow**.

## How it works

### The logbook (core loop)

1. **Report (10s):** snap a photo (live camera or file), pick fault type (`Tap / Pipe / Toilet Cistern / Meter / Other`), severity (`Drip / Trickling / Running / Gushing`), and spot. Photo is compressed and stays in the browser.
2. **Own it:** the ticket gets an owner from the site roster and a status: `New → Acknowledged → In Progress → Blocked → Fixed`.
3. **See it at a glance:** board shows open vs blocked, overdue highlighting (48h with no movement), escalation for blocked > 3 days, and per-ticket history.
4. **The water hook — the twist:** every open ticket shows an **estimated litres-wasted counter climbing live**, priced in **ringgit at the real Air Selangor tariff**. Fix it, and the litres are **banked into a Litres Saved scoreboard**.
5. **Bilingual & portable:** one-tap **`🇲🇾 BM / 🇬🇧 EN`** toggle for Malaysian households plus **`📤 Export / 📥 Import JSON`** session backup inside `⚙️ Roster` so a logbook can move across family phones without a backend.

### 🔍 Leak Detective — "bil air tinggi, tapi x dapat detect kat mane kebocoran"

When the bill jumps but nothing drips visibly:

1. **Compare bills:** enter last two months' m³ — suspicious jumps get flagged, with a bill estimate at the SPAN-approved Air Selangor tariff (RM0.65 / RM1.62 / RM3.51 per m³).
2. **Meter test (Air Selangor's official DIY method):** close everything, keep the main open, read the meter, wait, read again. The app computes the leak rate in L/day and ringgit/month, and tells you which side of the meter it's on.
3. **Toilet dye test:** food colouring settles the cistern question.
4. **One tap:** the finding becomes a tracked ticket on the board.
5. **Contractor playbook:** what a plumber physically does to pinpoint a hidden leak — acoustic listening, correlation, moisture/thermal scanning, meter-timing confirmation — and who fixes it (Air Selangor vs SPAN-registered plumber).

### 🇲🇾 Live national data

The detective panel fetches the official **SPAN · NRES · DOSM water consumption** dataset live from `api.data.gov.my` (no key, cached 24h, graceful offline fallback) — Malaysia and Selangor domestic demand in ML/day, so users see their leak against the national picture.

## Stack & credits

| Component | Purpose | License / Source |
| :--- | :--- | :--- |
| **ILMUcode** (YTL AI Labs) | Primary AI coding platform for Build Week (T&C §9.4) | YTL AI Labs |
| **Vite** | Build tool & dev server | MIT |
| Vanilla JS, Web APIs (`getUserMedia`, Canvas, `localStorage`) | Camera capture, image compression, persistence | Browser built-ins |
| **data.gov.my** water consumption API | Live national domestic water demand figures (SPAN · NRES · DOSM) | Open data, no auth |
| **Air Selangor tariff & DIY leak-check guidance** | RM block-tariff math (SPAN-approved, eff. 1 Sep 2025), meter/dye test methods, responsibility split | Air Selangor / SPAN |
| Leak-rate figures (drip ≈ 30 L/day, running cistern 100–400 L/day…) | Water-waste estimates, cited in-app as estimates | Public utility "fix a leak" tables (EPA / Sydney Water class) |

All RM figures are estimates at the published tariff, labelled as such in-app; all litre figures are labelled estimates, never measurements.

## Privacy (T&C §16)

No accounts, no server, no analytics. Photos and tickets stay in this browser's `localStorage`. No health, financial, religious, or IC data. Real-user consent obtained before use; see submission proof.

## Run it

```bash
npm install
npm test        # 40 unit tests: water math, tariff, detective, i18n, session JSON & store
npm run dev     # Vite dev server
npm run build   # Production bundle into dist/ (deployed via GitHub Pages)
```

## Real User

> **One-line summary:** Built for my mother (**Umi**) at our Selangor family home after her monthly Air Selangor water bill jumped from `24 m³` to `38 m³` with no visible indoor drip — pairing Air Selangor's DIY meter leak test with an owned household leak logbook in Bahasa Melayu & English.

The original idea came from a real complaint — *"bil air tinggi tetapi x dapat detect kat mane kebocoran paip di rumah berlaku"* (high water bill, can't find where the pipe leaks). Full Phase 3 walkthrough, importable household session JSON ([umi-household-session.json](docs/proof/umi-household-session.json)), UX friction fixes, and mobile screenshots are archived in [docs/proof/REAL_USER_PROOF.md](docs/proof/REAL_USER_PROOF.md).
