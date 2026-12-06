# AQUASENSE — Project Plan

> **Snap the leak → it becomes someone's job → the app counts the litres saved when it's fixed.**
>
> Photo-first water leak & facilities fault reporting with ownership, status tracking, and a live water-wastage counter. Team `6ix7even` (`@idrisharis12`), ILMUcode: Jom Bina Hackathon 2026.

---

## 1. Concept

A site-level leak logbook (home, shop, hostel, surau) that replaces the WhatsApp group where leak reports go to die:

- **Report in 10 seconds:** snap a photo, pick fault type + severity, done.
- **Ownership:** every ticket gets an owner from the site roster and a status. Nothing is unowned.
- **Visibility:** manager dashboard shows open vs blocked vs fixed at a glance; forgotten tickets go overdue in 48h; blocked tickets escalate after 3 days.
- **The water hook (creativity angle):** every open ticket counts estimated litres wasted, climbing live. Fixing it banks the amount into a **Litres Saved** scoreboard. Maintenance discipline meets water conservation in one number.

This is the `LeakOps` reframe of the original `AQUASENSE AI` idea (checked on APEXelerate, 70/100 originality): the leak-reporting core kept, usage monitoring and ML photo detection cut for the 3-day build window.

## 2. Judging Fit

| Criterion | Weight | How AQUASENSE earns it |
| :--- | :--- | :--- |
| Working Product | 40% | Fully client-side (Vite + vanilla JS + localStorage). No API keys, no backend, no uptime risk until 14 Dec. Complete loop demoable offline. |
| Real-World Usefulness | 30% | One device = one site logbook. Real user target: hostel warden / family home / relative's shop (see §5). |
| Creativity | 20% | Live litres-wasted counter per open ticket + litres-saved scoreboard. A ticket tracker that prices every open ticket in water. |
| Demo & Presentation | 10% | 2-min script: spot leak → snap → auto-assign → blocked → escalate → fixed → scoreboard. |

## 3. MVP Scope

### Core loop

1. **Intake:** camera capture (`getUserMedia`) or photo upload → quick-pick fault type (`Tap / Pipe / Toilet Cistern / Meter / Other`) → severity (`Drip / Trickling / Gushing`) → optional note + spot tag (`Kitchen / Toilet / Yard / …`).
2. **Ticket:** auto-created with id, owner (picked from site roster), created timestamp, status `New → Acknowledged → In Progress → Blocked → Fixed`.
3. **Dashboard:** status board, overdue highlighting (no status change in 48h), Blocked >3 days escalation row, per-ticket history trail.
4. **Water math:** estimated litres wasted = leak-rate (severity × type) × time open, ticking up live; on `Fixed`, banked into the Litres Saved scoreboard.

### Leak-rate assumptions (displayed as estimates, editable in-app)

| Severity | Fault type | Est. litres/day |
| :--- | :--- | :--- |
| Drip | Tap | ~30 L/day (1 drip/sec ≈ 11,000 L/yr) |
| Trickling | Tap / Pipe joint | ~100 L/day |
| Running | Toilet cistern | ~100–400 L/day |
| Gushing | Burst pipe | 500+ L/day |

Public utility figures (Sydney Water / EPA class); shown in-app as configurable estimates, never as measurements.

### Demo mode

Seed-data toggle (3–4 realistic tickets across all statuses, staggered dates) so judges see a lived-in board without a fresh device.

### Explicitly cut (honest scope)

- Water usage monitoring (no real meter data — would be fabricated).
- ML leak detection from photos (not in 3 days).
- Google Forms / WhatsApp group ingestion (pitch as the adoption story, not the build).
- Multi-user accounts / backend (static app; "one site, one logbook").

## 4. Stack & Compliance

- **Built with ILMUcode** as the primary tool (T&C §9.4); Vite, vanilla JS, Web APIs credited.
- Static build on **GitHub Pages** (existing repo workflow reused). No secrets in the repo.
- Privacy (§16): no personal data beyond first names in a local roster; photos stay in the browser (localStorage). No health, financial, religious, or IC data.
- Live URL stays up until **14 Dec 2026** (§9.2); Finals Day if Top 10.

## 5. Real User Plan (30% of score — blocking risk)

**Deadline: user identified by Sat 6 Dec, using the app by Sun 7 Dec.**

Candidate order:

1. **Hostel / college block** — you are inside the user group; wardens already drown in WhatsApp complaints.
2. **Family home / relative's shop** — leaking taps and running cisterns are near-universal in Malaysian homes.
3. **Surau / warung you know** — community space where maintenance issues die in the group chat.

Consent (§16) before first use: tell them it is for a hackathon and get clear agreement to appear in screenshots/video. Proof to collect: screenshots of their real tickets, a short quote, or a screen recording of their session.

## 6. Build Schedule

| Day | Ship |
| :--- | :--- |
| **Fri 5 Dec** | Reset repo for AQUASENSE (BanjirFlow moved to its own repo), scaffold, camera intake + ticket creation + localStorage persistence. |
| **Sat 6 Dec** | Dashboard, statuses, water math + live counters, demo seed data, deploy to Pages. Line up the real user. |
| **Sun 7 Dec** | Real user session, fixes from feedback, capture proof, record 2-minute demo video. |
| **Mon 8 Dec, 12:00 PM MYT** | Submit on hackathon.ilmu.ai: live link + GitHub repo (commits 1–7 Dec) + demo video + real-user proof. |

