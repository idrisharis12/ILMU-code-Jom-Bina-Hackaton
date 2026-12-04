# AQUASENSE · Snap it · Own it · Save every litre

> **A photo-first water leak & facilities fault logbook: snap the leak, it becomes someone's job, and the app counts the litres saved when it's fixed.**

Solo builder submission by **Team `6ix7even`** (`@idrisharis12` — Blakie / Idris Haris) for the **ILMUcode: Jom Bina Hackathon 2026** organized by **YTL AI Labs** (`Track: ILMUcode`).

- **Live Web App (GitHub Pages):** [https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/](https://idrisharis12.github.io/ILMU-code-Jom-Bina-Hackaton/)
- **One real user's story:** see §Real User below.
- **Project plan & brainstorm:** [docs/AQUASENSE_PLAN.md](docs/AQUASENSE_PLAN.md)

---

## The problem it solves

At home, in a shop, hostel or surau, water leaks are reported where work goes to die — the WhatsApp group:

- "paip dapur bocor" gets a 🙏 and nothing else.
- Nobody owns the fix. The owner assumes someone else called the plumber.
- A dripping tap is invisible damage: ~30 litres a day, quietly, for months.

AQUASENSE replaces that with a **10-second report loop with ownership and a scoreboard**.

## How it works

1. **Report (10s):** snap a photo, pick fault type (`Tap / Pipe / Toilet Cistern / Meter / Other`), severity (`Drip / Trickling / Running / Gushing`), and spot. Photo is compressed and stays in the browser.
2. **Own it:** the ticket gets an owner from the site roster and a status: `New → Acknowledged → In Progress → Blocked → Fixed`.
3. **See it at a glance:** board shows open vs blocked, overdue highlighting (48h with no movement), escalation for blocked > 3 days, and per-ticket history.
4. **The water hook — the twist:** every open ticket shows an **estimated litres-wasted counter climbing live** (public utility leak-rate tables, shown as editable estimates). Fix it, and the litres are **banked into a Litres Saved scoreboard**.

## Stack & credits

| Component | Purpose | License / Source |
| :--- | :--- | :--- |
| **ILMUcode** (YTL AI Labs) | Primary AI coding platform for Build Week (T&C §9.4) | YTL AI Labs |
| **Vite** | Build tool & dev server | MIT |
| Vanilla JS, Web APIs (`getUserMedia`, Canvas, `localStorage`) | Camera capture, image compression, persistence | Browser built-ins |
| Leak-rate figures (drip ≈ 30 L/day, running cistern 100–400 L/day…) | Water-waste estimates, cited in-app as estimates | Public utility "fix a leak" tables (EPA / Sydney Water class) |

## Privacy (T&C §16)

No accounts, no server, no analytics. Photos and tickets stay in this browser's `localStorage`. No health, financial, religious, or IC data. Real-user consent obtained before use; see submission proof.

## Run it

```bash
npm install
npm test        # Node built-in unit tests for water math, statuses & store
npm run dev     # Vite dev server
npm run build   # Production bundle into dist/ (deployed via GitHub Pages)
```

## Real User

(filled at submission — screenshots + quote)
