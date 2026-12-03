import './style.css';
import { PRESETS, SRI_MUDA_2021_BENCHMARK } from './data/presets.js';
import {
  evaluateDoorstepBreach,
  calculateBarrierSpec,
  findHighGroundVector,
  evaluateCouncilTriage,
  estimateForecastSurge,
} from './lib/floodEngine.js';
import {
  fetchMetMalaysiaWarnings,
  fetchDemGrid,
  fetchHydroForecast,
  geocodeMalaysia,
} from './lib/liveApis.js';
import { FloodSceneController } from './scene/floodScene.js';
import { I18N } from './i18n.js';

const STORAGE_KEY = 'banjirsim3d_calibration_v1';

function loadSavedCalibration() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const savedCal = loadSavedCalibration();
const urlParams = new URLSearchParams(window.location.search);

const state = {
  lang: urlParams.get('lang') === 'bm' ? 'bm' : 'en',
  mode: ['doorstep', 'campus', 'council'].includes(urlParams.get('mode')) ? urlParams.get('mode') : 'doorstep',
  barrierType: 'sandbag',
  waterDepthM: Number.isFinite(Number(urlParams.get('water'))) && urlParams.has('water')
    ? Number(urlParams.get('water'))
    : 1.2,
  drainBlockagePct: 20,
  monsoonWatch: false,
  location: {
    id: PRESETS[0].id,
    name: PRESETS[0].name,
    shortName: PRESETS[0].shortName,
    council: PRESETS[0].council,
    ppsName: PRESETS[0].ppsName,
    riverBasin: PRESETS[0].riverBasin,
    lat: PRESETS[0].lat,
    lon: PRESETS[0].lon,
    fallbackDem: PRESETS[0].fallbackDem,
  },
  demGrid: [...PRESETS[0].fallbackDem],
  demLive: false,
  hydro: {
    live: false,
    rain24hMm: 18.5,
    rain72hMm: 52.0,
    riverDischargeMaxM3s: 45.0,
  },
  metWarnings: [],
  calibration: {
    porchCm: Number(urlParams.get('porch')) || savedCal?.porchCm || 15,
    doorCm: Number(urlParams.get('door')) || savedCal?.doorCm || 30,
    socketCm: Number(urlParams.get('socket')) || savedCal?.socketCm || 45,
    gateWidthM: Number(urlParams.get('gate')) || savedCal?.gateWidthM || 3.2,
  },
};

// DOM References
const el = {
  presetSelect: document.getElementById('presetSelect'),
  searchForm: document.getElementById('searchForm'),
  searchInput: document.getElementById('searchInput'),
  searchResults: document.getElementById('searchResults'),
  gpsBtn: document.getElementById('gpsBtn'),
  metBannerText: document.getElementById('metBannerText'),
  activePlaceName: document.getElementById('activePlaceName'),
  activeMetaLine: document.getElementById('activeMetaLine'),
  waterSlider: document.getElementById('waterSlider'),
  gaugeDepthValue: document.getElementById('gaugeDepthValue'),
  gaugeSeverityPill: document.getElementById('gaugeSeverityPill'),
  hydroTelemetry: document.getElementById('hydroTelemetry'),
  simForecastBtn: document.getElementById('simForecastBtn'),
  doorstepSection: document.getElementById('doorstepSection'),
  campusSection: document.getElementById('campusSection'),
  councilSection: document.getElementById('councilSection'),
  campusChecklist: document.getElementById('campusChecklist'),
  councilAuthority: document.getElementById('councilAuthority'),
  councilMetrics: document.getElementById('councilMetrics'),
  blockageInput: document.getElementById('blockageInput'),
  blockageVal: document.getElementById('blockageVal'),
  porchInput: document.getElementById('porchInput'),
  doorInput: document.getElementById('doorInput'),
  socketInput: document.getElementById('socketInput'),
  gateInput: document.getElementById('gateInput'),
  porchVal: document.getElementById('porchVal'),
  doorVal: document.getElementById('doorVal'),
  socketVal: document.getElementById('socketVal'),
  gateVal: document.getElementById('gateVal'),
  insideDepthBadge: document.getElementById('insideDepthBadge'),
  breachList: document.getElementById('breachList'),
  barrierSpecBox: document.getElementById('barrierSpecBox'),
  evacGainBadge: document.getElementById('evacGainBadge'),
  evacBox: document.getElementById('evacBox'),
  monsoonAlertToggle: document.getElementById('monsoonAlertToggle'),
  monsoonWatchStatus: document.getElementById('monsoonWatchStatus'),
  copyWhatsappBtn: document.getElementById('copyWhatsappBtn'),
  downloadPngBtn: document.getElementById('downloadPngBtn'),
  benchmarkBtn: document.getElementById('benchmarkBtn'),
  benchmarkModal: document.getElementById('benchmarkModal'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  benchmarkTableBody: document.getElementById('benchmarkTableBody'),
  abStartBtn: document.getElementById('abStartBtn'),
  abStopBtn: document.getElementById('abStopBtn'),
  abTimerReadout: document.getElementById('abTimerReadout'),
  abResultNote: document.getElementById('abResultNote'),
  toast: document.getElementById('toast'),
};

const sceneCtrl = new FloodSceneController(document.getElementById('viewport3d'));

function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    el.toast.hidden = true;
  }, 2600);
}

