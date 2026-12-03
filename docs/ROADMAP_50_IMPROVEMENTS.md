# 50 Concrete Improvements Roadmap — BanjirFlow (Selangor & KL -> Malaysia)

Actionable engineering, hydrological data, `klflow.app`-grade UX, and nationwide rollout upgrades for **BanjirFlow (BanjirSim 3D)**.

---

## Track A · 3D Spatial, LiDAR Terrain & Hi3D `.glb` Assets (1–10)

1. **Swap in Hi3D `.glb` Malaysian House Archetypes:** Populate `HI3D_ASSET_MANIFEST` in `src/scene/assetAdapter.js` with Hi3D-generated `.glb` models for 2-storey terrace, kampung stilt house (*rumah tiang*), corner-lot semi-D, and shophouse (*kedai dua tingkat*).
2. **Pre-Baked 1km Klang Valley Building Footprint Tiles:** Like `klflow.app`'s `data/tiles/index.json` (`391,867` buildings), pre-bake compressed binary OSM building tiles for KL, Shah Alam, PJ, Subang, Kajang, and Klang so real neighborhoods extrude in 3D at 60 FPS.
3. **3D Landmark Anchors for Instant Spatial Orientation:** Add lightweight silhouettes of **Petronas Twin Towers, Merdeka 118, TRX, Batu Caves, Shah Alam Blue Mosque, and APU Bukit Jalil** so Malaysians immediately recognize where they are on the valley map.
4. **High-Resolution 10m–30m Copernicus / JUPEM DEM Tiles:** Upgrade from the `18×18` valley grid to tiled 30m DEM heightmaps around river corridors so micro-depressions (underpasses, retention ponds, Taman Sri Muda canal banks) show exact ponding pockets.
5. **Subterranean X-Ray Mode (`klflow.app` X-Ray Slider):** Add a translucent ground X-ray slider to reveal the **SMART Tunnel dual-deck bore**, **Klang Gates / Batu Dam**, and major **KL stormwater retention ponds** (*Kolam Takungan Batu, Jinjang, Taman Desa, Sri Johor*) filling up underground.
6. **Animated 3D Rain & Monsoon Wind Particles:** Tie particle density and slant angle directly to live Open-Meteo `precipitation` (`mm/hr`) and wind vectors.
7. **Shallow-Water 2D Flow Propagation (Cellular Automata):** Replace the flat flood plane with a lightweight WebGL/compute shallow-water pass so water physically spills out of `Sg. Klang` and `Sg. Langat` channels instead of rising uniformly everywhere.
8. **3D Submerged Underpass & Bridge Clearance Markers:** Highlight notorious KL/Selangor low bridges and highway underpasses (LDP Puchong IOI, Federal Highway Batu Tiga, Jalan Tun Razak, AKLEH) with red clearance bars when submerged > `0.35 m`.
9. **Hi3D Modular Floodgate & Pump Animation:** Animate submersible sump pumps discharging water over sandbag crests and snap-fit aluminum stop-log planks locking into gate U-channels.
10. **WebXR / Mobile AR Doorstep Preview:** Export the calibrated sandbag/floodgate barrier to `USDZ` / `GLB` (`<model-viewer>`) so a homeowner can point their phone camera at their real front gate and see the exact `0.80 m` barrier height in AR.

---

## Track B · Live Malaysian Hydrological, JPS Telemetry & Radar APIs (11–20)

