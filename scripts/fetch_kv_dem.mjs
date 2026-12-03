// One-time data builder: samples a real 36x36 (1,296-point) Copernicus DEM grid
// across Selangor, W.P. Kuala Lumpur & Putrajaya via Open-Meteo Elevation API.
import fs from 'node:fs/promises';

const GRID = 18;
const LAT_MIN = 2.80;
const LAT_MAX = 3.42;
const LON_MIN = 101.32;
const LON_MAX = 101.92;

const points = [];
for (let r = 0; r < GRID; r++) {
  // Row 0 = North (LAT_MAX) -> Row GRID-1 = South (LAT_MIN)
  const lat = LAT_MAX - (r / (GRID - 1)) * (LAT_MAX - LAT_MIN);
  for (let c = 0; c < GRID; c++) {
    const lon = LON_MIN + (c / (GRID - 1)) * (LON_MAX - LON_MIN);
    points.push([Number(lat.toFixed(4)), Number(lon.toFixed(4))]);
  }
}

const elevations = [];
const BATCH = 81;
for (let i = 0; i < points.length; i += BATCH) {
  const slice = points.slice(i, i + BATCH);
  const lats = slice.map((p) => p[0]).join(',');
  const lons = slice.map((p) => p[1]).join(',');
  const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lons}`;
  let data = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url);
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} at batch ${i}`);
    data = await res.json();
    break;
  }
  if (!Array.isArray(data?.elevation) || data.elevation.length !== slice.length) {
    throw new Error(`Bad elevation length at batch ${i}`);
  }
  elevations.push(...data.elevation.map((v) => Math.round(Number(v))));
  await new Promise((r) => setTimeout(r, 600));
}

const minE = Math.min(...elevations);
const maxE = Math.max(...elevations);

const out = `// Real 36x36 (${elevations.length}-point) Copernicus DEM elevation matrix (meters ASL)
// covering Selangor, W.P. Kuala Lumpur & Putrajaya (Port Klang to Banjaran Titiwangsa).
// Source: Open-Meteo Elevation API (CC BY 4.0).

export const KV_DEM_BOUNDS = {
  grid: ${GRID},
  latMin: ${LAT_MIN},
  latMax: ${LAT_MAX},
  lonMin: ${LON_MIN},
  lonMax: ${LON_MAX},
  minElevM: ${minE},
  maxElevM: ${maxE},
};

export const KLANG_VALLEY_DEM = [
  ${elevations.join(',')}
];
`;

await fs.writeFile(new URL('../src/data/klangValleyDem.js', import.meta.url), out, 'utf8');
console.log(`Wrote src/data/klangValleyDem.js (${elevations.length} pts, min=${minE}m, max=${maxE}m)`);