function saveCalibration() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.calibration));
  } catch {
    // Ignore private-mode storage errors
  }
}

function syncUrlParams() {
  const next = new URLSearchParams();
  if (state.location.id) next.set('preset', state.location.id);
  else {
    next.set('lat', state.location.lat.toFixed(4));
    next.set('lon', state.location.lon.toFixed(4));
  }
  next.set('mode', state.mode);
  next.set('water', state.waterDepthM.toFixed(2));
  if (state.lang === 'bm') next.set('lang', 'bm');
  window.history.replaceState(null, '', `?${next.toString()}`);
}

function applyTranslations() {
  const dict = I18N[state.lang] || I18N.en;
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.getAttribute('data-i18n');
    if (dict[key]) node.textContent = dict[key];
  });
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lang === state.lang);
  });
  renderMetBanner();
  renderAnalysis();
}

function renderMetBanner() {
  if (!state.metWarnings.length) {
    el.metBannerText.textContent =
      state.lang === 'bm'
        ? 'METMalaysia (data.gov.my): Tiada amaran aktif baharu atau mod luar talian.'
        : 'METMalaysia (data.gov.my): No active warnings or offline fallback mode.';
    return;
  }
  const top = state.metWarnings[0];
  const title = state.lang === 'bm' ? top.titleBm : top.titleEn;
  const heading = state.lang === 'bm' ? top.headingBm : top.headingEn;
  const issued = top.issued ? top.issued.replace('T', ' ').slice(0, 16) : '';
  el.metBannerText.textContent = `METMalaysia Live (${issued}): ${title} — ${heading}`;
}

