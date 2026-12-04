// Live Malaysian water data via data.gov.my open catalogue (no auth, CORS-enabled).
// SPAN/DOSM water consumption dataset — used for the "how Malaysia uses water" panel.

const CACHE_KEY = 'aquasense.live.water.v1';
const TTL = 24 * 3_600_000; // refresh daily

/** Fetch latest domestic water consumption (MLD) per state. Returns null on failure. */
export async function fetchWaterConsumption() {
  try {
    const cached = readCache();
    if (cached) return cached;
    const res = await fetch(
      'https://api.data.gov.my/data-catalogue/?id=water_consumption&limit=500&sort=-date',
      { signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length) return null;

    // Most recent date in the dataset.
    const latest = rows.reduce((m, r) => (r.date > m ? r.date : m), rows[0].date);
    const year = latest.slice(0, 4);
    const domestic = rows.filter((r) => r.date === latest && r.sector === 'domestic');
    const byState = {};
    for (const r of domestic) byState[r.state] = r.value; // million litres/day

    const payload = { year, byState, fetchedAt: Date.now() };
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    } catch { /* storage full — non-fatal */ }
    return payload;
  } catch {
    return readCache(); // offline: stale cache better than nothing
  }
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (Date.now() - p.fetchedAt > TTL) return p; // still return stale data; refresh next boot
    return p;
  } catch {
    return null;
  }
}
