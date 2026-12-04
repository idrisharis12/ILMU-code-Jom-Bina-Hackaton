// AQUASENSE water math — leak-rate estimates and litres accounting.
// Rates are public utility class figures (e.g. Sydney Water / EPA "fix a leak" tables),
// presented in-app as configurable estimates, never as measurements.

// Base rates in litres/day, keyed by severity.
const SEVERITY_BASE = {
  drip: 30, // ~1 drip/sec
  trickle: 100, // steady thin stream from tap / joint
  running: 200, // toilet cistern running / tap left part-open
  gushing: 600, // burst pipe
};

// Multipliers by fault type — cisterns and pipes waste more than a tap head.
const TYPE_MULTIPLIER = {
  tap: 1,
  pipe: 1.5,
  toilet: 2, // cistern continuously refilling
  meter: 1.2, // underground/supply-side leak
  other: 1,
};

/**
 * Estimated litres wasted per day for a ticket.
 * @param {{severity: string, faultType: string}} leak
 * @param {{severityBase?: object, typeMultiplier?: object}} [rates] overrides
 */
export function litresPerDay(leak, rates = {}) {
  const sev = rates.severityBase ?? SEVERITY_BASE;
  const mult = rates.typeMultiplier ?? TYPE_MULTIPLIER;
  const base = sev[leak.severity] ?? sev.trickle;
  const m = mult[leak.faultType] ?? mult.other;
  return Math.round(base * m);
}

/**
 * Litres wasted so far for an open ticket.
 * @param {{severity: string, faultType: string, createdAt: number, status: string, fixedAt?: number}} ticket
 * @param {number} now epoch ms
 */
export function litresWasted(ticket, now = Date.now()) {
  const end = ticket.status === 'fixed' ? ticket.fixedAt ?? now : now;
  const days = Math.max(0, (end - ticket.createdAt) / 86_400_000);
  return Math.round(litresPerDay(ticket) * days);
}

/**
 * Total litres saved: sum of litresWasted over fixed tickets,
 * plus currently-wasted total over open tickets.
 */
export function waterScoreboard(tickets, now = Date.now()) {
  let saved = 0;
  let wasting = 0;
  for (const t of tickets) {
    if (t.status === 'fixed') saved += litresWasted(t, now);
    else wasting += litresWasted(t, now);
  }
  return { saved, wasting };
}

/** True when a ticket has had no status change for 48h and isn't fixed/new. */
export function isOverdue(ticket, now = Date.now()) {
  if (ticket.status === 'fixed' || ticket.status === 'new') return false;
  const lastMove = ticket.lastStatusChange ?? ticket.createdAt;
  return now - lastMove > 48 * 3_600_000;
}

/** Blocked for more than 3 days → escalate. */
export function needsEscalation(ticket, now = Date.now()) {
  if (ticket.status !== 'blocked') return false;
  const lastMove = ticket.lastStatusChange ?? ticket.createdAt;
  return now - lastMove > 3 * 86_400_000;
}

export { SEVERITY_BASE, TYPE_MULTIPLIER };
