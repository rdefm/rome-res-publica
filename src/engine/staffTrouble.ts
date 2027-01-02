// ─── Disloyal staff (household staff ticket 15) ──────────────────────────────
// What one who is Estranged does against the house at each season's end: the
// one they serve is turned from it, a steward takes money and a spymaster sells
// secrets. Each leaves something to notice. The trouble events of the other
// roles are packages. Pure.

import type { GameState } from '../state/gameStore';
import type { EventInstance } from '../models/event';
import type { Secret } from '../models/secret';
import type { Staff } from '../models/staff';
import { BALANCE } from '../data/balance';
import type { RngFn } from '../utils/seededRng';
import { changeLoyaltyOf, loyaltyStage } from './loyaltyEngine';
import { generateSecret } from './secretEngine';
import { isIdle } from './staffRoleLookup';

const ACCOUNTS_EVENT = 'evt-staff-accounts';
const LEAK_EVENT = 'evt-staff-leak';

/** The secret a spymaster sells to one of the house's enemies; null when there
 *  is no enemy to buy it. */
function soldSecret(state: GameState, seller: Staff, rng: RngFn): Secret | null {
  const pater = state.family.find(c => c.isPlayer);
  if (!pater) return null;
  const { hostileStandingMax, maxHeldAgainstFamily } = BALANCE.secrets;
  const buyers = state.clans.flatMap(c => c.leaders).filter(l => !l.proscribed
    && l.relationship < hostileStandingMax
    && (state.secrets ?? []).filter(s => s.holder === l.id && s.subject.kind === 'family'
      && s.subject.characterId === pater.id).length < maxHeldAgainstFamily);
  if (!buyers.length) return null;
  const buyer = buyers[Math.floor(rng() * buyers.length)];
  const secret = generateSecret(
    { kind: 'family', characterId: pater.id }, buyer.id, pater.name, state.turnNumber,
    pater.heldOffices.length > 0, rng, { maxPotency: 2 },
  );
  return { ...secret, discovered: false, leakedBy: seller.id };
}

export function causeStaffTrouble(
  state: GameState, rng: RngFn,
): { patch: Partial<GameState>; notices: string[] } {
  const b = BALANCE.staff.trouble;
  const notices: string[] = [];
  let { family, denarii } = state;
  let secrets = state.secrets ?? [];
  const pendingEvents = [...state.pendingEvents];

  /** The card that lets the player answer it, unless one is already waiting. */
  const raise = (defId: string, person: Staff) => {
    if (pendingEvents.some(e => e.defId === defId)) return;
    const card: EventInstance = {
      defId,
      cast: { man: { source: 'staff', id: person.id, name: person.name } },
      firedAtTurn: state.turnNumber,
      targetCharacterId: family.find(c => c.isPlayer)?.id ?? 'pc-1',
    };
    pendingEvents.push(card);
  };

  for (const person of state.staff) {
    if (isIdle(person) || loyaltyStage(person.loyalty) !== 'estranged') continue;

    const charge = family.find(c => c.id === person.assignedTo && !c.isPlayer);
    if (charge) {
      const before = charge.loyalty;
      family = changeLoyaltyOf(family, charge.id, -b.chargeLoyalty, `Talk from ${person.name}`, state.turnNumber);
      if (before > 0) notices.push(`${charge.name} has grown colder towards the house.`);
    }

    if (person.role === 'steward') {
      const taken = Math.min(b.stewardTake, denarii);
      if (taken > 0) {
        denarii -= taken;
        notices.push('The accounts do not add up. There is less in the strongbox than there should be.');
        raise(ACCOUNTS_EVENT, person);
      }
    }

    if (person.role === 'spymaster' && rng() < b.leakChance) {
      const secret = soldSecret({ ...state, secrets }, person, rng);
      if (secret) {
        secrets = [...secrets, secret];
        notices.push('Someone outside the house knows more than they should.');
      }
    }
    // Asked again each season, so that one failed search does not end it.
    if (secrets.some(s => s.leakedBy === person.id && !s.discovered)) raise(LEAK_EVENT, person);
  }

  return { patch: { family, denarii, secrets, pendingEvents }, notices };
}
