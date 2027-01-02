// ─── Helping and blocking (characters ticket 12) ─────────────────────────────
// Something done to or for a relative raises their loyalty if it helps what
// they want and lowers it if it hurts, whether or not the player knows. The
// cause names only the act, so it gives nothing away. Leaders' regard is not
// touched. Pure.

import type { AmbitionAct, PersonalAmbition } from '../models/ambition';
import type { Character } from '../models/character';
import { BALANCE } from '../data/balance';
import { PERSONAL_AMBITIONS } from '../data/personalAmbitions';
import { changeLoyalty, type LoyaltyHolder } from './loyaltyEngine';

const THE_ACT: Record<AmbitionAct, string> = {
  training: 'the training',
  office: 'the office',
  'passed-over': 'being passed over',
  marriage: 'the marriage',
  service: 'a soldier’s duty',
  command: 'the command',
  embassy: 'the embassy',
  intrigue: 'the secret errand',
  'given-charge': 'having someone to serve',
  moved: 'being moved',
  'charge-taken': 'being left with nobody to serve',
  gift: 'the gift',
  unpaid: 'going unpaid',
};

/** `share` scales the change for a lesser form of the act. */
export function feelsAbout<T extends LoyaltyHolder & { personalAmbition?: PersonalAmbition | null }>(
  person: T, act: AmbitionAct, turn: number, share = 1,
): T {
  const held = person.personalAmbition;
  const def = held && PERSONAL_AMBITIONS.find(a => a.id === held.id);
  if (def?.helps.includes(act)) {
    return changeLoyalty(person, Math.round(BALANCE.loyalty.ambitionHelped * share), `Welcomed ${THE_ACT[act]}`, turn);
  }
  if (def?.hurts.includes(act)) {
    return changeLoyalty(person, Math.round(BALANCE.loyalty.ambitionHurt * share), `Resented ${THE_ACT[act]}`, turn);
  }
  return person;
}

/** `feelsAbout` for one relative of a family, by id. */
export const actedFor = (
  family: Character[], id: string | null | undefined, act: AmbitionAct, turn: number, share = 1,
): Character[] => family.map(c => (c.id === id ? feelsAbout(c, act, turn, share) : c));
