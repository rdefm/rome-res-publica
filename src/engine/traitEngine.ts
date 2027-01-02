/**
 * Reading the one list of traits, and converting saves made when there were two.
 */
import { TRAIT_DEFINITIONS, type TraitDefinition } from '../data/traits';
import type { Character, CharacterSkills, HeldTrait, TraitSource } from '../models/character';
import type { Clan, ClanLeader } from '../models/clan';
import type { Staff } from '../models/staff';

export function getTrait(id: string): TraitDefinition | undefined {
  return TRAIT_DEFINITIONS.find(t => t.id === id);
}

export function traitIds(person: { traits?: HeldTrait[] } | null | undefined): string[] {
  return (person?.traits ?? []).map(t => t.id);
}

export function heldTraits(ids: string[], source: TraitSource): HeldTrait[] {
  return ids.map(id => ({ id, source }));
}

/** The traits the player knows of. */
export const knownTraits = (traits: HeldTrait[] = []) => traits.filter(t => !t.hidden);

export const hasHiddenTrait = (person: { traits?: HeldTrait[] }) => !!person.traits?.some(t => t.hidden);

/** What is said of one with a trait that cannot be seen. */
export const UNCLEAR = 'Something is not clear';

/** True when the two cannot be held together. Either one listing it is enough. */
export function traitsExclude(a: string, b: string): boolean {
  return !!getTrait(a)?.exclusiveWith?.includes(b) || !!getTrait(b)?.exclusiveWith?.includes(a);
}

// ─── Gaining and losing ──────────────────────────────────────────────────────

export interface TraitChange {
  traitId: string;
  change: 'gained' | 'lost';
}

/** The one way a trait is gained or lost. Gaining one removes those it
 *  excludes; every change made is returned so it can be reported. */
export function changeTrait<T extends { traits?: HeldTrait[] }>(
  person: T,
  request: { gain: string; source: TraitSource; from?: string } | { lose: string },
): { person: T; changes: TraitChange[] } {
  const held = person.traits ?? [];
  const has = (id: string) => held.some(t => t.id === id);

  if ('lose' in request) {
    if (!has(request.lose)) return { person, changes: [] };
    return {
      person: { ...person, traits: held.filter(t => t.id !== request.lose) },
      changes: [{ traitId: request.lose, change: 'lost' }],
    };
  }

  const { gain, source, from } = request;
  if (!getTrait(gain) || has(gain)) return { person, changes: [] };
  const lost = held.filter(t => traitsExclude(t.id, gain)).map(t => t.id);
  return {
    person: { ...person, traits: [...held.filter(t => !lost.includes(t.id)), { id: gain, source, ...(from ? { from } : {}) }] },
    changes: [
      { traitId: gain, change: 'gained' },
      ...lost.map((traitId): TraitChange => ({ traitId, change: 'lost' })),
    ],
  };
}

export function describeTraitChange(name: string, { traitId, change }: TraitChange, reason?: string): string {
  const trait = getTrait(traitId)?.name ?? traitId;
  return `${name} ${change === 'gained' ? 'gains' : 'loses'} the trait ${trait}${reason ? ` (${reason})` : ''}.`;
}

/** A relative, clan leader or member of staff by id; 'pater' is the head of
 *  the house, and a household role is whoever holds it. */
export function findPerson(
  people: { family?: Character[]; clans?: Clan[]; staff?: Staff[] }, who: string,
): Character | ClanLeader | Staff | undefined {
  return people.family?.find(c => (who === 'pater' ? c.isPlayer : c.id === who))
    ?? people.clans?.flatMap(c => c.leaders).find(l => l.id === who)
    ?? people.staff?.find(s => s.id === who || s.role === who);
}

/** The changes that may be told of: none to a trait that could not be seen. */
export function knownChanges(before: { traits?: HeldTrait[] }, changes: TraitChange[]): TraitChange[] {
  const hidden = (before.traits ?? []).filter(t => t.hidden).map(t => t.id);
  return changes.filter(c => !(c.change === 'lost' && hidden.includes(c.traitId)));
}

/** Gives one relative a trait, with the lines that report it. */
export function giveTrait(
  family: Character[],
  characterId: string,
  traitId: string,
  source: TraitSource,
  from?: string,
): { family: Character[]; reports: string[] } {
  const target = family.find(c => c.id === characterId);
  if (!target) return { family, reports: [] };
  const { person, changes } = changeTrait(target, { gain: traitId, source, from });
  return {
    family: family.map(c => (c.id === characterId ? person : c)),
    reports: changes.map(c => describeTraitChange(target.name, c, from)),
  };
}

// ─── Season bonuses ──────────────────────────────────────────────────────────

export type TraitBonuses = Required<NonNullable<TraitDefinition['resourceBonuses']>>;

/** What the house's traits pay each season. `family` is the living house. */
export function traitBonusTotals(family: Character[]): TraitBonuses {
  const total: TraitBonuses = { fides: 0, imperium: 0, lifetimeDignitas: 0 };
  for (const id of family.flatMap(traitIds)) {
    const bonus = getTrait(id)?.resourceBonuses;
    for (const key of Object.keys(total) as (keyof TraitBonuses)[]) total[key] += bonus?.[key] ?? 0;
  }
  return total;
}

const BONUS_LABELS: Record<keyof TraitBonuses, string> = {
  lifetimeDignitas: 'Dignitas', fides: 'Fides', imperium: 'Imperium',
};

/** "+3 Dignitas, +5 Fides", or '' when there is nothing. */
export function traitBonusText(bonus: Partial<TraitBonuses>): string {
  return (Object.keys(BONUS_LABELS) as (keyof TraitBonuses)[])
    .filter(key => bonus[key])
    .map(key => `+${bonus[key]} ${BONUS_LABELS[key]}`)
    .join(', ');
}

// ─── Saves from before the lists were merged ─────────────────────────────────
// Those held trait ids as plain strings (a relative's in two lists) and had
// each trait's skill change already written into `skills`. The old shape is
// what marks a person as unconverted, so a second load leaves him alone.

/** The base skills that show the same totals once the traits are added live. */
function toBaseSkills(skills: CharacterSkills, ids: string[]): CharacterSkills {
  const base = { ...skills };
  for (const skill of Object.keys(base) as (keyof CharacterSkills)[]) {
    const change = ids.reduce((sum, id) => sum + (getTrait(id)?.skillModifiers[skill] ?? 0), 0);
    if (change !== 0) base[skill] = Math.max(0, Math.min(10, base[skill])) - change;
  }
  return base;
}

export function convertFamilyTraits(family: Character[]): Character[] {
  return family.map(person => {
    const { inheritedTraits, ...rest } = person as Character & { inheritedTraits?: string[] };
    if (!inheritedTraits) return person;
    const ids = [...(rest.traits as unknown as string[]), ...inheritedTraits];
    return { ...rest, traits: heldTraits(ids, 'birth'), skills: toBaseSkills(rest.skills, ids) };
  });
}

function convertLeader(leader: ClanLeader): ClanLeader {
  const ids: unknown[] = leader.traits ?? [];
  if (!ids.every((id): id is string => typeof id === 'string') || ids.length === 0) return leader;
  return { ...leader, traits: heldTraits(ids, 'birth'), skills: toBaseSkills(leader.skills, ids) };
}

export function convertClanTraits(clans: Clan[]): Clan[] {
  return clans.map(clan => ({ ...clan, leaders: clan.leaders.map(convertLeader) }));
}
