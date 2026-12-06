# Submission Package — ILMUcode: Jom Bina Hackathon 2026

> **Portal:** `https://hackathon.ilmu.ai` · **Deadline:** **Tue, 8 Dec 2026 at 11:59 AM MYT** · **Team:** `6ix7even` (`@idrisharis12`)

---

## 1. Work Link (Live Playtest URL — Section 9.1(1))

- **Default Live App (Offline PWA):** `https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/`
- **Direct Household Case (Rumah Umi · BM):** `https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/?site=umi-home&lang=bm`
- **Commercial Facility Pro Demo (Hostel):** `https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/?site=kolej-b`
- **Uptime:** Static GitHub Pages PWA build (zero server/DB expiry risk through **14 Dec 2026** and **Jan 2027 Finals**).

---

## 2. Demo Video (<= 2 Minutes — Section 9.1(3))

- **Mastered File (v3 Commercial Pro — Single Burned-In Karaoke Subtitle + Transitions):** `docs/demo/aquasense-demo.mp4`
- **Subtitle Sidecars (for YouTube CC only — NOT muxed into MP4 so players never double-render):** `docs/demo/aquasense-demo.srt` · `docs/demo/aquasense-demo.vtt`
- **Specs:** `1920×1080` Full HD · `30 fps` · **2 streams only** (`h264 yuv420p` + `aac 192 kbps`, `-16 LUFS` normalized) · **`1:39.0` (`98.95s`)** · `9.15 MB`
- **Production Highlights:** Kinetic water-ripple hero intro, 5 fullscreen FFmpeg `xfade` scene transitions (`circleopen`, `smoothleft`, `smoothup`, `zoomin`, `smoothright`) with transition chimes, live Desktop Commercial Workspace choreography (Rumah Umi → Multi-Tariff Detective → Multi-Site Hostel Pro + WhatsApp Work Orders → ESG Analytics + Archify Showcase Diagram → Commercial SaaS Plans), and single crisp burned-in `WordBoundary` active-word highlighting.
- **Upload Step:** Upload `docs/demo/aquasense-demo.mp4` as an Unlisted video on YouTube (or directly to the portal video field) and paste the link on `https://hackathon.ilmu.ai`.

---

## 3. One-Line Target User Summary (Section 9.1(4))

> Built for my mother (**Umi**) at our Selangor family home after her monthly Air Selangor water bill jumped from `24 m³` to `38 m³` with no visible indoor drip — pairing Air Selangor's DIY meter leak test with an owned household leak logbook in Bahasa Melayu & English.

---

## 4. Project Description (Copy-Paste for Portal)

```markdown
**AQUASENSE** (*Snap it · Own it · Save every litre*) is a zero-backend, photo-first water leak logbook and DIY **Leak Detective** built for my mother (Umi) after her monthly Air Selangor water bill jumped from 24 m³ to 38 m³ with no visible indoor leak ("bil air tinggi tetapi x dapat detect kat mane kebocoran paip di rumah berlaku").

**What it does:**
1. **Leak Detective:** Compares monthly water bills at the SPAN-approved Air Selangor block tariff (RM0.65 / RM1.62 / RM3.51 per m³), guides households through Air Selangor's official 60-minute DIY meter test and toilet cistern dye test, prices hidden leaks in L/day and RM/month, explains contractor physical detection methods + Air Selangor vs SPAN plumber responsibility, and converts findings into an owned ticket in one tap.
2. **Photo-First Logbook (EN & BM):** 10-second camera/photo intake with client-side compression, household roster ownership, status workflow (New → Acknowledged → In Progress → Blocked → Fixed), 48h overdue & 3-day blocked escalation alerts, live litres-wasted counters, Litres Saved scoreboard, and portable JSON Export/Import across family phones.
3. **Live Malaysian Open Data:** Fetches official SPAN · NRES · DOSM domestic water demand (7,534 ML/day Malaysia; 2,288 ML/day Selangor) live from `api.data.gov.my` with 24h caching and offline fallback.

**Links & Proof:**
- Live Web App: https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/
- Preloaded Rumah Umi Case (BM): https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/?case=umi&lang=bm
- GitHub Repository (Build Week commits 1–7 Dec, 44/44 unit tests): https://github.com/idrisharis12/ILMU-code-Jom-Bina-Hackaton
- Phase 3 Real User Proof & Session JSON: https://github.com/idrisharis12/ILMU-code-Jom-Bina-Hackaton/blob/main/docs/proof/REAL_USER_PROOF.md
- Interactive Workflow Diagram: https://github.com/idrisharis12/ILMU-code-Jom-Bina-Hackaton/blob/main/docs/demo/aquasense-workflow.html

**Third-Party Credits (T&C Section 9.4):**
- ILMUcode (YTL AI Labs) — primary Build Week coding platform
- Vite (MIT) — frontend build tool & dev server
- Browser built-in Web APIs (`getUserMedia`, Canvas, `localStorage`)
- `api.data.gov.my` (SPAN · NRES · DOSM) — open domestic water consumption dataset
- Air Selangor / SPAN — published domestic tariff tiers (eff. 1 Sep 2025) and official DIY meter/dye leak-check methods
- Public utility "fix a leak" reference tables (EPA / Sydney Water class) — clearly labelled in-app as estimates
```
