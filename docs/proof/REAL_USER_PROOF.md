# Phase 3 — Real User Session & Proof (`Rumah Umi`)

## One-Line Summary (Submission Form — Section 9.1(4))

> Built for my mother (**Umi**) at our Selangor family home after her monthly Air Selangor water bill jumped from `24 m³` to `38 m³` with no visible indoor drip — pairing Air Selangor's DIY meter leak test with an owned household leak logbook in Bahasa Melayu & English.

---

## 1. Originating Real-World Complaint

The product scope and **Leak Detective** flow came directly from Umi's complaint at home:

> *"bil air tinggi tetapi x dapat detect kat mane kebocoran paip di rumah berlaku"*
> *(Water bill is high, but we cannot tell where the pipe leak in the house is happening.)*

Previously, leaks around the house were sent into the family WhatsApp chat (`"paip dapur bocor"`), acknowledged with a reaction, and forgotten for weeks while the bill stayed elevated.

---

## 2. Household Diagnosis & Logbook Walkthrough

- **Live Playtest Link (Preloaded Rumah Umi Case in BM):**
  `https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/?case=umi&lang=bm`
- **Portable Session Snapshot (importable via `⚙️ Ahli → 📥 Import JSON`):**
  [umi-household-session.json](umi-household-session.json)
- **Site Roster:** `Umi`, `Idris`, `Abah`, `Encik Razak (Plumber SPAN)`

### Step-by-Step Findings Recorded
1. **Step 1 — Bill Comparison (`Air Selangor SPAN Tariff`):**
   - Previous month: `24 m³` (`RM19.48`)
   - Last month: `38 m³` (`RM47.83`)
   - Delta: **`+14 m³` (`+14,000 L`) → `🚨 SUSPICIOUS`**
2. **Step 2 — 60-Minute DIY Meter Test (`Air Selangor Official Method`):**
   - All indoor taps shut, main valve kept open.
   - Meter sub-dial moved **`45,821 L → 45,824 L`** over **`60 min`** → **`🚨 LEAK FOUND: 72 L/day`** on the house side of the meter (damp PVC elbow behind the yard water meter).
   - Logged as an active ticket assigned to **`Encik Razak (Plumber SPAN)`** (`Sedang Baiki`).
3. **Step 3 — Toilet Cistern Dye Test:**
   - Food colouring placed in downstairs toilet cistern; blue water appeared in the bowl within 15 minutes without flushing.
   - Worn flapper seal replaced (`RM18` hardware part) by **`Idris`** and marked **`Selesai ✅`**, banking **`~1.3k L` saved** (total **`1.6k L`** banked across 2 fixed household tickets).

---

## 3. Friction Identified & UX Fixes Shipped in Phase 3

1. **Bahasa Melayu Comfort (`BM / EN` Toggle):** Umi prefers reading labels, statuses, and meter-test instructions in Bahasa Melayu → shipped persistent **`🇲🇾 BM / 🇬🇧 EN`** language toggle (`src/lib/i18n.js`).
2. **Single-Device `localStorage` Lock-In:** Tickets logged on one phone couldn't be shared or backed up to another family member's device → shipped **`📤 Eksport JSON / 📥 Import JSON`** inside `⚙️ Ahli` (`src/lib/store.js`).
3. **Mobile Ergonomics & Deep-Link Sharing:** Fixed missing `.wrap` container padding on `#app`, responsive header button wrapping on 390–412px screens, dark-themed `input[type="number"]` styling inside Leak Detective, and URL query params (`?case=umi&lang=bm`, `?view=detective`) for one-tap sharing.

---

## 4. Visual Captures (Mobile Viewport `412×920 @ 2x`)

### Leak Detective — Bill Jump (`38 vs 24 m³`) & Meter Test (`45,821 → 45,824 L`)
![Leak Detective bill and meter test](01-leak-detective-umi-bill-meter.png)

### Rumah Umi Household Board (BM Mode · `1.6k L` Saved · 48h Overdue Badge)
![Rumah Umi household board in Bahasa Melayu](02-rumah-umi-board-bm.png)

### Resolved Toilet Cistern Ticket — Full Status History & Banked Litres
![Fixed toilet cistern ticket detail with history](03-fixed-cistern-banked-detail.png)

---

## 5. Privacy & Consent (T&C Section 16)

- No IC numbers, financial account numbers, health data, or home street addresses are stored or committed.
- All household photos/tickets stay client-side in browser `localStorage` unless explicitly exported by the user.
- Prior consent under Section 16.1 is retained privately offline per organiser guidelines.
