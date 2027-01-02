// ─── Looking after the staff ─────────────────────────────────────────────────
// A present or time off eases one's strain, and each season's end moves it for
// all of them and may lead to drink, by the relatives' rules (strainEngine,
// behaviourEngine). Staff fall neither ill nor die of it. Pure.

import type { GameState } from '../state/gameStore';
import type { Staff } from '../models/staff';
import { BALANCE } from '../data/balance';
import { MONEY } from '../data/terms';
import { rngInt, type RngFn } from '../utils/seededRng';
import { changeStrain, strainNotice } from './strainEngine';
import { passBehaviourOf } from './behaviourEngine';
import { changeLoyalty } from './loyaltyEngine';
import { feelsAbout } from './ambitionActEngine';
import { isAbsent } from './staffRoleLookup';

/** Why no present can be given just now, or null. */
export function giftBarrier(state: Pick<GameState, 'denarii'>): string | null {
  const { cost } = BALANCE.staff.gift;
  return state.denarii < cost ? `Need ${cost} ${MONEY.title}` : null;
}

/** A present of money: it wins loyalty, eases strain and helps one who wants to
 *  put money by. Null when it cannot be given. */
export function giveGift(
  state: Pick<GameState, 'staff' | 'denarii' | 'turnNumber'>, staffId: string,
): { staff: Staff[]; denarii: number } | null {
  // Nothing reaches a captive.
  if (giftBarrier(state) || !state.staff.some(s => s.id === staffId && !s.captivity)) return null;
  const { cost, loyalty, strain } = BALANCE.staff.gift;
  const turn = state.turnNumber;
  return {
    denarii: state.denarii - cost,
    staff: state.staff.map(s => (s.id === staffId
      ? changeStrain(feelsAbout(changeLoyalty(s, loyalty, 'A gift', turn), 'gift', turn), [], turn, strain)
      : s)),
  };
}

/** Time off for the coming season: strain eases now, and they bring nothing
 *  through that season, so that what they did in this one is not free of it.
 *  Null when some is already booked. */
export function grantLeave(state: Pick<GameState, 'staff' | 'turnNumber'>, staffId: string): Staff[] | null {
  const person = state.staff.find(s => s.id === staffId);
  // One who is away cannot be given the time.
  if (!person || person.leaveBooked || isAbsent(person)) return null;
  return state.staff.map(s => (s === person
    ? { ...changeStrain(s, [], state.turnNumber, BALANCE.staff.leaveStrain), leaveBooked: true }
    : s));
}

/** The season's end: a roll and any unpaid wage move each one's strain, long
 *  heavy strain tells, time off just taken is over and any booked begins. Read
 *  after the wages are settled and after whatever leave should withhold. */
export function passStaffStrain(
  staff: Staff[], turn: number, rng: RngFn,
): { staff: Staff[]; notices: string[]; reports: string[] } {
  const notices: string[] = [];
  const b = BALANCE.staff;
  const strained = staff.map(({ onLeave: _, leaveBooked, ...rest }): Staff => {
    const person: Staff = leaveBooked ? { ...rest, onLeave: true } : rest;
    const next = changeStrain(person, [
      { text: 'A hard season', amount: rngInt(rng, b.strainRoll.min, b.strainRoll.max) },
      { text: 'Wages unpaid', amount: person.wageState ? b.unpaidStrain : 0 },
      person.captivity
        ? { text: 'Captivity', amount: BALANCE.strain.relative.captive }
        : { text: 'War service', amount: person.away ? BALANCE.strain.relative.war : 0 },
    ], turn, BALANCE.strain.ease);
    notices.push(...strainNotice(next.name, person.strain ?? 0, next.strain ?? 0));
    return next;
  });
  const { people, reports } = passBehaviourOf(strained);
  return { staff: people, notices, reports };
}
