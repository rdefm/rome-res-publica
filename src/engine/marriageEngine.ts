// ─── Clan marriages (characters ticket 15) ───────────────────────────────────
// A named relative marries into a clan. A son or brother brings his wife into
// the house; a daughter or sister leaves it for her husband's. A marriage lasts
// until one of the two dies, whatever becomes of the clan leader who made it.
// Pure.

import type { GameState } from '../state/gameStore';
import type { Character, HeldTrait } from '../models/character';
import type { Clan } from '../models/clan';
import { BALANCE } from '../data/balance';
import { ROMAN_NAMES_FEMALE, ROMAN_NAMES_MALE } from '../data/romanNames';
import { TRAIT_DEFINITIONS } from '../data/traits';
import { deriveRng, rngInt, type RngFn } from '../utils/seededRng';
import { isAtHome } from './campEngine';
import { generateSpouse } from './inheritanceEngine';

const BRIDEGROOMS: Character['role'][] = ['son', 'brother'];
const BRIDES: Character['role'][] = ['daughter', 'sister'];

/** Married while both are living; a departed daughter's is not tracked. */
export const isMarried = (c: Character, family: Character[]): boolean =>
  !!c.marriage && family.some(f => f.id === c.marriage!.partnerId);

/** Whether the bride would leave for the clan, not the groom bring her home. */
export const leavesTheHouse = (c: Character): boolean => BRIDES.includes(c.role);

const marriageableKin = (family: Character[]) =>
  family.filter(c => BRIDEGROOMS.includes(c.role) || BRIDES.includes(c.role));

const grown = (c: Character) => c.age >= BALANCE.marriage.minAge;

/** Whether she is the accused in a case still to be heard. */
const onTrial = (state: GameState, c: Character) => (state.trials ?? []).some(t =>
  t.status !== 'resolved' && t.defendant.kind === 'family' && t.defendant.characterId === c.id);

/** A woman who leaves must be at home, not accused, and hold nothing that would
 *  be left empty. */
const free = (state: GameState, c: Character) =>
  !isMarried(c, state.family) && !c.captivity && !c.illSeasons
  && (!leavesTheHouse(c) || (isAtHome(state, c) && state.regency?.regentId !== c.id && !onTrial(state, c)));

export const marriageCandidates = (state: GameState): Character[] =>
  marriageableKin(state.family).filter(c => grown(c) && free(state, c));

/** Why nobody can be married, or null if somebody can. */
export function noMarriageReason(state: GameState): string | null {
  if (marriageCandidates(state).length > 0) return null;
  const kin = marriageableKin(state.family);
  if (kin.length === 0) return 'You have no son, daughter, brother or sister to marry.';
  if (!kin.some(grown)) return `None of your children or siblings is ${BALANCE.marriage.minAge} yet.`;
  return 'Every grown son, daughter, brother and sister is married, ill, captive, away or on trial.';
}

const pick = <T>(list: readonly T[], rng: RngFn): T => list[Math.floor(rng() * list.length)];

/** Who the clan offers this relative. The same person all season. */
export function proposedPartner(
  run: { rngSeed: number; turnNumber: number }, clan: Clan, leaderId: string, relative: Character,
): Character {
  const rng = deriveRng(run.rngSeed, run.turnNumber, `action:marriage:partner:${leaderId}:${relative.id}`);
  const bride = !leavesTheHouse(relative);
  const gens = clan.gensName ?? clan.name.replace(/^Gens\s+/, '');
  const traits: HeldTrait[] = [
    { id: pick(TRAIT_DEFINITIONS.filter(t => t.temperament), rng).id, source: 'birth' },
  ];
  const { partnerAge } = BALANCE.marriage;
  return {
    ...generateSpouse(gens, rng),
    id: `partner-${relative.id}-${run.turnNumber}`,
    name: bride
      ? `${pick(ROMAN_NAMES_FEMALE, rng)} ${gens.replace(/ius$/, 'ia')}`
      : `${pick(ROMAN_NAMES_MALE, rng)} ${gens}`,
    role: 'wife',
    age: rngInt(rng, partnerAge.min, partnerAge.max),
    traits,
  };
}

/** The family once `relative` has married `partner`. A bridegroom's wife joins;
 *  a bride is gone, and her husband is not one of the house. */
export function marry(family: Character[], relative: Character, partner: Character, clanId: string): Character[] {
  if (leavesTheHouse(relative)) return family.filter(c => c.id !== relative.id);
  return [
    ...family.map(c => (c.id === relative.id ? { ...c, marriage: { clanId, partnerId: partner.id } } : c)),
    { ...partner, marriage: { clanId, partnerId: relative.id } },
  ];
}

/** What the character view says of their marriage, or null if never married. */
export function marriageLine(state: Pick<GameState, 'family' | 'clans'>, c: Character): string | null {
  if (!c.marriage) return null;
  const partner = state.family.find(f => f.id === c.marriage!.partnerId);
  // A head of the house who has since taken another wife is not a widower.
  if (!partner) return c.isPlayer && state.family.some(f => f.role === 'spouse') ? null : 'Widowed';
  const clan = state.clans.find(x => x.id === c.marriage!.clanId);
  return `Married to ${partner.name}${clan ? `, of ${clan.name}` : ''}`;
}
