// Pure hydrological breach, barrier/sandbag BOM, high-ground routing, and council triage engine.
// Zero browser/DOM dependencies so it runs identically in Vite and Node's built-in test runner.

import { DEM_CELL_SPACING_M, DEM_GRID_SIZE } from '../data/presets.js';

export const SANDBAG_STRUCTURAL_LIMIT_M = 0.9; // Hydrostatic wall/door limit for unreinforced residential homes
export const SANDBAG_COURSE_HEIGHT_M = 0.1;    // Compacted 15–18kg filled woven PP sandbag layer height
export const SANDBAG_EFFECTIVE_LEN_M = 0.38;   // Effective staggered overlap length per bag
export const SANDBAG_COST_RM = 3.5;            // Typical Malaysian hardware filled-sandbag unit cost
export const FLOODGATE_COST_PER_M2_RM = 680;   // Modular aluminum stop-log residential floodgate estimate

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

export function roundTo(val, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

/**
 * Evaluate doorstep & household infrastructure breach states for a given floodwater depth above road datum.
 */
export function evaluateDoorstepBreach(waterDepthM, calibration = {}) {
  const porchM = (calibration.porchCm ?? 15) / 100;
  const doorM = (calibration.doorCm ?? 30) / 100;
  const socketM = (calibration.socketCm ?? 45) / 100;
  const carWadingM = 0.35;
  const carFloatM = 0.6;

  const water = Math.max(0, Number(waterDepthM) || 0);

  const drainOverflow = water > 0.02;
  const porchFlooded = water >= porchM;
  const doorBreached = water >= doorM;
  const electricalCutoff = water >= socketM - 0.05; // Trip DB 5cm before water touches sockets
  const carWadingRisk = water >= carWadingM;
  const carFloatRisk = water >= carFloatM;
  const evacuationMandatory = water > SANDBAG_STRUCTURAL_LIMIT_M;

  let severity = 'safe';
  if (evacuationMandatory) {
    severity = 'evacuate';
  } else if (doorBreached || electricalCutoff) {
    severity = 'danger';
  } else if (porchFlooded) {
    severity = 'warning';
  } else if (drainOverflow) {
    severity = 'alert';
  }

  return {
    waterDepthM: roundTo(water, 2),
    severity,
    thresholds: {
      porchM: roundTo(porchM, 2),
      doorM: roundTo(doorM, 2),
      socketM: roundTo(socketM, 2),
      carWadingM,
      carFloatM,
      structuralLimitM: SANDBAG_STRUCTURAL_LIMIT_M,
    },
    flags: {
      drainOverflow,
      porchFlooded,
      doorBreached,
      electricalCutoff,
      carWadingRisk,
      carFloatRisk,
      evacuationMandatory,
    },
    depthInsideHouseM: roundTo(Math.max(0, water - doorM), 2),
    depthOnPorchM: roundTo(Math.max(0, water - porchM), 2),
  };
}

/**
 * Calculate exact sandbag pyramid or modular aluminum floodgate defense specs.
 */
export function calculateBarrierSpec(waterDepthM, calibration = {}, barrierType = 'sandbag') {
  const water = Math.max(0, Number(waterDepthM) || 0);
  const doorM = (calibration.doorCm ?? 30) / 100;
  const gateWidthM = clamp(Number(calibration.gateWidthM ?? 3.2), 0.9, 12.0);

  // Water head pressing against the front doorway/entry threshold
  const waterHeadAtEntryM = Math.max(0, water - doorM);
  const exceedsSafeLimit = water > SANDBAG_STRUCTURAL_LIMIT_M;

  // No barrier needed if water is still below doorstep threshold
  if (waterHeadAtEntryM <= 0) {
    return {
      needed: false,
      exceedsSafeLimit: false,
      barrierType,
      waterHeadAtEntryM: 0,
      recommendedHeightM: 0,
      courses: 0,
      sandbagCount: 0,
      polytheneLengthM: 0,
      estimatedCostRM: 0,
      statusCode: 'standby',
    };
  }

  // Add 20% wave/seepage safety margin + 10cm crest freeboard, rounded up to 5cm increments
  const rawRequiredM = Math.ceil((waterHeadAtEntryM * 1.2 + 0.1) * 20) / 20;
  const recommendedHeightM = roundTo(Math.min(SANDBAG_STRUCTURAL_LIMIT_M, rawRequiredM), 2);
  const courses = Math.max(1, Math.ceil(recommendedHeightM / SANDBAG_COURSE_HEIGHT_M));
  const bagsPerLinearRow = Math.ceil(gateWidthM / SANDBAG_EFFECTIVE_LEN_M);

  // Pyramid widening for walls >= 40cm tall (N*(N+1)/2 cross-section rows); single-backed below 40cm
  const crossSectionRows = recommendedHeightM >= 0.4 ? (courses * (courses + 1)) / 2 : courses;
  const sandbagCount = Math.ceil(crossSectionRows * bagsPerLinearRow);
  const polytheneLengthM = roundTo(gateWidthM + 1.0, 1);

  const estimatedCostRM =
    barrierType === 'floodgate'
      ? Math.round(gateWidthM * recommendedHeightM * FLOODGATE_COST_PER_M2_RM)
      : Math.round(sandbagCount * SANDBAG_COST_RM);

  return {
    needed: true,
    exceedsSafeLimit,
    barrierType,
    waterHeadAtEntryM: roundTo(waterHeadAtEntryM, 2),
    recommendedHeightM,
    courses,
    sandbagCount,
    polytheneLengthM,
    estimatedCostRM,
    statusCode: exceedsSafeLimit ? 'evacuate' : 'deploy',
  };
}

/**
 * Scan the 7x7 DEM grid (row-major north->south, west->east) to locate the highest safe point
 * relative to the center pinned property (index 24).
 */
export function findHighGroundVector(demGrid, gridSize = DEM_GRID_SIZE, spacingM = DEM_CELL_SPACING_M) {
  const centerIdx = Math.floor(gridSize / 2) * gridSize + Math.floor(gridSize / 2);
  const pinElevationM = Number(demGrid?.[centerIdx] ?? 10);

  let bestIdx = centerIdx;
  let bestElev = pinElevationM;

  for (let i = 0; i < (demGrid?.length ?? 0); i++) {
    const elev = Number(demGrid[i]);
    if (Number.isFinite(elev) && elev > bestElev) {
      bestElev = elev;
      bestIdx = i;
    }
  }

  const centerR = Math.floor(gridSize / 2);
  const centerC = Math.floor(gridSize / 2);
  const bestR = Math.floor(bestIdx / gridSize);
  const bestC = bestIdx % gridSize;

  const dxM = (bestC - centerC) * spacingM; // +East
  const dyM = (centerR - bestR) * spacingM; // +North (row 0 is North)
  const distanceM = Math.round(Math.hypot(dxM, dyM));
  const elevationGainM = roundTo(bestElev - pinElevationM, 1);

  // Bearing clockwise from North (0 = N, 90 = E, 180 = S, 270 = W)
  const rawDeg = (Math.atan2(dxM, dyM) * 180) / Math.PI;
  const bearingDeg = Math.round((rawDeg + 360) % 360);
  const compassDir = COMPASS_POINTS[Math.round(bearingDeg / 45) % 8];

  return {
    pinElevationM: roundTo(pinElevationM, 1),
    bestElevationM: roundTo(bestElev, 1),
    elevationGainM,
    distanceM,
    bearingDeg,
    compassDir,
    gridRow: bestR,
    gridCol: bestC,
  };
}

/**
 * Council Triage Mode: evaluate breach counts across all modeled neighborhood blocks on the DEM grid.
 */
export function evaluateCouncilTriage(demGrid, waterDepthM, drainBlockagePct = 0, doorCm = 30) {
  const centerIdx = Math.floor(DEM_GRID_SIZE / 2) * DEM_GRID_SIZE + Math.floor(DEM_GRID_SIZE / 2);
  const pinElev = Number(demGrid?.[centerIdx] ?? 10);
  const blockageSurchargeM = (clamp(drainBlockagePct, 0, 100) / 100) * 0.4; // Up to +0.40m from clogged longkang
  const effectiveWaterSurfaceASL = pinElev + Math.max(0, waterDepthM) + blockageSurchargeM;
  const doorM = doorCm / 100;
  const porchM = Math.max(0.1, doorM * 0.5);

  // Sample 19 representative neighborhood lots across the 7x7 grid (excluding outer-most border rim)
  const sampleIndices = [];
  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= 5; c++) {
      if ((r + c) % 2 === 0 || (r === 3 && c === 3)) {
        sampleIndices.push(r * DEM_GRID_SIZE + c);
      }
    }
  }

  let breachedCount = 0;
  let porchRiskCount = 0;
  let safeCount = 0;
  let totalBagsRequired = 0;

  for (const idx of sampleIndices) {
    const lotElev = Number(demGrid?.[idx] ?? pinElev);
    const localDepth = Math.max(0, effectiveWaterSurfaceASL - lotElev);
    if (localDepth >= doorM) {
      breachedCount++;
      const spec = calculateBarrierSpec(localDepth, { doorCm, gateWidthM: 3.2 }, 'sandbag');
      totalBagsRequired += spec.sandbagCount || 24;
    } else if (localDepth >= porchM) {
      porchRiskCount++;
      totalBagsRequired += 12;
    } else {
      safeCount++;
    }
  }

  return {
    totalBlocks: sampleIndices.length,
    breachedCount,
    porchRiskCount,
    safeCount,
    blockageSurchargeM: roundTo(blockageSurchargeM, 2),
    effectiveWaterM: roundTo(Math.max(0, waterDepthM) + blockageSurchargeM, 2),
    prioritySandbagPallets: Math.ceil(totalBagsRequired / 50), // 50 bags per municipal pallet
    totalBagsRequired,
  };
}

