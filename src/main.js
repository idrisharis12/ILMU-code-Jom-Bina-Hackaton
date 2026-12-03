import './style.css';
import {
  PRESETS,
  RIVER_CORRIDORS,
  MALAYSIA_REGIONS,
  SRI_MUDA_2021_BENCHMARK,
} from './data/presets.js';
import {
  evaluateDoorstepBreach,
  calculateBarrierSpec,
  findHighGroundVector,
  evaluateCouncilTriage,
  estimateForecastSurge,
  evaluateSmartTunnelMode,
} from './lib/floodEngine.js';
import {
  fetchMetMalaysiaWarnings,
  fetchDemGrid,
  fetchHydroForecast,
  geocodeMalaysia,
} from './lib/liveApis.js';
import { KlangValleyScene } from './scene/valleyScene.js';
import { KlangValleyMap2D } from './scene/map2d.js';
import { I18N } from './i18n.js';

const STORAGE_KEY = 'banjirflow_kv_cal_v1';
const urlParams = new URLSearchParams(window.location.search);

function loadCal() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
}

const savedCal = loadCal();
const initialLook = ['light', 'tac', 'hacker'].includes(urlParams.get('look'))
  ? urlParams.get('look')
  : 'light';

const state = {
  lang: urlParams.get('lang') === 'bm' ? 'bm' : 'en',
  look: initialLook,
  mapMode: '3d', // '3d' | '2d'
  tab: 'map',    // 'watch' | 'map' | 'basins' | 'defense'
  shot: 'valley',
  waterDepthM: urlParams.has('water') ? Number(urlParams.get('water')) : 1.2,
  siltPct: 20,
  barrierType: 'sandbag',
  hiddenBasins: new Set(),
  starredIds: new Set(['sri-muda', 'apu-bukit-jalil']),
  selected: { ...PRESETS[0] },
  microDem: [...PRESETS[0].fallbackDem],
  microDemLive: false,
  hydro: { rain24hMm: 18.5, rain72hMm: 52.0, riverDischargeMaxM3s: 120, hourlyRain: Array(72).fill(0.4) },
  metWarnings: [],
  playing: false,
  timelineHour: 0,
  calibration: {
    porchCm: savedCal?.porchCm ?? 15,
    doorCm: savedCal?.doorCm ?? 30,
    socketCm: savedCal?.socketCm ?? 45,
    gateWidthM: savedCal?.gateWidthM ?? 3.2,
  },
};

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(showToast._id);
  showToast._id = setTimeout(() => {
    t.hidden = true;
  }, 2500);
}

function saveCal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.calibration));
  } catch {
    // ignore
  }
}

// 3D & 2D Engines
const valleyScene = new KlangValleyScene($('stage'), {
  onSelectHotspot: (id) => {
    const h = PRESETS.find((p) => p.id === id);
    if (h) selectHotspot(h, { openCard: true });
  },
  onHoverTerrain: (info) => {
    const reticle = $('cursorT');
    if (!info || state.look === 'light') {
      reticle.classList.remove('show');
      return;
    }
    reticle.classList.add('show');
    reticle.style.transform = `translate(${info.x}px, ${info.y}px)`;
    $('cursorMeta').textContent = `${info.lat.toFixed(3)}N ${info.lon.toFixed(3)}E · ${info.elevM}m ASL`;
  },
});

const map2d = new KlangValleyMap2D($('map2d'), {
  onSelectHotspot: (id) => {
    const h = PRESETS.find((p) => p.id === id);
    if (h) selectHotspot(h, { openCard: true });
  },
});

// Floating 3D Hotspot Labels
const labelEls = new Map();
function initLabels() {
  const wrap = $('labels');
  wrap.innerHTML = '';
  for (const h of PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lbl';
    btn.innerHTML = `<span class="dot"></span><span>${h.shortName}</span><span class="dp">${h.council}</span>`;
    btn.addEventListener('click', () => selectHotspot(h, { openCard: true }));
    wrap.appendChild(btn);
    labelEls.set(h.id, btn);
  }
}