## 7. 2-Minute Demo Script (final — detective-led)

Shot list assumes screen recording + a phone where useful. Narration in plain English, warm not salesy. Judges score Working 40% — every second shows the real app doing real work.

### 0:00–0:15 · The real problem (hook)

**Screen:** the WhatsApp message from the real user, full-screen:
> *"bil air tinggi tetapi x dapat detect kat mane kebocoran paip di rumah berlaku"*

**Say:** "This is my mother. Her water bill jumped, and nobody could find where the pipe was leaking. Every house in Malaysia has this problem — leaks reported in a WhatsApp group, and nobody owns the fix."

### 0:15–0:50 · Leak Detective (the headline)

**Screen:** open the app → tap **🔍 Bill high?**

1. Type last month `38`, previous `24` → **🚨 SUSPICIOUS** verdict appears, with the bill estimate (RM47.83, real Air Selangor tariff).
2. Meter test: enter readings `1000 → 1003`, 60 minutes → **LEAK FOUND — 72 L/day, ≈RM3.50/mo, your side of the meter.**
3. Tap **📋 Log this leak as a tracked ticket** → the ticket appears on the board.

**Say:** "AQUASENSE finds the leak first. It compares bills at the real SPAN tariff, walks my mum through Air Selangor's official meter test, prices the leak in ringgit, and logs it as a tracked ticket in one tap."

### 0:50–1:25 · The logbook (the daily loop)

**Screen:** back on the board (demo seed loaded):

1. Show the board: statuses, overdue 48h badge, blocked-3-days escalation, live litres counters.
2. Tap the camera FAB → snap a photo → pick `Toilet Cistern · Running` → assign → ticket created in ~10 seconds.
3. Tap **Fixed ✅** on the running cistern → the litres bank into the **Litres Saved scoreboard** (number visibly climbs).

**Say:** "Day to day, it's a 10-second photo report. Every ticket has an owner and a status, nothing gets forgotten, and every open leak is priced in litres and ringgit, live. Fix it, and the litres are banked."

### 1:25–1:45 · Under the hood (credibility, fast)

**Screen:** scroll the detective sheet quickly: contractor playbook → who fixes what → 🇲🇾 live data panel (7,534 ML/day, fetched from data.gov.my).

**Say:** "Rates come from public utility leak tables, ringgit from the real Air Selangor tariff, national figures fetched live from Malaysia's open-data portal. Everything is labelled as an estimate — no fake precision."

### 1:45–2:00 · Real user (close)

**Screen:** screenshots of the real user's session (her actual tickets, her detective run).

**Say:** "Built for one person I actually know — and she's already using it. Her problem is gone: the leak is found, owned, and priced. Next: the family WhatsApp group never sees 'paip bocor' again."

### Recording checklist

- [ ] Phone at 100% + do-not-disturb; laptop recorder ready; 1080p or higher.
- [ ] Rehearse the detective flow twice — numbers typed wrong on camera waste minutes.
- [ ] Keep the meter-test numbers exactly 38/24 and 1000→1003/60 — they demo cleanly (suspicious verdict, RM verdict, ticket).
- [ ] If live data.gov.my is slow, pre-warm once before recording (24h cache kicks in).
- [ ] Total two takes, pick the better one. Upload unlisted to YouTube, paste the link in the submission form.

## 8. Repo Reset Checklist

- [x] Verify the separate BanjirFlow repo is current with this repo's history. (BanjirFlow repo is a separate codebase; this repo's history preserved on `banjirflow-archive` branch.)
- [x] Remove BanjirFlow app code, docs, and assets from this repo.
- [x] Scaffold AQUASENSE in `src/`, reuse Vite config + Pages workflow.
- [x] Rewrite `README.md` for AQUASENSE.
- [x] Update GitHub Pages to serve the new build. (https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/)

## 9. Status Log

- **5 Dec 2026:** Core app shipped, tested (35 unit tests), deployed live. Leak Detective added from the real user's request: bill comparison + meter test + dye test + contractor playbook + live data.gov.my panel, all priced at the Air Selangor tariff. Real user identified: builder's mother (the original complaint). Remaining: user session + proof, demo video, optional BM toggle.
- **7 Dec 2026 (Commercial Pro Upgrade):** Upgraded to **AQUASENSE PRO (Commercial Edition)** — Multi-Site Portfolio (`Rumah Umi`, `Asrama Kolej Blok B`, `Restoran Selera Kampung` + custom sites), 5 SPAN domestic & commercial tariffs (`src/lib/tariff.js`), Executive ESG/SLA/MTTR analytics (`src/lib/analytics.js`), WhatsApp Plumber Work-Order Dispatch + Printable PDF ESG Audit + CSV Export (`src/lib/workOrder.js`), Offline-First PWA (`manifest.webmanifest` + `sw.js`), Commercial SaaS Plans (`RM0 / RM49 / RM299`), custom SVG vector UI (`src/lib/icons.js`), `44/44` unit tests passing, updated Archify showcase diagram (9/9 checks), and new `1:39` 1080p commercial demo video (`docs/demo/aquasense-demo.mp4`, single burned-in karaoke subtitle, 0 duplicate soft-sub tracks). Ready for portal upload on `https://hackathon.ilmu.ai` before **Tue, 8 Dec 2026 11:59 AM MYT**.