function renderAnalysis() {
  const dict = I18N[state.lang] || I18N.en;
  const isBm = state.lang === 'bm';
  const effectiveDepth =
    state.mode === 'council'
      ? state.waterDepthM + (state.drainBlockagePct / 100) * 0.4
      : state.waterDepthM;

  const breach = evaluateDoorstepBreach(effectiveDepth, state.calibration);
  const barrier = calculateBarrierSpec(effectiveDepth, state.calibration, state.barrierType);
  const highGround = findHighGroundVector(state.demGrid);
  const forecast = estimateForecastSurge({
    rain24hMm: state.hydro.rain24hMm,
    rain72hMm: state.hydro.rain72hMm,
    riverDischargeMaxM3s: state.hydro.riverDischargeMaxM3s,
    demGrid: state.demGrid,
    drainBlockagePct: state.drainBlockagePct,
  });

  // Update 3D water & barrier meshes
  sceneCtrl.updateWaterAndBarrier(effectiveDepth, barrier);

  // Staff gauge readout
  el.waterSlider.value = state.waterDepthM.toFixed(2);
  el.gaugeDepthValue.textContent = `+${effectiveDepth.toFixed(2)} m`;
  el.gaugeSeverityPill.className = `severity-badge sev-${breach.severity}`;
  const sevMap = {
    safe: dict.sevSafe,
    alert: dict.sevAlert,
    warning: dict.sevWarning,
    danger: dict.sevDanger,
    evacuate: dict.sevEvacuate,
  };
  el.gaugeSeverityPill.textContent = sevMap[breach.severity] || breach.severity;

  // Location & telemetry HUD
  el.activePlaceName.textContent = state.location.name;
  el.activeMetaLine.textContent = `${highGround.pinElevationM.toFixed(1)} m ASL · ${
    state.demLive ? 'Live Copernicus DEM' : 'Cached DEM'
  } · ${state.location.riverBasin || 'Malaysia Basin'}`;
  el.hydroTelemetry.textContent = `72h Rain: ${state.hydro.rain72hMm} mm · River Qmax: ${state.hydro.riverDischargeMaxM3s} m³/s · Forecast Surge: +${forecast.predictedDepthM.toFixed(2)} m (${forecast.riskLabel})`;

  // Calibration labels
  el.porchVal.textContent = `${state.calibration.porchCm} cm`;
  el.doorVal.textContent = `${state.calibration.doorCm} cm`;
  el.socketVal.textContent = `${state.calibration.socketCm} cm`;
  el.gateVal.textContent = `${state.calibration.gateWidthM.toFixed(1)} m`;
  el.blockageVal.textContent = `${state.drainBlockagePct}%`;

  // Mode panels visibility
  el.doorstepSection.hidden = state.mode !== 'doorstep';
  el.campusSection.hidden = state.mode !== 'campus';
  el.councilSection.hidden = state.mode !== 'council';

  // Doorstep Breach Checklist
  el.insideDepthBadge.textContent = isBm
    ? `Dalam rumah: ${breach.depthInsideHouseM.toFixed(2)} m`
    : `Inside floor: ${breach.depthInsideHouseM.toFixed(2)} m`;

  const rows = [
    {
      label: isBm ? `Anjung kereta (+${breach.thresholds.porchM.toFixed(2)} m)` : `Car porch slab (+${breach.thresholds.porchM.toFixed(2)} m)`,
      state: breach.flags.porchFlooded ? 'warn' : 'ok',
      status: breach.flags.porchFlooded ? (isBm ? 'Dinaiki air' : 'Flooded') : (isBm ? 'Kering' : 'Clear'),
    },
    {
      label: isBm ? `Ambang pintu depan (+${breach.thresholds.doorM.toFixed(2)} m)` : `Front doorstep entry (+${breach.thresholds.doorM.toFixed(2)} m)`,
      state: breach.flags.doorBreached ? 'bad' : 'ok',
      status: breach.flags.doorBreached
        ? `+${breach.depthInsideHouseM.toFixed(2)} m ${isBm ? 'masuk' : 'breach'}`
        : isBm ? 'Selamat' : 'Dry',
    },
    {
      label: isBm ? `Suis Utama / DB & Soket (+${breach.thresholds.socketM.toFixed(2)} m)` : `Main DB / Wall sockets (+${breach.thresholds.socketM.toFixed(2)} m)`,
      state: breach.flags.electricalCutoff ? 'bad' : 'ok',
      status: breach.flags.electricalCutoff ? (isBm ? 'MATIKAN ELCB/DB' : 'CUT POWER NOW') : (isBm ? 'Normal' : 'Safe'),
    },
    {
      label: isBm ? 'Had kenderaan (+0.35 m redah / +0.60 m hanyut)' : 'Vehicle limit (+0.35 m wade / +0.60 m float)',
      state: breach.flags.carFloatRisk ? 'bad' : breach.flags.carWadingRisk ? 'warn' : 'ok',
      status: breach.flags.carFloatRisk
        ? (isBm ? 'Risiko hanyut' : 'Float hazard')
        : breach.flags.carWadingRisk
          ? (isBm ? 'Alihkan kereta' : 'Move car now')
          : (isBm ? 'Selamat' : 'Clear'),
    },
  ];

  el.breachList.innerHTML = rows
    .map(
      (r) =>
        `<li class="status-row ${r.state}"><span>${r.label}</span><strong class="mono-inline">${r.status}</strong></li>`
    )
    .join('');

  // Campus Drill Checklist
  if (state.mode === 'campus') {
    const campusRows = [
      {
        label: 'Ground-floor labs & server UPS cutoff (+0.30 m)',
        state: effectiveDepth >= 0.3 ? 'bad' : 'ok',
        status: effectiveDepth >= 0.3 ? 'Isolate Power' : 'Normal',
      },
      {
        label: 'Elevator pits & basement carpark closure (+0.20 m)',
        state: effectiveDepth >= 0.2 ? 'warn' : 'ok',
        status: effectiveDepth >= 0.2 ? 'Lock Lifts at L3' : 'Open',
      },
      {
        label: 'Step-free evacuation via Level 3 Atrium Skybridge',
        state: 'ok',
        status: 'Dry Route',
      },
    ];
    el.campusChecklist.innerHTML = campusRows
      .map(
        (r) =>
          `<li class="status-row ${r.state}"><span>${r.label}</span><strong class="mono-inline">${r.status}</strong></li>`
      )
      .join('');
  }

  // Council Triage Metrics
  if (state.mode === 'council') {
    const triage = evaluateCouncilTriage(state.demGrid, state.waterDepthM, state.drainBlockagePct, state.calibration.doorCm);
    el.councilAuthority.textContent = state.location.council || 'Local Council (PBT)';
    el.councilMetrics.innerHTML = `
      <div class="spec-cell"><span>Breached lots</span><strong style="color:var(--danger)">${triage.breachedCount}/${triage.totalBlocks}</strong></div>
      <div class="spec-cell"><span>Porch warning</span><strong style="color:var(--alert)">${triage.porchRiskCount}</strong></div>
      <div class="spec-cell"><span>Dispatch pallets</span><strong>${triage.prioritySandbagPallets} (${triage.totalBagsRequired} bags)</strong></div>
    `;
  }

  // Barrier Defense Specification
  if (!barrier.needed) {
    el.barrierSpecBox.innerHTML = isBm
      ? `<p class="body-copy" style="margin:0">Air masih di bawah ambang pintu (+${breach.thresholds.doorM.toFixed(2)} m). Sediakan beg pasir sebagai langkah berjaga-jaga.</p>`
      : `<p class="body-copy" style="margin:0">Water is below front doorstep (+${breach.thresholds.doorM.toFixed(2)} m). Keep drainage clear and monitor METMalaysia advisories.</p>`;
  } else {
    const overtopWarning = barrier.exceedsSafeLimit
      ? `<p class="evac-warning">${
          isBm
            ? 'AMARAN: Melebihi had struktur benteng 0.90 m — tekanan hidrostatik boleh merobohkan pintu. Pindah ke PPS sebelum paras air mencecah +0.35 m!'
            : 'WARNING: Exceeds 0.90 m residential barrier limit — hydrostatic pressure risks door/wall failure. Evacuate to PPS before roads reach +0.35 m!'
        }</p>`
      : '';

    el.barrierSpecBox.innerHTML = `
      ${overtopWarning}
      <div class="spec-grid">
        <div class="spec-cell">
          <span>${isBm ? 'Tinggi benteng' : 'Barrier height'}</span>
          <strong>${barrier.recommendedHeightM.toFixed(2)} m</strong>
        </div>
        <div class="spec-cell">
          <span>${state.barrierType === 'sandbag' ? (isBm ? 'Beg pasir 15kg' : '15kg sandbags') : (isBm ? 'Lebar panel' : 'Gate span')}</span>
          <strong>${state.barrierType === 'sandbag' ? `${barrier.sandbagCount} bags` : `${state.calibration.gateWidthM.toFixed(1)} m`}</strong>
        </div>
        <div class="spec-cell">
          <span>${isBm ? 'Anggaran kos' : 'Est. cost'}</span>
          <strong>RM ${barrier.estimatedCostRM}</strong>
        </div>
      </div>
      <p class="subtle-note" style="margin:8px 0 0">
        ${
          state.barrierType === 'sandbag'
            ? `${barrier.courses} staggered courses + ${barrier.polytheneLengthM} m heavy-duty polythene sheeting across ${state.calibration.gateWidthM.toFixed(1)} m entry.`
            : `Modular aluminum stop-log barrier (${barrier.recommendedHeightM.toFixed(2)} m × ${state.calibration.gateWidthM.toFixed(1)} m) with EPDM side seals.`
        }
      </p>
    `;
  }

  // High-Ground & PPS Evacuation Box
  el.evacGainBadge.textContent = `+${highGround.elevationGainM.toFixed(1)} m higher`;
  el.evacBox.innerHTML = `
    <div><strong>${state.location.ppsName || 'Nearest High Ground / PPS'}</strong></div>
    <div class="mono-meta" style="margin-top:4px">
      ${isBm ? 'Arah tanah tinggi' : 'High-ground vector'}: ${highGround.distanceM} m ${highGround.compassDir} (${highGround.bearingDeg}°) · ${highGround.bestElevationM.toFixed(1)} m ASL
    </div>
  `;

  // Pre-monsoon watch status
  if (state.monsoonWatch) {
    const exceeds = forecast.predictedDepthM >= breach.thresholds.doorM;
    el.monsoonWatchStatus.textContent = exceeds
      ? `ALERT: +${forecast.predictedDepthM.toFixed(2)} m`
      : `Clear (+${forecast.predictedDepthM.toFixed(2)} m)`;
    el.monsoonWatchStatus.style.color = exceeds ? 'var(--danger)' : 'var(--safe)';
  } else {
    el.monsoonWatchStatus.textContent = 'Off';
    el.monsoonWatchStatus.style.color = 'var(--silt-muted)';
  }

  syncUrlParams();
}