function updateLabelsLoop() {
  requestAnimationFrame(updateLabelsLoop);
  if (state.mapMode !== '3d' || state.shot === 'dive') {
    $('labels').style.visibility = 'hidden';
    return;
  }
  $('labels').style.visibility = 'visible';
  const projected = valleyScene.getProjectedLabels();
  const seen = new Set();
  for (const p of projected) {
    const el = labelEls.get(p.id);
    if (!el) continue;
    seen.add(p.id);
    el.style.display = 'inline-flex';
    el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -120%)`;
    el.classList.toggle('selected', p.id === state.selected.id);
    const h = PRESETS.find((x) => x.id === p.id);
    const factor = h && h.baseElevM <= 15 ? 1.0 : h && h.baseElevM <= 32 ? 0.85 : 0.72;
    const d = state.waterDepthM * factor;
    const col = d >= 0.9 ? '#ef4444' : d >= 0.3 ? '#f97316' : d >= 0.15 ? '#f59e0b' : '#22c55e';
    el.querySelector('.dot').style.background = col;
  }
  for (const [id, el] of labelEls.entries()) {
    if (!seen.has(id)) el.style.display = 'none';
  }
}

function applyLook(look) {
  state.look = look;
  document.body.classList.toggle('tac', look === 'tac' || look === 'hacker');
  document.body.classList.toggle('hacker', look === 'hacker');
  $('viewName').textContent = look === 'light' ? 'Light' : look === 'tac' ? 'Tactical' : 'Hacker';
  document.querySelectorAll('#viewMenu button').forEach((b) => {
    b.setAttribute('aria-checked', String(b.dataset.view === look));
  });
  valleyScene.applyTheme(look);
  map2d.setTheme(look);
}

function applyLang(lang) {
  state.lang = lang;
  const dict = I18N[lang] || I18N.en;
  document.querySelectorAll('[data-i18n]').forEach((n) => {
    const k = n.getAttribute('data-i18n');
    if (dict[k]) n.textContent = dict[k];
  });
  document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('on', b.dataset.lang === lang));
  if ($('card').classList.contains('show')) renderCard();
  if (state.tab !== 'map') renderSheet();
}

function renderLegend() {
  const nav = $('legend');
  nav.innerHTML = '';
  for (const r of RIVER_CORRIDORS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = state.hiddenBasins.has(r.id) ? 'off' : '';
    btn.innerHTML = `<span class="sw-line" style="background:${r.color}"></span><span>${r.name}</span><span class="code">${r.code}</span>`;
    btn.addEventListener('click', () => {
      if (state.hiddenBasins.has(r.id)) state.hiddenBasins.delete(r.id);
      else state.hiddenBasins.add(r.id);
      btn.classList.toggle('off', state.hiddenBasins.has(r.id));
      valleyScene.setHiddenBasins(state.hiddenBasins);
      map2d.updateState({ waterDepthM: state.waterDepthM, hiddenBasins: state.hiddenBasins, selectedId: state.selected.id });
    });
    nav.appendChild(btn);
  }
}

function renderTimelineBars() {
  const svg = $('tlBars');
  const arr = state.hydro.hourlyRain?.length ? state.hydro.hourlyRain : Array(72).fill(0.5);
  const maxVal = Math.max(4, ...arr);
  svg.innerHTML = arr
    .slice(0, 72)
    .map((v, i) => {
      const h = Math.max(2, Math.round((v / maxVal) * 24));
      const fill = v >= 10 ? '#ef4444' : v >= 4 ? '#f59e0b' : 'var(--accent)';
      return `<rect x="${i}" y="${26 - h}" width="0.72" height="${h}" fill="${fill}" opacity="0.7" />`;
    })
    .join('');
}

function getEffectiveDepth() {
  return state.waterDepthM + (state.siltPct / 100) * 0.4;
}

function renderSimulation() {
  const effDepth = getEffectiveDepth();
  const barrier = calculateBarrierSpec(effDepth, state.calibration, state.barrierType);

  $('waterSlider').value = state.waterDepthM.toFixed(2);
  $('waterOut').textContent = `+${effDepth.toFixed(2)} m`;
  $('siltSlider').value = String(state.siltPct);
  $('siltOut').textContent = `${state.siltPct}%`;

  // Count how many of the 12 Selangor & KL hotspots breach doorstep at current depth
  const doorM = state.calibration.doorCm / 100;
  let breached = 0;
  for (const h of PRESETS) {
    const f = h.baseElevM <= 15 ? 1.0 : h.baseElevM <= 32 ? 0.85 : 0.72;
    if (effDepth * f >= doorM) breached++;
  }
  $('nBreached').textContent = String(breached);

  valleyScene.updateFloodState(effDepth, barrier, state.selected.id);
  map2d.updateState({ waterDepthM: effDepth, hiddenBasins: state.hiddenBasins, selectedId: state.selected.id });

  if ($('card').classList.contains('show')) renderCard();
  if (state.tab !== 'map') renderSheet();
}

function renderCard() {
  const h = state.selected;
  const effDepth = getEffectiveDepth();
  const breach = evaluateDoorstepBreach(effDepth, state.calibration);
  const barrier = calculateBarrierSpec(effDepth, state.calibration, state.barrierType);
  const highGround = findHighGroundVector(state.microDem);
  const smart = evaluateSmartTunnelMode(effDepth, state.hydro.rain24hMm);
  const isBm = state.lang === 'bm';

  $('cardBody').innerHTML = `
    <h2>${h.shortName || h.name}</h2>
    <div class="sub">${h.council || 'Selangor / KL'} · ${h.riverBasin || 'Klang Valley'} · ${highGround.pinElevationM} m ASL</div>
    <div class="depth-big">
      <span>+${effDepth.toFixed(2)} m</span>
      <span class="badge sev-${breach.severity}">${breach.severity.toUpperCase()}</span>
    </div>
    <div class="card-rows">
      <div class="card-row"><span>${isBm ? 'Ambang Pintu / DB' : 'Doorstep / DB Cutoff'}</span><b>+${breach.thresholds.doorM}m / +${breach.thresholds.socketM}m</b></div>
      <div class="card-row"><span>${isBm ? 'Benteng Disyorkan' : 'Defense Spec'}</span><b>${barrier.exceedsSafeLimit ? 'EVACUATE (>0.90m)' : barrier.needed ? `${barrier.recommendedHeightM}m · ${barrier.sandbagCount} bags (RM${barrier.estimatedCostRM})` : 'Standby'}</b></div>
      <div class="card-row"><span>SMART Tunnel KL</span><b style="color:${smart.color}">${smart.label}</b></div>
      <div class="card-row"><span>${isBm ? 'Tanah Tinggi / PPS' : 'High Ground / PPS'}</span><b>${highGround.distanceM}m ${highGround.compassDir} (+${highGround.elevationGainM}m)</b></div>
    </div>
    <div class="card-actions">
      <button type="button" class="chip primary" id="cardDiveBtn">${state.shot === 'dive' ? (isBm ? 'Kembali ke Lembah' : 'Back to Valley') : (isBm ? 'Lihat Pintu 3D' : 'Dive 3D Doorstep')}</button>
      <button type="button" class="chip" id="cardWaBtn">${isBm ? 'Salin WhatsApp' : 'Copy WhatsApp'}</button>
      <button type="button" class="chip" id="cardPngBtn">PNG</button>
    </div>
  `;

  $('cardDiveBtn').addEventListener('click', () => {
    setShot(state.shot === 'dive' ? 'valley' : 'dive');
    renderCard();
  });
  $('cardWaBtn').addEventListener('click', copyWhatsappCard);
  $('cardPngBtn').addEventListener('click', downloadPngCard);
}

function renderSheet() {
  const body = $('sheetBody');
  const effDepth = getEffectiveDepth();
  const isBm = state.lang === 'bm';

  if (state.tab === 'watch') {
    const forecast = estimateForecastSurge({
      rain24hMm: state.hydro.rain24hMm,
      rain72hMm: state.hydro.rain72hMm,
      riverDischargeMaxM3s: state.hydro.riverDischargeMaxM3s,
      demGrid: state.microDem,
      drainBlockagePct: state.siltPct,
    });
    const topWarn = state.metWarnings[0];
    body.innerHTML = `
      <h2>${isBm ? 'Pantauan Lembah Klang Hari Ini' : 'Selangor & KL Monsoon Watch'}</h2>
      <div class="sheet-sec">Live METMalaysia Advisory (data.gov.my)</div>
      <div class="list-group" style="padding:11px 12px;font-size:12.5px">
        ${
          topWarn
            ? `<strong>${isBm ? topWarn.titleBm : topWarn.titleEn}</strong><div style="color:var(--muted);margin-top:4px">${isBm ? topWarn.headingBm : topWarn.headingEn} (${topWarn.issued?.slice(0, 16) || 'Live'})</div>`
            : 'No active METMalaysia warnings or offline fallback.'
        }
      </div>
      <div class="sheet-sec">${isBm ? 'Lokasi Dipantau' : 'Pinned Location Forecast (72h)'}</div>
      <div class="list-group" style="padding:11px 12px;font-size:13px">
        <strong>${state.selected.name}</strong>
        <div style="margin-top:6px;font-family:var(--mono);font-size:12px">
          72h Rain: ${state.hydro.rain72hMm} mm · River Qmax: ${state.hydro.riverDischargeMaxM3s} m³/s · Forecast Surge: +${forecast.predictedDepthM} m (${forecast.riskLabel})
        </div>
      </div>
      <div class="sheet-sec">Malaysia Rollout Scope</div>
      <div class="list-group">
        ${MALAYSIA_REGIONS.map(
          (r) => `<div class="list-item" style="cursor:default"><span><strong>${r.name}</strong></span><span class="badge ${r.status === 'active' ? 'sev-safe' : ''}">${r.status === 'active' ? 'LIVE v1' : 'Next Phase'}</span></div>`
        ).join('')}
      </div>
    `;
    return;
  }

  if (state.tab === 'basins') {
    const doorM = state.calibration.doorCm / 100;
    body.innerHTML = `
      <h2>${isBm ? '12 Kawasan Panas Selangor & KL' : 'Selangor & KL Flood Hotspots (12 PBTs)'}</h2>
      <div class="sheet-sec">Tap any zone to fly there &amp; inspect doorstep defense</div>
      <div class="list-group">
        ${PRESETS.map((h) => {
          const f = h.baseElevM <= 15 ? 1.0 : h.baseElevM <= 32 ? 0.85 : 0.72;
          const d = effDepth * f;
          const sev = d >= 0.9 ? 'evacuate' : d >= doorM ? 'danger' : d >= 0.15 ? 'warning' : 'safe';
          return `<button type="button" class="list-item" data-pick="${h.id}">
            <div><strong>${h.shortName}</strong><div style="font-size:11.5px;color:var(--muted)">${h.council} · ${h.riverBasin} · ${h.baseElevM}m ASL</div></div>
            <span class="badge sev-${sev}">+${d.toFixed(2)}m</span>
          </button>`;
        }).join('')}
      </div>
    `;
    body.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const h = PRESETS.find((x) => x.id === btn.dataset.pick);
        if (h) {
          setTab('map');
          selectHotspot(h, { openCard: true });
        }
      });
    });
    return;
  }

  if (state.tab === 'defense') {
    const barrier = calculateBarrierSpec(effDepth, state.calibration, state.barrierType);
    const triage = evaluateCouncilTriage(state.microDem, state.waterDepthM, state.siltPct, state.calibration.doorCm);
    body.innerHTML = `
      <h2>${isBm ? 'Kalibrasi Pintu Rumah & Penanda Aras' : 'Doorstep Calibration & Defense'}</h2>
      <div class="sheet-sec">Property Thresholds (Saved in browser only · Zero PII)</div>
      <div class="cal-grid">
        <label><span>Car porch step <strong id="shPorch">${state.calibration.porchCm} cm</strong></span><input id="inPorch" type="range" min="5" max="45" step="5" value="${state.calibration.porchCm}"></label>
        <label><span>Front doorstep <strong id="shDoor">${state.calibration.doorCm} cm</strong></span><input id="inDoor" type="range" min="15" max="75" step="5" value="${state.calibration.doorCm}"></label>
        <label><span>Wall sockets / DB <strong id="shSock">${state.calibration.socketCm} cm</strong></span><input id="inSock" type="range" min="25" max="120" step="5" value="${state.calibration.socketCm}"></label>
        <label><span>Gate width <strong id="shGate">${state.calibration.gateWidthM.toFixed(1)} m</strong></span><input id="inGate" type="range" min="1.0" max="6.0" step="0.2" value="${state.calibration.gateWidthM}"></label>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
        <button type="button" class="chip ${state.barrierType === 'sandbag' ? 'on' : ''}" data-btype="sandbag">Sandbag Pyramid</button>
        <button type="button" class="chip ${state.barrierType === 'floodgate' ? 'on' : ''}" data-btype="floodgate">Modular Floodgate</button>
        <button type="button" class="chip primary" id="shWaBtn">${isBm ? 'Salin Kad WhatsApp' : 'Copy WhatsApp Card'}</button>
        <button type="button" class="chip" id="shPngBtn">Save PNG Card</button>
      </div>
      <div class="sheet-sec">Council Triage (${state.selected.council || 'PBT'}) · ${state.siltPct}% Drain Silt</div>
      <div class="list-group" style="padding:10px 12px;font-family:var(--mono);font-size:12px">
        Breached lots: ${triage.breachedCount}/${triage.totalBlocks} · Sandbag Pallets: ${triage.prioritySandbagPallets} (${triage.totalBagsRequired} bags) · Current Barrier: ${barrier.recommendedHeightM.toFixed(2)}m (RM ${barrier.estimatedCostRM})
      </div>
      <div class="sheet-sec">Taman Sri Muda (Dec 18–19, 2021) Historical Benchmark</div>
      <table class="bench-table">
        <thead><tr><th>Stage</th><th>Depth</th><th>Action Output</th></tr></thead>
        <tbody>
          ${SRI_MUDA_2021_BENCHMARK.map((r) => `<tr><td><strong>${r.stage}</strong></td><td>+${r.recordedDepthM.toFixed(2)}m</td><td>${r.predictedAction}</td></tr>`).join('')}
        </tbody>
      </table>
      <p style="font-size:11px;color:var(--muted);margin-top:10px">
        Zero sensitive PII collected (T&amp;Cs Sec. 16.2). Built with ILMUcode · Data: METMalaysia (data.gov.my), Open-Meteo DEM/GloFAS, OSM Nominatim, OpenFreeMap/MapLibre GL · 3D: Three.js (Hi3D .glb ready).
      </p>
    `;

    const bindCal = async () => {
      state.calibration.porchCm = Number($('inPorch').value);
      state.calibration.doorCm = Math.max(state.calibration.porchCm + 5, Number($('inDoor').value));
      state.calibration.socketCm = Number($('inSock').value);
      state.calibration.gateWidthM = Number($('inGate').value);
      saveCal();
      await valleyScene.updateDoorstepLocation({
        demGrid: state.microDem,
        isCampus: state.selected.defaultMode === 'campus',
        calibration: state.calibration,
        highGroundVec: findHighGroundVector(state.microDem),
      });
      renderSimulation();
    };
    ['inPorch', 'inDoor', 'inSock', 'inGate'].forEach((id) => $(id)?.addEventListener('change', bindCal));
    body.querySelectorAll('[data-btype]').forEach((b) => {
      b.addEventListener('click', () => {
        state.barrierType = b.dataset.btype;
        renderSimulation();
      });
    });
    $('shWaBtn')?.addEventListener('click', copyWhatsappCard);
    $('shPngBtn')?.addEventListener('click', downloadPngCard);
  }
}

function setTab(tabName) {
  state.tab = tabName;
  document.body.dataset.tab = tabName;
  document.querySelectorAll('#tabs button').forEach((b) => {
    const on = b.dataset.tab === tabName;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  const showSheet = tabName !== 'map';
  $('sheet').classList.toggle('show', showSheet);
  if (showSheet) renderSheet();
}

function setShot(shotName) {
  state.shot = shotName;
  document.querySelectorAll('.shot').forEach((s) => s.classList.toggle('on', s.dataset.shot === shotName));
  if (state.mapMode === '2d' && shotName === 'dive') {
    setMapMode('3d');
  }
  valleyScene.setShot(shotName, shotName === 'valley' ? null : state.selected);
}

async function setMapMode(mode) {
  state.mapMode = mode;
  document.body.classList.toggle('m2d', mode === '2d');
  document.querySelectorAll('#modeSw button').forEach((b) => {
    const on = b.dataset.map === mode;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
  $('map2d').hidden = mode !== '2d';
  if (mode === '2d') {
    try {
      await map2d.ensureMounted(state.look);
      map2d.updateState({ waterDepthM: getEffectiveDepth(), hiddenBasins: state.hiddenBasins, selectedId: state.selected.id });
    } catch {
      showToast('2D OpenFreeMap unavailable offline — staying in 3D.');
      setMapMode('3d');
    }
  }
}

async function selectHotspot(loc, { openCard = true } = {}) {
  state.selected = { ...loc };
  if (openCard) {
    $('card').classList.add('show');
    document.body.classList.add('card-open');
  }
  renderCard();

  const [demRes, hydroRes] = await Promise.all([
    fetchDemGrid(loc.lat, loc.lon, loc.fallbackDem),
    fetchHydroForecast(loc.lat, loc.lon),
  ]);
  state.microDem = demRes.grid;
  state.microDemLive = demRes.live;
  state.hydro = { ...hydroRes, hourlyRain: Array.from({ length: 72 }, (_, i) => Math.max(0, Number(((hydroRes.rain72hMm / 72) * (0.4 + Math.sin(i * 0.45) ** 2 * 1.4)).toFixed(1)))) };
  renderTimelineBars();

  await valleyScene.updateDoorstepLocation({
    demGrid: state.microDem,
    isCampus: loc.defaultMode === 'campus',
    calibration: state.calibration,
    highGroundVec: findHighGroundVector(state.microDem),
  });

  if (state.mapMode === '2d') map2d.flyTo(loc.lat, loc.lon, 13.2);
  else if (state.shot !== 'dive') valleyScene.setShot('valley', loc);

  renderSimulation();
}

async function copyWhatsappCard() {
  const eff = getEffectiveDepth();
  const breach = evaluateDoorstepBreach(eff, state.calibration);
  const barrier = calculateBarrierSpec(eff, state.calibration, state.barrierType);
  const hg = findHighGroundVector(state.microDem);
  const msg = [
    `🌊 *BanjirFlow · Selangor & KL Prep Card*`,
    `📍 ${state.selected.name} (${hg.pinElevationM} m ASL)`,
    `📏 Simulated Flood: +${eff.toFixed(2)} m | Doorstep: +${breach.thresholds.doorM} m | DB Cutoff: +${breach.thresholds.socketM} m`,
    barrier.exceedsSafeLimit
      ? `🚨 EXCEEDS 0.90 m SAFE LIMIT — Evacuate to ${state.selected.ppsName || 'nearest PPS'} before roads reach +0.35 m.`
      : barrier.needed
        ? `🧱 Barrier: ${barrier.recommendedHeightM} m (${barrier.sandbagCount} × 15kg sandbags, ~RM ${barrier.estimatedCostRM})`
        : `✅ Below doorstep threshold.`,
    `🧭 High Ground: ${hg.distanceM} m ${hg.compassDir} (+${hg.elevationGainM} m higher)`,
    `🔗 ${window.location.href}`,
  ].join('\n');
  try {
    await navigator.clipboard.writeText(msg);
    showToast(state.lang === 'bm' ? 'Kad WhatsApp disalin' : 'WhatsApp Prep Card copied');
  } catch {
    window.prompt('Copy WhatsApp card:', msg);
  }
}

function downloadPngCard() {
  const snap = valleyScene.captureSnapshotDataUrl();
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = 760;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0d1b24';
    ctx.fillRect(0, 0, 1200, 760);
    ctx.drawImage(img, 0, 0, 1200, 560);
    ctx.fillStyle = '#10202b';
    ctx.fillRect(0, 560, 1200, 200);
    const eff = getEffectiveDepth();
    const barrier = calculateBarrierSpec(eff, state.calibration, state.barrierType);
    const hg = findHighGroundVector(state.microDem);
    ctx.fillStyle = '#edf3f6';
    ctx.font = '700 28px "Space Grotesk", sans-serif';
    ctx.fillText(`BanjirFlow · ${state.selected.shortName || state.selected.name} (${state.selected.council || 'Selangor & KL'})`, 32, 608);
    ctx.fillStyle = '#2ee6ff';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(`Flood Rise: +${eff.toFixed(2)} m  ·  Elevation: ${hg.pinElevationM} m ASL  ·  High Ground: ${hg.distanceM}m ${hg.compassDir} (+${hg.elevationGainM}m)`, 32, 650);
    ctx.fillStyle = barrier.exceedsSafeLimit ? '#fca5a5' : '#86efac';
    ctx.font = '600 20px "Space Grotesk", sans-serif';
    ctx.fillText(
      barrier.exceedsSafeLimit
        ? `EVACUATE TO PPS: Exceeds 0.90 m structural barrier limit (${state.selected.ppsName || 'Nearest PPS'}).`
        : barrier.needed
          ? `Defense Spec: ${barrier.recommendedHeightM} m barrier · ${barrier.sandbagCount} sandbags (15kg) · Est. RM ${barrier.estimatedCostRM}`
          : 'Standby: Below front doorstep threshold.',
      32,
      692
    );
    ctx.fillStyle = '#8fa8b8';
    ctx.font = '400 14px "JetBrains Mono", monospace';
    ctx.fillText('Team 6ix7even · ILMUcode: Jom Bina · Zero PII Stored · METMalaysia & Open-Meteo Copernicus DEM', 32, 734);
    const a = document.createElement('a');
    a.download = `banjirflow-${state.selected.id || 'selangor-kl'}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
    showToast('Saved Preparedness Card PNG');
  };
  img.src = snap;
}

