# Ideation & Problem Selection — Team 6ix7even

Built specifically around the **ILMUcode: Jom Bina** rubric (`Section 10`) and **PDPA / Real User rules (`Section 16`)**:
- **40% Working Product** — Live, reliable, zero broken flows (kept online through 14 Dec)
- **30% Real-World Usefulness** — One real person (`18+`) outside the team actually used it this week, with prior consent & proof
- **20% Creativity** — Sharp, original angle that avoids cloning the 3 generic banner examples
- **10% Demo & Presentation** — Clean <=2-minute walkthrough

---

## 1. Mandatory T&Cs Compliance Guardrails (`Section 16`)

Every candidate concept must satisfy these hard legal/compliance gates before we write code:

1. **Zero sensitive personal data (`Section 16.2`):** Do **NOT** collect or store **health/medical data, financial account details (bank numbers / DuitNow account info), religious data, or identity card (IC) numbers**. Stick strictly to operational data (items, quantities, schedules, equipment tags, nicknames/initials).
2. **Adult (`18+`) Real User (`Section 16.4`):** Choose an adult Real User (uni peer, committee officer, adult family member, local vendor) so no parent/guardian consent form is required.
3. **Consent before testing (`Section 16.1`):** Inform the Real User about the hackathon and screenshot their written agreement *before* they use the app or appear in proof/video (see template in [docs/TERMS_AND_CONDITIONS.md](TERMS_AND_CONDITIONS.md)).
4. **Built with ILMUcode + Third-Party Credits (`Sections 8.2, 9.4`):** Build using ILMUcode and document every third-party library/API/host in `README.md`.

---

## 2. Target-User Filter & Judge Playtest Rule

- **Immediate access (Lock by 2 Dec):** Reachable today, experiences the friction multiple times this week, and can use a mobile browser link with zero app-store install.
- **No network-effect trap:** Delivers instant value to **one person** on Day 1 without requiring 10 other people to sign up first.
- **Judge Playtesting Mode (Protects 40% + AI-Assisted Review in `Section 11.1`):** Include a prominent **"Try Demo Mode"** button pre-seeded with realistic Malaysian sample data so both human judges and automated review tools can test every feature immediately without touching the Real User's workspace.

---

## 3. Top 5 T&Cs-Compliant Project Ideas (Zero Sensitive Data)

| # | Concept | Real User (`18+`) | Everyday Friction | Focused v1 Fix (100% PDPA-Clean) | Hosting Fit |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | **TangkapOrder** | Home baker, campus food runner, or club merch pre-order handler | Buyers ignore order forms and text messy Manglish/BM orders in WhatsApp (*"nak 2 box esok petang pickup kolej"*) | Paste raw WhatsApp order messages -> structured **kitchen/merch prep batch tally**, pickup slot board, and 1-tap WhatsApp confirmation reply (item counts & nicknames only — no bank accounts) | GitHub Pages or Railway |
| 2 | **PinjamLab (GearCheck)** | Uni club / society / lab equipment officer (media, robotics, cybersec, sports) | Cameras, HDMI cables, extension cords, and hardware kits go missing in group chats | Tap/QR item checkout & return tracker with borrower nickname, due time, condition note, and 1-tap WhatsApp overdue reminder copy | Railway |
| 3 | **StokGerai (TutupKedai)** | Family stall, campus kiosk, or sundry shop operator | Exhausted at closing time with wet/oily hands; forgets what ran low until morning Pasar run | Hold one button and speak (or quick-tap) in BM/Manglish -> structures a tickable **morning Pasar / supplier restock list** ready to forward on WhatsApp (pure inventory counts) | GitHub Pages or Railway |
| 4 | **ShiftKrew** | Event booth director, café supervisor, or residential college coordinator | Collecting committee/crew availability in WhatsApp and resolving clashes manually in Excel | Paste crew free/busy texts -> generates a conflict-free **shift/duty roster**, mobile schedule view, and 1-tap swap request text (schedules & nicknames only) | Railway or GitHub Pages |
| 5 | **KelasLog** | Adult/peer academic, coding, or music tutor | Losing track of topics covered, homework modules, and replacement slots across students | 2-tap session & topic logger that updates a read-only **Progress & Makeup Slot Link** using student initials/nicknames only (zero under-18 PII, IC, or bank info) | Railway |

---

## 4. Selected Concept (Locked in Issue #1)

- **Project Name:** **BanjirSim 3D (MonsoonGuard MY)** — Hyper-Local 3D Monsoon Flood, Doorstep Breach & Barrier Defense Simulator
- **Who it is for (1 line, 18+):** Malaysian homeowners, campus safety teams, and local council responders in flood-prone basins (e.g. Taman Sri Muda Shah Alam, Kajang, Kampung Baru, Rantau Panjang, APU Bukit Jalil) who need actionable doorstep breach depths and sandbag/evacuation specs instead of generic 2D rainfall alerts.
- **Core frustration:** 2D rainfall advisories ("heavy rain / river alert") don't tell a household *at what exact meter* water enters their porch/doorstep, when to trip the main DB switch, how many sandbags stop it, or which direction is higher ground.
- **v1 MVP workflow (shipped 4 Dec):** Real 7×7 Copernicus DEM 3D terrain + procedural Malaysian terrace/campus/sandbag/floodgate meshes (`src/scene/assetAdapter.js` ready for future Hi3D `.glb` drop-in) + live METMalaysia warnings (`data.gov.my`) + 72h rainfall & GloFAS river discharge + interactive vertical JPS Flood Staff Gauge (`0.00m–+2.50m`) + WhatsApp BM/EN & PNG preparedness card export.
- **Consent & Proof plan (`Section 16.1–16.2`):** Zero sensitive PII stored (browser-local calibration only). Send live GitHub Pages URL to an 18+ Real User in a flood-prone Malaysian area after obtaining prior WhatsApp consent, let them calibrate their house steps, and capture their exported prep card + feedback quote.
- **Stack & Host:** Vanilla ES Modules + Vite + Three.js (`three`), deployed live on **GitHub Pages** (`https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/`).
