// Demo seed data — delegates to Rumah Umi's household leak case so judges and
// users see a realistic lived-in board immediately.
import { umiTickets } from './umiCase.js';

/**
 * Returns seeded household tickets with timestamps computed relative to `now`.
 */
export function seedTickets(now = Date.now()) {
  return umiTickets(now);
}
