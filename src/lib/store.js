// AQUASENSE state — localStorage-backed single-site logbook.
// One device = one site. Photos stored as compressed dataURLs.

const KEY = 'aquasense.v1';
const ROSTER_KEY = 'aquasense.roster.v1';

export const STATUSES = ['new', 'acknowledged', 'in-progress', 'blocked', 'fixed'];

export const STATUS_LABELS = {
  new: 'New',
  acknowledged: 'Acknowledged',
  'in-progress': 'In Progress',
  blocked: 'Blocked',
  fixed: 'Fixed ✅',
};

export const FAULT_TYPES = ['tap', 'pipe', 'toilet', 'meter', 'other'];
export const FAULT_LABELS = { tap: 'Tap', pipe: 'Pipe', toilet: 'Toilet Cistern', meter: 'Meter', other: 'Other' };
export const SEVERITIES = ['drip', 'trickle', 'running', 'gushing'];
export const SEVERITY_LABELS = { drip: 'Drip', trickle: 'Trickle', running: 'Running', gushing: 'Gushing' };
export const SPOTS = ['Kitchen', 'Toilet', 'Yard', 'Shower Room', 'Corridor', 'Roof Tank', 'Other'];

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadTickets() {
  return read(KEY) ?? [];
}

export function saveTickets(tickets) {
  return write(KEY, tickets);
}

export function loadRoster() {
  const r = read(ROSTER_KEY);
  if (Array.isArray(r) && r.length) return r;
  return ['Pak Long', 'Abang Lan', 'Owner'];
}

export function saveRoster(names) {
  return write(ROSTER_KEY, names.filter((n) => typeof n === 'string' && n.trim()));
}

export function makeId() {
  return 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/**
 * Create a ticket. photo is a dataURL string (may be null).
 */
export function createTicket({ photo, faultType, severity, spot, note, owner }) {
  const now = Date.now();
  return {
    id: makeId(),
    photo: photo ?? null,
    faultType,
    severity,
    spot: spot || 'Other',
    note: note || '',
    owner: owner || 'Owner',
    status: 'new',
    createdAt: now,
    lastStatusChange: now,
    fixedAt: null,
    history: [{ at: now, status: 'new', by: 'reporter' }],
  };
}

/** Move a ticket to a status, stamping history + clocks. */
export function setTicketStatus(tickets, id, status, now = Date.now()) {
  return tickets.map((t) => {
    if (t.id !== id) return t;
    if (t.status === status) return t;
    return {
      ...t,
      status,
      lastStatusChange: now,
      fixedAt: status === 'fixed' ? now : null,
      history: [...t.history, { at: now, status, by: 'user' }],
    };
  });
}

/** Reassign owner. */
export function setTicketOwner(tickets, id, owner) {
  return tickets.map((t) => (t.id === id ? { ...t, owner } : t));
}
