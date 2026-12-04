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

## 7. 2-Minute Demo Script (draft)

1. **0:00–0:15** — The pain: leaks reported in WhatsApp, forgotten until the ceiling gives in.
2. **0:15–0:40** — Snap a photo, pick type + severity, ticket created with an owner. 10 seconds.
3. **0:40–1:10** — Dashboard: open vs blocked, overdue highlighting, the litres-wasted counter climbing.
4. **1:10–1:35** — Fix the ticket → litres banked into the saved scoreboard.
5. **1:35–2:00** — Real user's screenshots + quote. Who it's for and why it worked.

## 8. Repo Reset Checklist

- [ ] Verify the separate BanjirFlow repo is current with this repo's history.
- [ ] Remove BanjirFlow app code, docs, and assets from this repo (keep history intact — commit window 1–7 Dec is unaffected, history before 1 Dec is allowed to remain).
- [ ] Scaffold AQUASENSE in `src/`, reuse Vite config + Pages workflow.
- [ ] Rewrite `README.md` for AQUASENSE.
- [ ] Update GitHub Pages to serve the new build.