// Clock
function updateClock() {
  const now = new Date();
  $('clockT').textContent = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' });
}

// Boot & Wire Controls
function init() {
  // Region selector
  const regSel = $('regionSelect');
  MALAYSIA_REGIONS.forEach((r) => {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = r.status === 'active' ? `${r.shortName} (Live)` : `${r.shortName} (Soon)`;
    opt.disabled = r.status !== 'active';
    regSel.appendChild(opt);
  });

  // Intro screen
  const enterApp = () => {
    document.body.classList.remove('intro-on');
    $('intro').classList.add('gone');
  };
  $('enter').addEventListener('click', enterApp);
  if (urlParams.get('skipIntro') === '1') enterApp();

  // Mode 3D | 2D
  document.querySelectorAll('#modeSw button').forEach((b) => {
    b.addEventListener('click', () => setMapMode(b.dataset.map));
  });

  // View Menu (Light / Tactical / Hacker)
  $('viewBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const open = $('viewMenu').classList.toggle('show');
    $('viewBtn').setAttribute('aria-expanded', String(open));
  });
  document.querySelectorAll('#viewMenu button').forEach((b) => {
    b.addEventListener('click', () => {
      applyLook(b.dataset.view);
      $('viewMenu').classList.remove('show');
      $('viewBtn').setAttribute('aria-expanded', 'false');
    });
  });
  document.addEventListener('click', () => {
    $('viewMenu').classList.remove('show');
    $('viewBtn').setAttribute('aria-expanded', 'false');
  });

  // Language
  document.querySelectorAll('.lang-btn').forEach((b) => {
    b.addEventListener('click', () => applyLang(b.dataset.lang));
  });

  // Brand -> Watch tab
  $('brand').addEventListener('click', () => setTab(state.tab === 'watch' ? 'map' : 'watch'));

  // Bottom tabs
  document.querySelectorAll('#tabs button').forEach((b) => {
    b.addEventListener('click', () => setTab(b.dataset.tab));
  });
  $('sheetX').addEventListener('click', () => setTab('map'));
  $('cardX').addEventListener('click', () => {
    $('card').classList.remove('show');
    document.body.classList.remove('card-open');
  });

  // Dock minimise
  $('dockMin').addEventListener('click', () => document.body.classList.add('dock-min'));
  $('dockOpen').addEventListener('click', () => document.body.classList.remove('dock-min'));

  // Camera shots
  document.querySelectorAll('.shot').forEach((s) => {
    s.addEventListener('click', () => setShot(s.dataset.shot));
  });

  // Sliders
  $('waterSlider').addEventListener('input', () => {
    state.waterDepthM = Number($('waterSlider').value);
    renderSimulation();
  });
  $('siltSlider').addEventListener('input', () => {
    state.siltPct = Number($('siltSlider').value);
    renderSimulation();
  });

  // 72h Timeline & Dec 2021 Replay
  $('timeSlider').addEventListener('input', () => {
    state.timelineHour = Number($('timeSlider').value);
    $('tlNow').textContent = `+${state.timelineHour}h`;
    const rainSlice = (state.hydro.hourlyRain || []).slice(0, state.timelineHour + 1);
    const cumRain = rainSlice.reduce((a, b) => a + b, 0);
    const est = estimateForecastSurge({
      rain24hMm: cumRain,
      rain72hMm: state.hydro.rain72hMm,
      riverDischargeMaxM3s: state.hydro.riverDischargeMaxM3s,
      demGrid: state.microDem,
      drainBlockagePct: state.siltPct,
    });
    state.waterDepthM = est.predictedDepthM;
    renderSimulation();
  });

  $('liveForecastBtn').addEventListener('click', () => {
    const est = estimateForecastSurge({
      rain24hMm: state.hydro.rain24hMm,
      rain72hMm: state.hydro.rain72hMm,
      riverDischargeMaxM3s: state.hydro.riverDischargeMaxM3s,
      demGrid: state.microDem,
      drainBlockagePct: state.siltPct,
    });
    state.waterDepthM = est.predictedDepthM;
    renderSimulation();
    showToast(`72h Forecast Surge: +${est.predictedDepthM.toFixed(2)} m`);
  });

  $('sriMudaReplayBtn').addEventListener('click', () => {
    const sri = PRESETS.find((p) => p.id === 'sri-muda');
    state.waterDepthM = 1.85;
    if (sri) selectHotspot(sri, { openCard: true });
    showToast('Replaying Taman Sri Muda Dec 2021 Peak (+1.85 m)');
  });

  let playTimer = null;
  $('playBtn').addEventListener('click', () => {
    state.playing = !state.playing;
    $('playBtn').classList.toggle('on', state.playing);
    $('playBtn').textContent = state.playing ? 'Pause' : 'Play';
    clearInterval(playTimer);
    if (state.playing) {
      playTimer = setInterval(() => {
        state.waterDepthM = state.waterDepthM >= 2.2 ? 0.0 : Number((state.waterDepthM + 0.05).toFixed(2));
        renderSimulation();
      }, 180);
    }
  });

  // Selangor & KL Address Search
  $('searchForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = $('searchInput').value.trim();
    if (!q) return;
    const box = $('searchResults');
    box.hidden = false;
    box.innerHTML = `<div class="search-item">Searching Selangor &amp; KL…</div>`;
    try {
      const results = await geocodeMalaysia(q, { boundedToKV: true });
      if (!results.length) {
        box.innerHTML = `<div class="search-item">No match in Selangor &amp; KL. Try a taman or postcode (e.g. 40400, Kajang).</div>`;
        return;
      }
      box.innerHTML = '';
      results.forEach((r) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'search-item';
        b.textContent = r.name;
        b.addEventListener('click', () => {
          box.hidden = true;
          $('searchInput').value = r.shortName;
          selectHotspot({
            id: 'custom-pin',
            name: r.name,
            shortName: r.shortName,
            council: 'Selangor / KL',
            riverBasin: `${r.lat.toFixed(4)}, ${r.lon.toFixed(4)}`,
            ppsName: 'Nearest High Ground / PPS',
            lat: r.lat,
            lon: r.lon,
            baseElevM: 18,
            defaultMode: 'doorstep',
            fallbackDem: null,
          });
        });
        box.appendChild(b);
      });
    } catch {
      box.innerHTML = `<div class="search-item">Geocoder unavailable offline.</div>`;
    }
  });

  $('gpsBtn').addEventListener('click', () => {
    if (!navigator.geolocation) return showToast('Geolocation unavailable.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        selectHotspot({
          id: 'gps-pin',
          name: `My GPS Pin (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`,
          shortName: 'My GPS Pin',
          council: 'Selangor / KL',
          riverBasin: 'Live GPS Basin',
          ppsName: 'Nearest High Ground / PPS',
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          baseElevM: 18,
          defaultMode: 'doorstep',
          fallbackDem: null,
        });
      },
      () => showToast('Location permission denied.')
    );
  });

  initLabels();
  renderLegend();
  applyLook(state.look);
  applyLang(state.lang);
  updateClock();
  setInterval(updateClock, 15000);
  updateLabelsLoop();

  fetchMetMalaysiaWarnings().then((res) => {
    state.metWarnings = res.warnings;
    $('nWarnings').textContent = String(res.warnings.length);
  });

  selectHotspot(PRESETS[0], { openCard: false });
}

init();
