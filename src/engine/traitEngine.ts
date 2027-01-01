/**
 * Reading the one list of traits, and converting saves made when there were two.
 */
import { TRAIT_DEFINITIONS, type TraitDefinition } from '../data/traits';
import type { Character, CharacterSkills, HeldTrait, TraitSource } from '../models/character';
import type { Clan, ClanLeader } from '../models/clan';

export function getTrait(id: string): TraitDefinition | undefined {
  return TRAIT_DEFINITIONS.find(t => t.id === id);
}

export function traitIds(person: { traits?: HeldTrait[] } | null | undefined): string[] {
  return (person?.traits ?? []).map(t => t.id);
}

export function heldTraits(ids: string[], source: TraitSource): HeldTrait[] {
  return ids.map(id => ({ id, source }));
}

/** True when the two cannot be held together. Either one listing it is enough. */
export function traitsExclude(a: string, b: string): boolean {
  return !!getTrait(a)?.exclusiveWith?.includes(b) || !!getTrait(b)?.exclusiveWith?.includes(a);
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