11. **Cloudflare Worker Proxy for Live JPS Public InfoBanjir River Gauges:** Build a tiny edge Worker (like `klflow.app`'s `worker/index.js`) caching live **JPS Public InfoBanjir** river-level stations (`Normal / Alert / Warning / Danger`) for Sg. Klang, Sg. Gombak, Sg. Langat, and Sg. Damansara every 5 minutes.
12. **Live METMalaysia Radar Echo Overlay:** Layer animated Southeast Asia / Peninsular Malaysia precipitation radar tiles onto both the 3D terrain and 2D MapLibre street map so users see storm cells moving from the Straits of Malacca over Klang -> Shah Alam -> KL.
13. **Tidal Backflow / King Tide (*Air Pasang Besar*) Multiplier:** Integrate Port Klang astronomical tide predictions — coastal Klang, Meru, and Taman Sri Muda drain drastically slower when heavy rain coincides with a `>5.0 m` high tide.
14. **Klang Gates, Batu & Semenyih Dam Spillway Release Status:** Track upstream dam storage % and controlled spillway discharge alerts that send floodwaves downstream into Ampang, KL, and Kajang 2–4 hours later.
15. **Upstream-to-Downstream Floodwave Lag Timer:** Compute real travel time along each river corridor (e.g., *Hulu Langat heavy rain -> Kajang peak in ~2.5h -> Dengkil peak in ~7h*).
16. **Historical JPS Flood Event Replay Library:** Add one-click replays beyond Dec 2021 Taman Sri Muda: **Mar 2022 KL Flash Flood (Jalan Kuchai Lama / Masjid Jamek)**, **Oct 2024 Kajang / Sg. Jelok**, and **Hulu Langat Dec 2021 mud-flood**.
17. **Live Rain-Gauge Crowd Calibration:** Let verified users tap *"Water at my kerb now (~20cm)"* to bias-correct the local basin surge model in real time (zero PII, coarse 200m grid cell only).
18. **Live SMART Tunnel Official Status Feed:** Pull real-time SMART Tunnel Mode 1–4 status & tunnel closure notices for KL Core commuters.
19. **Hourly Soil Saturation Index (Antecedent Moisture):** Factor the past 7 days of cumulative rainfall into runoff speed — saturated Selangor clay soils flood twice as fast as dry ground.
20. **Offline PWA Service Worker & Cached Klang Valley Pack:** Add `manifest.webmanifest` + Service Worker caching the app shell, Klang Valley DEM, and the user's saved doorstep card so it still opens during storm telco outages.

---

## Track C · `klflow.app`-Grade Visual Craft, Shaders & UX Polish (21–30)

21. **UnrealBloomPass Selective Glow in Tactical & Hacker Modes:** Add Three.js `EffectComposer` + `UnrealBloomPass` (like `klflow.app`) so overflowing rivers, breached hotspots, and evacuation arcs glow crisply against the dark radar relief.
22. **Smooth 2D-to-3D Camera State Sync:** Preserve exact center `(lat, lon)` and zoom level when toggling between `3D` and `2D` OpenFreeMap so switching feels instantaneous and seamless.
23. **Animated Bayer-Dither Intro Wordmark & Dispersal:** Render `BANJIR FLOW` onto a pixel-dithered `<canvas>` that smoothly disperses into rain/water particles when clicking **Enter Klang Valley**.
24. **Custom Keyboard-Navigable Address Suggestion Popover:** Replace simple search dropdown with an accessible, arrow-key-navigable suggestion list showing postcode, PBT council badge (`MBSA`, `DBKL`, `MPKj`), and river basin tag.
25. **Animated 24h/72h Sky & Lighting Cycle:** Shift directional sunlight angle and fog color smoothly as the user scrubs the 72-hour timeline across dawn, midday, dusk, and night monsoon storms.
26. **Interactive Cross-Section Elevation Profile Chart:** Show a live 2D elevation slice from the nearest river bank -> `longkang` -> road -> car porch -> doorstep -> high-ground PPS right inside the Doorstep card.
27. **One-Tap Deep-Link Sharing (`?pin=sri-muda&water=1.2&look=tac&shot=dive`):** Encode active hotspot, look, shot, depth, and calibration in the URL so judges or family members land on the exact 3D view.
28. **Phone Portrait Bottom-Sheet Snap Points (`klflow.app` Find My Ergonomics):** Support smooth swipe-to-dismiss grab handles on `#dock`, `#card`, and `#sheet` with `env(safe-area-inset-bottom)` iOS/Android safe-area support.
29. **Voice-Guided BM / EN Emergency Readout (Web Speech API):** Add a 1-tap audio summary in Bahasa Melayu or English for elderly family members (*"Amaran: air dijangka masuk anjung kereta pada paras 15 sentimeter. Sila matikan suis utama DB..."*).
30. **Reduced-Motion & High-Contrast Accessibility Mode:** Respect `prefers-reduced-motion` (pause river pulses & camera lerps) and ensure WCAG AA contrast across all 3 looks (`Light`, `Tactical`, `Hacker`).

---

## Track D · Household Doorstep Engineering & Preparedness (31–38)

31. **Multi-Entry Doorstep Spec (Front Gate + Back Kitchen Door + Sliding Door):** Let households add 2–3 separate entry widths (`front`, `back`, `garage`) and sum one unified sandbag/polythene shopping list.
32. **Backflow Preventer Checklist (Floor Traps & Toilet Gullies):** Warn homeowners that water still enters through bathroom floor drains even when the front door is sandbagged — add rubber drain plugs / sandbag-over-drain instructions to the BOM.
33. **Appliance Elevation & Asset Checklist:** Auto-generate a height-ordered lift checklist (`+0.15m` shoes/extension cords -> `+0.30m` fridge/washing machine -> `+0.60m` sofas/lower cabinets -> `+0.90m` evacuate documents to upper floor).
34. **Vehicle Wading Clearance Lookup by Malaysian Car Model:** Let users pick common Malaysian cars (**Perodua Myvi / Axia / Bezza / Ativa, Proton Saga / X50, Honda City, Hilux**) with real air-intake & exhaust wading limits (`0.25m`–`0.70m`).
35. **Nearby Hardware Shop Sandbag & Pump Locator:** Link directly to nearby *kedai hardware* / MR.DIY / building supply points on the 2D map for pre-monsoon sandbag & polythene sourcing.
36. **Pre-Monsoon Telegram / Web Push Alert Bot:** Let users opt in to automatic Telegram/browser notifications when their pinned basin's 72h Open-Meteo forecast crosses their calibrated doorstep height.
37. **Printable A4 Fridge Emergency Sheet (BM / EN):** One-click `@media print` / PDF layout showing house breach depths, main DB cutoff steps, emergency hotlines (`999`, APM, Bomba, TNB `15454`), and PPS evacuation direction.
38. **Post-Flood Electrical & Structural Re-Entry Safety Checklist:** Step-by-step TNB-aligned dry-out and ELCB testing checklist before turning household power back on after water recedes.

---

## Track E · Klang Valley Transit, Roads & Campus Mobility (39–44)

39. **Live Prasarana Rapid KL & MRT Feeder Bus Overlay (`data.gov.my` GTFS-RT):** Overlay live Rapid KL bus positions (like `klflow.app`!) to flag bus corridors crossing flooded roads in Shah Alam, Puchong, and Kajang.
40. **LRT / MRT / KTM Flood-Safe Commuter Routing:** Highlight elevated rail stations (`LRT Kelana Jaya`, `MRT Kajang`, `MRT Putrajaya`) as dry transit corridors and warn when ground-level KTM tracks or station feeder roads flood.
41. **Dry-Route Evacuation Pathfinding (OSRM / Elevation-Weighted Graph):** Replace the straight evacuation arc with real turn-by-turn street routing avoiding low-elevation flooded road segments to the nearest open PPS.
42. **APU Bukit Jalil Multi-Block Campus Digital Twin:** Map individual APU blocks, underground carparks, shuttle bus pickup points, and Bukit Jalil LRT walkway flood bottlenecks for university emergency drills.
43. **Real-Time Highway Flood Bottleneck Cards:** Dedicated live status strip for Klang Valley arteries (**Federal Highway Batu Tiga, LDP Puchong, KESAS Sri Muda, NKVE Shah Alam, Cheras-Kajang Grand Saga, AKLEH**).
44. **Commuter "Can I Drive Home?" Departure Advisor:** Compare origin + destination + route low-points against the next 3 hours of rainfall to advise leaving early or switching to elevated rail.

---

## Track F · Local Council (`PBT`) Ops & All-Malaysia Rollout (45–50)

45. **PBT GeoJSON / CSV Dispatch Export (`MBSA`, `DBKL`, `MBPJ`, `MPKj`, `MBDK`):** Let municipal officers export priority breached blocks, estimated sandbag pallets, and clogged `longkang` desilting zones straight into council GIS/Excel workflows.
46. **Live PPS Capacity & Status Integration (`InfoBencana JKM`):** Display real-time shelter status (Open / Full / Standby) and distance for official *Pusat Pemindahan Sementara* schools and *Dewan Orang Ramai*.
47. **Drainage Siltation Scenario Comparison (Before vs. After Desilting):** Side-by-side ROI calculator showing how clearing `50%` of clogged monsoon drains prevents `X` houses from breaching and saves `RM Y` in municipal flood damage.
48. **Phase 2 Rollout — East Coast Monsoon Pack (Kelantan, Terengganu, Pahang):** Add `Sg. Kelantan` (Kota Bharu, Rantau Panjang, Pasir Mas), `Sg. Terengganu` (Kuala Terengganu, Kemaman), and `Sg. Pahang` (Kuantan, Temerloh, Pekan) basins to `MALAYSIA_REGIONS`.
49. **Phase 3 Rollout — Northern & Southern Peninsular Pack:** Add Penang (`Sg. Pinang`), Kedah (`Alor Setar / Baling`), Perak (`Sg. Perak`), and Johor (`Segamat / Batu Pahat / Kota Tinggi / Sg. Johor`) basins.
50. **Phase 4 Rollout — Sabah & Sarawak Riverine Pack:** Add `Sg. Sarawak` (Kuching), `Sg. Rajang` (Sibu), `Sg. Miri`, and Sabah (`Penampang / Kota Belud / Beaufort / Kinabatangan`) with localized Bahasa Sarawak / Sabah UI labels.