/**
 * Estimate 72-hour surface flood surge depth from live Open-Meteo rainfall + GloFAS river discharge + DEM depression.
 * Transparent heuristic model for pre-monsoon preparedness drills.
 */
export function estimateForecastSurge({
  rain24hMm = 0,
  rain72hMm = 0,
  riverDischargeMaxM3s = 0,
  demGrid = [],
  drainBlockagePct = 15,
}) {
  const centerIdx = Math.floor(DEM_GRID_SIZE / 2) * DEM_GRID_SIZE + Math.floor(DEM_GRID_SIZE / 2);
  const pinElev = Number(demGrid?.[centerIdx] ?? 15);
  const meanElev =
    demGrid.length > 0 ? demGrid.reduce((acc, v) => acc + Number(v || pinElev), 0) / demGrid.length : pinElev;

  // Positive depression means the pinned house sits in a local low bowl relative to surrounding 360m grid
  const basinDepressionM = Math.max(0, meanElev - pinElev);
  const rainfallComponent = rain24hMm * 0.0042 + rain72hMm * 0.0014;
  const riverComponent = riverDischargeMaxM3s > 80 ? Math.min(0.85, (riverDischargeMaxM3s - 80) * 0.0032) : 0;
  const basinMultiplier = 1 + Math.min(0.45, basinDepressionM * 0.12);
  const blockageBoost = 1 + (clamp(drainBlockagePct, 0, 100) / 100) * 0.35;

  const predictedDepthM = clamp(
    (rainfallComponent + riverComponent) * basinMultiplier * blockageBoost,
    0,
    2.4
  );

  let riskLabel = 'Low';
  if (predictedDepthM >= 0.9) riskLabel = 'Critical';
  else if (predictedDepthM >= 0.45) riskLabel = 'High';
  else if (predictedDepthM >= 0.2) riskLabel = 'Moderate';

  return {
    predictedDepthM: roundTo(predictedDepthM, 2),
    basinDepressionM: roundTo(basinDepressionM, 2),
    riskLabel,
  };
}

/**
 * Evaluate Kuala Lumpur SMART Tunnel operational storm-diversion mode (Modes 1–4)
 * from simulated Klang/Ampang surge depth and 24h rainfall.
 */
export function evaluateSmartTunnelMode(waterDepthM = 0, rain24hMm = 0) {
  const depth = Math.max(0, Number(waterDepthM) || 0);
  const rain = Math.max(0, Number(rain24hMm) || 0);
  if (depth >= 1.2 || rain >= 140) {
    return { mode: 4, label: 'Mode 4 · Full Storm Closure', trafficOpen: false, color: '#ef4444' };
  }
  if (depth >= 0.7 || rain >= 85) {
    return { mode: 3, label: 'Mode 3 · Tunnel Closed, Diverting', trafficOpen: false, color: '#f97316' };
  }
  if (depth >= 0.3 || rain >= 40) {
    return { mode: 2, label: 'Mode 2 · Bypass Active, Traffic Open', trafficOpen: true, color: '#f59e0b' };
  }
  return { mode: 1, label: 'Mode 1 · Fair Weather', trafficOpen: true, color: '#22c55e' };
}
