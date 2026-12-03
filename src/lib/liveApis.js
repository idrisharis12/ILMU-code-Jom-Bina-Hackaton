// Resilient live browser client for verified CORS-enabled Malaysian & hydrological open APIs.
// All endpoints are keyless and fall back cleanly if offline or throttled.

import { DEM_CELL_SPACING_M, DEM_GRID_SIZE } from '../data/presets.js';

const FETCH_TIMEOUT_MS = 6500;

async function fetchJsonWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetch live official weather & monsoon warnings from METMalaysia via data.gov.my.
 * Note: Trailing slash before query params prevents a 301 redirect.
 */
export async function fetchMetMalaysiaWarnings() {
  try {
    const data = await fetchJsonWithTimeout('https://api.data.gov.my/weather/warning/?limit=6');
    if (!Array.isArray(data) || data.length === 0) {
      return { live: true, warnings: [] };
    }
    const warnings = data.map((w) => ({
      issued: w?.warning_issue?.issued ?? '',
      titleEn: w?.warning_issue?.title_en || w?.heading_en || 'Active Weather Advisory',
      titleBm: w?.warning_issue?.title_bm || w?.heading_bm || 'Amaran Cuaca Aktif',
      headingEn: w?.heading_en || '',
      headingBm: w?.heading_bm || '',
      textEn: w?.text_en || '',
      textBm: w?.text_bm || '',
      validTo: w?.valid_to || '',
    }));
    return { live: true, warnings };
  } catch {
    return { live: false, warnings: [] };
  }
}

/**
 * Sample a 7x7 (49-point) real GPS elevation grid (Copernicus DEM via Open-Meteo)
 * centered on (lat, lon) with 60m spacing (~360m x 360m local hydrological basin).
 */
export async function fetchDemGrid(lat, lon, fallbackDem = null) {
  const half = Math.floor(DEM_GRID_SIZE / 2);
  const metersPerDegLat = 111320;
  const metersPerDegLon = 111320 * Math.cos((lat * Math.PI) / 180);

  const lats = [];
  const lons = [];
  for (let r = 0; r < DEM_GRID_SIZE; r++) {
    const offsetNorthM = (half - r) * DEM_CELL_SPACING_M; // row 0 = North
    for (let c = 0; c < DEM_GRID_SIZE; c++) {
      const offsetEastM = (c - half) * DEM_CELL_SPACING_M; // col 0 = West
      lats.push((lat + offsetNorthM / metersPerDegLat).toFixed(5));
      lons.push((lon + offsetEastM / metersPerDegLon).toFixed(5));
    }
  }

  try {
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats.join(',')}&longitude=${lons.join(',')}`;
    const data = await fetchJsonWithTimeout(url);
    if (Array.isArray(data?.elevation) && data.elevation.length === DEM_GRID_SIZE * DEM_GRID_SIZE) {
      return {
        live: true,
        grid: data.elevation.map((v) => Number(v)),
      };
    }
  } catch {
    // Fall back gracefully below
  }

  if (Array.isArray(fallbackDem) && fallbackDem.length === DEM_GRID_SIZE * DEM_GRID_SIZE) {
    return { live: false, grid: [...fallbackDem] };
  }

  // Deterministic synthetic gentle basin fallback for arbitrary custom coordinates when offline
  const grid = [];
  for (let r = 0; r < DEM_GRID_SIZE; r++) {
    for (let c = 0; c < DEM_GRID_SIZE; c++) {
      const slope = (half - r) * 0.35 + (c - half) * 0.25;
      grid.push(Number((14.0 + slope).toFixed(1)));
    }
  }
  return { live: false, grid };
}

/**
 * Fetch 72h hourly rainfall forecast + 3-day GloFAS river discharge for (lat, lon).
 */
export async function fetchHydroForecast(lat, lon) {
  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    `&current=precipitation,rain&hourly=precipitation&forecast_days=3&timezone=Asia%2FKuala_Lumpur`;
  const floodUrl =
    `https://flood-api.open-meteo.com/v1/flood?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    `&daily=river_discharge,river_discharge_max&forecast_days=3`;

  const [weatherRes, floodRes] = await Promise.allSettled([
    fetchJsonWithTimeout(weatherUrl),
    fetchJsonWithTimeout(floodUrl),
  ]);

  let rain24hMm = 18.5;
  let rain72hMm = 52.0;
  let currentRainMm = 0;
  let weatherLive = false;

  if (weatherRes.status === 'fulfilled' && Array.isArray(weatherRes.value?.hourly?.precipitation)) {
    const hourly = weatherRes.value.hourly.precipitation.map((v) => Number(v) || 0);
    rain24hMm = Number(hourly.slice(0, 24).reduce((a, b) => a + b, 0).toFixed(1));
    rain72hMm = Number(hourly.slice(0, 72).reduce((a, b) => a + b, 0).toFixed(1));
    currentRainMm = Number(weatherRes.value?.current?.precipitation ?? 0);
    weatherLive = true;
  }

  let riverDischargeMaxM3s = 45.0;
  let floodLive = false;

  if (floodRes.status === 'fulfilled' && Array.isArray(floodRes.value?.daily?.river_discharge_max)) {
    const vals = floodRes.value.daily.river_discharge_max.map((v) => Number(v) || 0);
    riverDischargeMaxM3s = Number(Math.max(...vals, 0).toFixed(1));
    floodLive = true;
  }

  return {
    live: weatherLive || floodLive,
    weatherLive,
    floodLive,
    currentRainMm,
    rain24hMm,
    rain72hMm,
    riverDischargeMaxM3s,
  };
}

/**
 * Search any Malaysian address, taman, or postcode using OpenStreetMap Nominatim.
 * Defaults to bounding inside Selangor, W.P. Kuala Lumpur & Putrajaya (Klang Valley) first.
 */
export async function geocodeMalaysia(query, { boundedToKV = true } = {}) {
  const cleaned = String(query || '').trim();
  if (cleaned.length < 2) return [];
  const viewbox = boundedToKV ? '&viewbox=101.20,3.55,101.98,2.72&bounded=1' : '';
  const url = `https://nominatim.openstreetmap.org/search?countrycodes=my&format=jsonv2&limit=6${viewbox}&q=${encodeURIComponent(cleaned)}`;
  const data = await fetchJsonWithTimeout(url);
  if (!Array.isArray(data)) return [];
  return data.map((item) => ({
    name: item.display_name,
    shortName: item.name || item.display_name.split(',')[0],
    lat: Number(item.lat),
    lon: Number(item.lon),
  }));
}
