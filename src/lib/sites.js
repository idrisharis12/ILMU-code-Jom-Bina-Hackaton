// Multi-site portfolio store for AQUASENSE Commercial Edition.
// Supports residential homes (Rumah Umi) alongside commercial facilities (Hostels, F&B, JMB).

import { createTicket } from './store.js';
import { UMI_ROSTER, umiTickets } from './umiCase.js';

const SITES_KEY = 'aquasense.sites.v2';
const ACTIVE_KEY = 'aquasense.activeSite.v2';
const LEGACY_V1_KEY = 'aquasense.v1';
const DAY = 86_400_000;
const HOUR = 3_600_000;

function facilityThumb(tag, sub, accent) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#071a2b"/>
        <stop offset="100%" stop-color="#102c45"/>
      </linearGradient>
    </defs>
    <rect width="240" height="180" rx="12" fill="url(#bg)"/>
    <rect x="10" y="10" width="220" height="160" rx="8" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="2"/>
    <circle cx="120" cy="68" r="24" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-width="2"/>
    <path d="M120 53c-7 10-12 16-12 22a12 12 0 0 0 24 0c0-6-5-12-12-22z" fill="${accent}"/>
    <text x="120" y="118" text-anchor="middle" fill="#eef6fc" font-size="14" font-weight="700" font-family="system-ui,sans-serif">${tag}</text>
    <text x="120" y="140" text-anchor="middle" fill="${accent}" font-size="12" font-weight="600" font-family="ui-monospace,monospace">${sub}</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function makeHostelTickets(now) {
  const t = (d, h = 0) => now - d * DAY - h * HOUR;
  const list = [
    createTicket({
      photo: facilityThumb('RISER VALVE L3', 'BLOCKED · 4d SLA', '#f87171'),
      faultType: 'pipe',
      severity: 'running',
      spot: 'Corridor',
      note: 'Main riser isolation valve on Level 3 washroom weeping continuously. Waiting on 50mm brass gate valve procurement.',
      owner: 'Syarikat Paip Maju (SPAN CIW)',
    }),
    createTicket({
      photo: facilityThumb('ROOF TANK FLOAT', 'IN PROGRESS · 600L/d', '#38bdf8'),
      faultType: 'meter',
      severity: 'gushing',
      spot: 'Roof Tank',
      note: 'Overflow pipe discharging at night — float valve arm corroded. Technician isolating secondary tank today.',
      owner: 'En. Hafiz (Technician)',
    }),
    createTicket({
      photo: facilityThumb('TOILET CISTERN B2', 'FIXED · BANKED', '#34d399'),
      faultType: 'toilet',
      severity: 'running',
      spot: 'Toilet',
      note: 'Two cubicle cisterns in Block B2 running nonstop. Replaced dual-flush inlet valves; flow verified zero.',
      owner: 'En. Hafiz (Technician)',
    }),
    createTicket({
      photo: facilityThumb('SHOWER MIXER B4', 'OVERDUE · 52h', '#fbbf24'),
      faultType: 'tap',
      severity: 'trickle',
      spot: 'Shower Room',
      note: 'Cubicle 4 shower push-valve sticking open after student use.',
      owner: 'Puan Farah (Warden)',
    }),
    createTicket({
      photo: facilityThumb('WUDHU TAP BANK', 'FIXED · BANKED', '#34d399'),
      faultType: 'tap',
      severity: 'running',
      spot: 'Yard',
      note: 'Surau ablution row tap #3 cartridge sheared. Swapped commercial ceramic quarter-turn valve.',
      owner: 'Syarikat Paip Maju (SPAN CIW)',
    }),
    createTicket({
      photo: facilityThumb('PANTRY SINK L1', 'NEW REPORT', '#38bdf8'),
      faultType: 'tap',
      severity: 'drip',
      spot: 'Kitchen',
      note: 'Student pantry gooseneck tap dripping from swivel collar.',
      owner: 'En. Hafiz (Technician)',
    }),
  ];

  const created = [t(6, 4), t(1, 6), t(8, 0), t(3, 8), t(9, 2), t(0, 5)];
  const transitions = [
    [['acknowledged', t(5, 20), 'Puan Farah (Warden)'], ['blocked', t(4, 2), 'Syarikat Paip Maju (SPAN CIW)']],
    [['acknowledged', t(1, 2), 'Puan Farah (Warden)'], ['in-progress', t(0, 14), 'En. Hafiz (Technician)']],
    [['acknowledged', t(7, 16), 'En. Hafiz (Technician)'], ['in-progress', t(5, 0), 'En. Hafiz (Technician)'], ['fixed', t(2, 6), 'En. Hafiz (Technician)']],
    [['acknowledged', t(2, 6), 'Puan Farah (Warden)']],
    [['acknowledged', t(8, 12), 'Syarikat Paip Maju (SPAN CIW)'], ['fixed', t(3, 4), 'Syarikat Paip Maju (SPAN CIW)']],
    [],
  ];

  list.forEach((tk, i) => {
    tk.createdAt = created[i];
    tk.lastStatusChange = created[i];
    tk.history = [{ at: created[i], status: 'new', by: 'Puan Farah (Warden)' }];
    for (const [st, at, by] of transitions[i]) {
      tk.status = st;
      tk.lastStatusChange = at;
      if (st === 'fixed') tk.fixedAt = at;
      tk.history.push({ at, status: st, by });
    }
  });
  return list;
}