async function selectLocation(loc, overrideWaterM = null) {
  state.location = { ...loc };
  if (overrideWaterM !== null) state.waterDepthM = overrideWaterM;
  el.activeMetaLine.textContent = 'Fetching live Copernicus DEM & Open-Meteo river discharge…';

  const [demRes, hydroRes] = await Promise.all([
    fetchDemGrid(loc.lat, loc.lon, loc.fallbackDem),
    fetchHydroForecast(loc.lat, loc.lon),
  ]);

  state.demGrid = demRes.grid;
  state.demLive = demRes.live;
  state.hydro = hydroRes;

  const highGround = findHighGroundVector(state.demGrid);
  await sceneCtrl.updateLocation({
    demGrid: state.demGrid,
    mode: state.mode,
    calibration: state.calibration,
    highGroundVec: highGround,
  });

  renderAnalysis();
}

function buildWhatsappSummary() {
  const breach = evaluateDoorstepBreach(state.waterDepthM, state.calibration);
  const barrier = calculateBarrierSpec(state.waterDepthM, state.calibration, state.barrierType);
  const highGround = findHighGroundVector(state.demGrid);
  const shareUrl = window.location.href;

  if (state.lang === 'bm') {
    return [
      `🌊 *Kad Persediaan Banjir — BanjirSim 3D*`,
      `📍 Lokasi: ${state.location.name} (${highGround.pinElevationM} m ASL)`,
      `📏 Simulasi Paras Air: +${state.waterDepthM.toFixed(2)} m (${I18N.bm[`sev${breach.severity[0].toUpperCase() + breach.severity.slice(1)}`] || breach.severity})`,
      `🚪 Ambang Pintu: +${breach.thresholds.doorM.toFixed(2)} m | Matikan DB/Soket: +${breach.thresholds.socketM.toFixed(2)} m`,
      barrier.exceedsSafeLimit
        ? `🚨 *MELEBIHI HAD BENTENG 0.90 m* — Sila berpindah ke ${state.location.ppsName || 'PPS terdekat'} sebelum jalan dinaiki +0.35 m.`
        : barrier.needed
          ? `🧱 Spesifikasi Benteng: ${barrier.recommendedHeightM.toFixed(2)} m (${barrier.sandbagCount} beg pasir 15kg, ~RM ${barrier.estimatedCostRM})`
          : `✅ Status: Masih di bawah ambang pintu depan.`,
      `🧭 Tanah Tinggi Terdekat: ${highGround.distanceM} m ke arah ${highGround.compassDir} (+${highGround.elevationGainM} m lebih tinggi)`,
      `🔗 Buka simulasi 3D: ${shareUrl}`,
    ].join('\n');
  }

  return [
    `🌊 *Monsoon Preparedness Card — BanjirSim 3D*`,
    `📍 Location: ${state.location.name} (${highGround.pinElevationM} m ASL)`,
    `📏 Simulated Flood Depth: +${state.waterDepthM.toFixed(2)} m`,
    `🚪 First Doorstep Breach: +${breach.thresholds.doorM.toFixed(2)} m | Cut Main DB/Power: +${breach.thresholds.socketM.toFixed(2)} m`,
    barrier.exceedsSafeLimit
      ? `🚨 *EXCEEDS 0.90 m SAFE BARRIER LIMIT* — Evacuate to ${state.location.ppsName || 'nearest PPS'} before roads pass +0.35 m.`
      : barrier.needed
        ? `🧱 Barrier Spec: ${barrier.recommendedHeightM.toFixed(2)} m high (${barrier.sandbagCount} × 15kg sandbags across ${state.calibration.gateWidthM.toFixed(1)} m gate, ~RM ${barrier.estimatedCostRM})`
        : `✅ Status: Below front doorstep threshold.`,
    `🧭 Nearest High Ground: ${highGround.distanceM} m ${highGround.compassDir} (+${highGround.elevationGainM} m higher)`,
    `🔗 Open live 3D simulation: ${shareUrl}`,
  ].join('\n');
}