function makeRestaurantTickets(now) {
  const t = (d, h = 0) => now - d * DAY - h * HOUR;
  const list = [
    createTicket({
      photo: facilityThumb('DISH BAY SPRAY', 'IN PROGRESS · 150L/d', '#38bdf8'),
      faultType: 'pipe',
      severity: 'trickle',
      spot: 'Kitchen',
      note: 'Pre-rinse flex hose elbow leaking hot water during lunch service.',
      owner: 'Chong Plumbing (SPAN)',
    }),
    createTicket({
      photo: facilityThumb('GREASE TRAP TAP', 'FIXED · BANKED', '#34d399'),
      faultType: 'tap',
      severity: 'running',
      spot: 'Kitchen',
      note: 'Wash-down bib tap worn spindle replaced with heavy-duty brass valve.',
      owner: 'Chong Plumbing (SPAN)',
    }),
    createTicket({
      photo: facilityThumb('CUSTOMER WC', 'ACKNOWLEDGED', '#fbbf24'),
      faultType: 'toilet',
      severity: 'trickle',
      spot: 'Toilet',
      note: 'Customer toilet cistern slow refill hiss audible after closing.',
      owner: 'Chef Amir',
    }),
    createTicket({
      photo: facilityThumb('BACK ALLEY METER', 'NEW REPORT', '#38bdf8'),
      faultType: 'meter',
      severity: 'drip',
      spot: 'Yard',
      note: 'Meter coupling dampness spotted during weekly night check.',
      owner: 'Encik Lim (Owner)',
    }),
  ];
  const created = [t(1, 14), t(7, 0), t(2, 10), t(0, 6)];
  const transitions = [
    [['acknowledged', t(1, 8), 'Encik Lim (Owner)'], ['in-progress', t(0, 12), 'Chong Plumbing (SPAN)']],
    [['acknowledged', t(6, 12), 'Chong Plumbing (SPAN)'], ['fixed', t(2, 0), 'Chong Plumbing (SPAN)']],
    [['acknowledged', t(2, 4), 'Chef Amir']],
    [],
  ];
  list.forEach((tk, i) => {
    tk.createdAt = created[i];
    tk.lastStatusChange = created[i];
    tk.history = [{ at: created[i], status: 'new', by: 'Encik Lim (Owner)' }];
    for (const [st, at, by] of transitions[i]) {
      tk.status = st;
      tk.lastStatusChange = at;
      if (st === 'fixed') tk.fixedAt = at;
      tk.history.push({ at, status: st, by });
    }
  });
  return list;
}

export const PRESET_SITES = [
  {
    id: 'umi-home',
    name: 'Rumah Umi · Shah Alam',
    category: 'Residential',
    plan: 'Home',
    tariffId: 'air_selangor_dom',
    baseM3: 24,
    roster: UMI_ROSTER,
  },
  {
    id: 'kolej-b',
    name: 'Asrama Kolej Blok B · Bangi',
    category: 'Campus Hostel',
    plan: 'Facility Pro',
    tariffId: 'air_selangor_com',
    baseM3: 420,
    roster: ['Puan Farah (Warden)', 'En. Hafiz (Technician)', 'Syarikat Paip Maju (SPAN CIW)', 'Pengurus Fasiliti'],
  },
  {
    id: 'selera-pj',
    name: 'Restoran Selera Kampung · PJ',
    category: 'Commercial F&B',
    plan: 'Facility Pro',
    tariffId: 'air_selangor_com',
    baseM3: 145,
    roster: ['Encik Lim (Owner)', 'Chef Amir', 'Chong Plumbing (SPAN)'],
  },
];

export function buildPresetTickets(siteId, now = Date.now()) {
  if (siteId === 'kolej-b') return makeHostelTickets(now);
  if (siteId === 'selera-pj') return makeRestaurantTickets(now);
  return umiTickets(now);
}

export function buildDefaultPortfolio(now = Date.now()) {
  return PRESET_SITES.map((p) => ({
    ...p,
    roster: [...p.roster],
    tickets: buildPresetTickets(p.id, now),
  }));
}

export function createSite({ name, category = 'Commercial', tariffId = 'air_selangor_com', baseM3 = 80, roster = ['Facility Manager', 'SPAN Plumber'] }) {
  return {
    id: 'site-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    name: (name || 'New Facility').trim(),
    category,
    plan: tariffId.endsWith('_com') ? 'Facility Pro' : 'Home',
    tariffId,
    baseM3: Number(baseM3) > 0 ? Number(baseM3) : 20,
    roster: Array.isArray(roster) && roster.length ? roster : ['Facility Manager'],
    tickets: [],
  };
}

export function loadPortfolio(now = Date.now()) {
  try {
    const raw = localStorage.getItem(SITES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch {
    // fallback to defaults
  }
  const portfolio = buildDefaultPortfolio(now);
  // Migrate any legacy aquasense.v1 tickets into umi-home if present
  try {
    const legacy = JSON.parse(localStorage.getItem(LEGACY_V1_KEY) ?? 'null');
    if (Array.isArray(legacy) && legacy.length) {
      portfolio[0].tickets = legacy;
    }
  } catch {
    // ignore
  }
  savePortfolio(portfolio);
  return portfolio;
}

export function savePortfolio(sites) {
  try {
    localStorage.setItem(SITES_KEY, JSON.stringify(sites));
    return true;
  } catch {
    return false;
  }
}

export function getActiveSiteId() {
  try {
    return localStorage.getItem(ACTIVE_KEY) || 'umi-home';
  } catch {
    return 'umi-home';
  }
}

export function setActiveSiteId(id) {
  try {
    localStorage.setItem(ACTIVE_KEY, id);
  } catch {
    // ignore
  }
}