function downloadPreparednessPng() {
  const snapshotUrl = sceneCtrl.captureSnapshotDataUrl();
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    const w = 1200;
    const h = 760;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0d1b24';
    ctx.fillRect(0, 0, w, h);

    // Draw 3D snapshot cleanly
    ctx.drawImage(img, 0, 0, w, 540);

    // Bottom engineering spec strip
    ctx.fillStyle = '#12232e';
    ctx.fillRect(0, 540, w, 220);
    ctx.strokeStyle = '#223b4b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 540);
    ctx.lineTo(w, 540);
    ctx.stroke();

    const breach = evaluateDoorstepBreach(state.waterDepthM, state.calibration);
    const barrier = calculateBarrierSpec(state.waterDepthM, state.calibration, state.barrierType);
    const highGround = findHighGroundVector(state.demGrid);

    ctx.fillStyle = '#edf3f6';
    ctx.font = '700 28px "Space Grotesk", sans-serif';
    ctx.fillText(`BanjirSim 3D · ${state.location.shortName || state.location.name}`, 32, 588);

    ctx.fillStyle = '#1ca3de';
    ctx.font = '600 26px "IBM Plex Mono", monospace';
    ctx.fillText(`Water Rise: +${state.waterDepthM.toFixed(2)} m  (${highGround.pinElevationM} m ASL)`, 32, 628);

    ctx.fillStyle = '#cfe3ee';
    ctx.font = '500 20px "IBM Plex Sans", sans-serif';
    const line1 = `Doorstep Breach: +${breach.thresholds.doorM.toFixed(2)} m  |  Cut Main DB: +${breach.thresholds.socketM.toFixed(2)} m  |  High Ground: ${highGround.distanceM}m ${highGround.compassDir} (+${highGround.elevationGainM}m)`;
    const line2 = barrier.exceedsSafeLimit
      ? `EVACUATE TO PPS: Exceeds 0.90 m safe residential sandbag hydrostatic limit (${state.location.ppsName || 'Nearest PPS'}).`
      : barrier.needed
        ? `Defense Spec: ${barrier.recommendedHeightM.toFixed(2)} m barrier · ${barrier.sandbagCount} sandbags (15kg) · Est. RM ${barrier.estimatedCostRM}`
        : `Standby: Below doorstep threshold. Monitor live METMalaysia advisories.`;
    ctx.fillText(line1, 32, 672);
    ctx.fillStyle = barrier.exceedsSafeLimit ? '#fca5a5' : '#86efac';
    ctx.fillText(line2, 32, 708);

    ctx.fillStyle = '#8fa8b8';
    ctx.font = '400 14px "IBM Plex Mono", monospace';
    ctx.fillText('Team 6ix7even · ILMUcode: Jom Bina · Zero PII Stored · Data: METMalaysia & Open-Meteo DEM', 32, 742);

    const a = document.createElement('a');
    a.download = `banjirsim-3d-${state.location.id || 'pin'}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    showToast(state.lang === 'bm' ? 'Kad PNG berjaya disimpan' : 'Saved Preparedness Card PNG');
  };
  img.src = snapshotUrl;
}

// Wire up UI controls
function initUI() {
  // Populate presets
  PRESETS.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.shortName} (${p.state})`;
    el.presetSelect.appendChild(opt);
  });

  // Restore URL preset if provided
  const urlPreset = PRESETS.find((p) => p.id === urlParams.get('preset'));
  if (urlPreset) {
    state.location = { ...urlPreset };
    el.presetSelect.value = urlPreset.id;
  }

  // Sync initial slider values
  el.porchInput.value = state.calibration.porchCm;
  el.doorInput.value = state.calibration.doorCm;
  el.socketInput.value = state.calibration.socketCm;
  el.gateInput.value = state.calibration.gateWidthM;
  el.waterSlider.value = state.waterDepthM;

  el.presetSelect.addEventListener('change', () => {
    const p = PRESETS.find((item) => item.id === el.presetSelect.value);
    if (!p) return;
    state.mode = p.defaultMode;
    document.querySelectorAll('.mode-tab').forEach((tab) => {
      const active = tab.dataset.mode === state.mode;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    selectLocation(p, p.defaultWaterM);
  });

  el.waterSlider.addEventListener('input', () => {
    state.waterDepthM = Number(el.waterSlider.value);
    renderAnalysis();
  });

  document.querySelectorAll('.chip[data-depth]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.waterDepthM = Number(chip.dataset.depth);
      renderAnalysis();
    });
  });

  el.simForecastBtn.addEventListener('click', () => {
    const forecast = estimateForecastSurge({
      rain24hMm: state.hydro.rain24hMm,
      rain72hMm: state.hydro.rain72hMm,
      riverDischargeMaxM3s: state.hydro.riverDischargeMaxM3s,
      demGrid: state.demGrid,
      drainBlockagePct: state.drainBlockagePct,
    });
    state.waterDepthM = forecast.predictedDepthM;
    renderAnalysis();
    showToast(`Applied 72h Forecast Surge: +${forecast.predictedDepthM.toFixed(2)} m (${forecast.riskLabel})`);
  });

  document.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.addEventListener('click', async () => {
      state.mode = tab.dataset.mode;
      document.querySelectorAll('.mode-tab').forEach((t) => {
        const active = t.dataset.mode === state.mode;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      if (state.mode === 'campus' && state.location.id !== 'apu-bukit-jalil') {
        const apu = PRESETS.find((p) => p.id === 'apu-bukit-jalil');
        if (apu) {
          el.presetSelect.value = apu.id;
          await selectLocation(apu, apu.defaultWaterM);
          return;
        }
      }
      await sceneCtrl.updateLocation({
        demGrid: state.demGrid,
        mode: state.mode,
        calibration: state.calibration,
        highGroundVec: findHighGroundVector(state.demGrid),
      });
      renderAnalysis();
    });
  });

  document.querySelectorAll('.cam-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.cam-btn').forEach((b) => b.classList.toggle('active', b === btn));
      sceneCtrl.setCameraPreset(btn.dataset.cam);
    });
  });

  document.querySelectorAll('.seg-btn[data-barrier]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.barrierType = btn.dataset.barrier;
      document.querySelectorAll('.seg-btn[data-barrier]').forEach((b) => b.classList.toggle('active', b === btn));
      renderAnalysis();
    });
  });

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.lang = btn.dataset.lang;
      applyTranslations();
    });
  });

  // House Calibration inputs
  const onCalibrationChange = async () => {
    state.calibration.porchCm = Number(el.porchInput.value);
    state.calibration.doorCm = Math.max(state.calibration.porchCm + 5, Number(el.doorInput.value));
    el.doorInput.value = state.calibration.doorCm;
    state.calibration.socketCm = Number(el.socketInput.value);
    state.calibration.gateWidthM = Number(el.gateInput.value);
    saveCalibration();
    await sceneCtrl.updateLocation({
      demGrid: state.demGrid,
      mode: state.mode,
      calibration: state.calibration,
      highGroundVec: findHighGroundVector(state.demGrid),
    });
    renderAnalysis();
  };

  [el.porchInput, el.doorInput, el.socketInput, el.gateInput].forEach((inp) => {
    inp.addEventListener('change', onCalibrationChange);
    inp.addEventListener('input', () => {
      el.porchVal.textContent = `${el.porchInput.value} cm`;
      el.doorVal.textContent = `${el.doorInput.value} cm`;
      el.socketVal.textContent = `${el.socketInput.value} cm`;
      el.gateVal.textContent = `${Number(el.gateInput.value).toFixed(1)} m`;
    });
  });

  el.blockageInput.addEventListener('input', () => {
    state.drainBlockagePct = Number(el.blockageInput.value);
    renderAnalysis();
  });

  el.monsoonAlertToggle.addEventListener('change', () => {
    state.monsoonWatch = el.monsoonAlertToggle.checked;
    renderAnalysis();
  });

  // Address / Postcode Search
  el.searchForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const q = el.searchInput.value.trim();
    if (!q) return;
    el.searchResults.hidden = false;
    el.searchResults.innerHTML = `<div class="search-item">Searching Malaysia addresses…</div>`;
    try {
      const results = await geocodeMalaysia(q);
      if (!results.length) {
        el.searchResults.innerHTML = `<div class="search-item">No Malaysian match found. Try a taman name or postcode (e.g. 40400).</div>`;
        return;
      }
      el.searchResults.innerHTML = '';
      results.forEach((item) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'search-item';
        b.textContent = item.name;
        b.addEventListener('click', () => {
          el.searchResults.hidden = true;
          el.searchInput.value = item.shortName;
          selectLocation({
            id: '',
            name: item.name,
            shortName: item.shortName,
            council: 'Local Council (PBT)',
            ppsName: 'Nearest High Ground / PPS',
            riverBasin: `${item.lat.toFixed(4)}, ${item.lon.toFixed(4)}`,
            lat: item.lat,
            lon: item.lon,
            fallbackDem: null,
          });
        });
        el.searchResults.appendChild(b);
      });
    } catch {
      el.searchResults.innerHTML = `<div class="search-item">Geocoder unavailable right now. Use a preset or GPS.</div>`;
    }
  });

  document.addEventListener('click', (ev) => {
    if (!el.searchForm.contains(ev.target) && !el.searchResults.contains(ev.target)) {
      el.searchResults.hidden = true;
    }
  });

  // My GPS Geolocation
  el.gpsBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      showToast('Browser geolocation unavailable.');
      return;
    }
    showToast('Requesting GPS pin…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        selectLocation({
          id: '',
          name: `My Pinned Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
          shortName: 'My GPS Pin',
          council: 'Local Council (PBT)',
          ppsName: 'Nearest High Ground / PPS',
          riverBasin: 'Live GPS Elevation Basin',
          lat: latitude,
          lon: longitude,
          fallbackDem: null,
        });
      },
      () => showToast('Location permission denied — use Search or Presets.'),
      { enableHighAccuracy: true, timeout: 7000 }
    );
  });

  // Export & Share
  el.copyWhatsappBtn.addEventListener('click', async () => {
    const text = buildWhatsappSummary();
    try {
      await navigator.clipboard.writeText(text);
      showToast(state.lang === 'bm' ? 'Kad WhatsApp disalin ke papan keratan' : 'WhatsApp Prep Card copied to clipboard');
    } catch {
      window.prompt('Copy WhatsApp summary:', text);
    }
  });

  el.downloadPngBtn.addEventListener('click', downloadPreparednessPng);

  // Benchmark & A/B Comprehension Timer Modal
  el.benchmarkTableBody.innerHTML = SRI_MUDA_2021_BENCHMARK.map(
    (row) => `
      <tr>
        <td><strong>${row.stage}</strong></td>
        <td class="mono-inline">+${row.recordedDepthM.toFixed(2)} m</td>
        <td>${row.predictedAction}</td>
        <td>${row.observedDec2021}</td>
      </tr>
    `
  ).join('');

  el.benchmarkBtn.addEventListener('click', () => el.benchmarkModal.showModal());
  el.closeModalBtn.addEventListener('click', () => el.benchmarkModal.close());

  let abStartMs = 0;
  let abInterval = null;
  el.abStartBtn.addEventListener('click', () => {
    abStartMs = performance.now();
    el.abStartBtn.disabled = true;
    el.abStopBtn.disabled = false;
    abInterval = setInterval(() => {
      el.abTimerReadout.textContent = `${((performance.now() - abStartMs) / 1000).toFixed(1)} s`;
    }, 100);
  });
  el.abStopBtn.addEventListener('click', () => {
    clearInterval(abInterval);
    const elapsed = ((performance.now() - abStartMs) / 1000).toFixed(1);
    el.abTimerReadout.textContent = `${elapsed} s`;
    el.abStartBtn.disabled = false;
    el.abStopBtn.disabled = true;
    el.abResultNote.textContent = `Recorded comprehension time: ${elapsed} s. Compare 2D text-only runs vs. 3D doorstep slider runs.`;
  });
}

// Boot
initUI();
applyTranslations();
fetchMetMalaysiaWarnings().then((res) => {
  state.metWarnings = res.warnings;
  renderMetBanner();
});
selectLocation(state.location);
