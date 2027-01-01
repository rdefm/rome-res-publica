jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { effectiveSkill, skillBreakdown } from '../src/engine/skillEngine';
import { traitsExclude } from '../src/engine/traitEngine';
import { TRAIT_DEFINITIONS } from '../src/data/traits';
import type { Character } from '../src/models/character';
import type { ClanLeader } from '../src/models/clan';

const SKILLS = ['rhetoric', 'martial', 'intrigus'] as const;

type Person = Character | ClanLeader;
const people = (): Person[] => {
  const s = useGameStore.getState();
  return [...s.family, ...s.clans.flatMap(c => c.leaders)];
};
const shown = () => Object.fromEntries(
  people().map(p => [p.id, SKILLS.map(k => effectiveSkill(p, k))]),
);
const leader = (id: string) => people().find(p => p.id === id)!;

describe('the trait list', () => {
  it('excludes both ways, whichever side lists it', () => {
    expect(traitsExclude('ruthless', 'iron_will')).toBe(true);
    expect(traitsExclude('iron_will', 'ruthless')).toBe(true);
    expect(traitsExclude('sharp_mind', 'iron_will')).toBe(false);
  });

  it('gives every trait an icon', () => {
    expect(TRAIT_DEFINITIONS.filter(t => !t.icon)).toEqual([]);
  });
});

describe('a held trait', () => {
  const man = { skills: { rhetoric: 3, martial: 4, intrigus: 6 } };
  const orator = { ...man, traits: [{ id: 'silver_tongue', source: 'event' as const }] };

  it('is named in the breakdown with its change', () => {
    expect(skillBreakdown(orator, 'rhetoric')).toEqual({
      total: 7,
      parts: [
        { source: 'base', label: 'Base', value: 3 },
        { source: 'trait', label: 'Silver Tongue', value: 4 },
      ],
    });
  });

  it('returns the skill to where it was once lost', () => {
    expect(effectiveSkill({ ...orator, traits: [] }, 'rhetoric')).toBe(effectiveSkill(man, 'rhetoric'));
  });
});

describe('a new game', () => {
  it('shows the starting leaders the skills they had before', () => {
    useGameStore.getState().startGame('standard');
    expect(SKILLS.map(k => effectiveSkill(leader('cornelius-scipio'), k))).toEqual([8, 4, 6]);
    expect(SKILLS.map(k => effectiveSkill(leader('cornelius-rufus'), k))).toEqual([5, 8, 4]);
  });
});

describe('a save from before the lists were merged', () => {
  /** Puts the game back into the old shape: string lists, totals in `skills`. */
  function oldSave() {
    useGameStore.getState().startGame('standard');
    const s = useGameStore.getState();
    const [pater, ...rest] = s.family;
    return JSON.parse(JSON.stringify({
      ...s,
      family: [
        { ...pater, traits: ['ambitious'], inheritedTraits: [] },
        ...rest.map(c => ({ ...c, traits: ['content'], inheritedTraits: [] })),
        // A child whose trait was written into his skills at birth.
        {
          ...pater, id: 'child-1', role: 'son', isPlayer: false, age: 4,
          skills: { rhetoric: 5, martial: 1, intrigus: 1 },
          traits: [], inheritedTraits: ['silver_tongue'],
        },
      ],
      clans: s.clans.map(c => ({
        ...c,
        leaders: c.leaders.map(l => ({
          ...l,
          skills: {
            rhetoric: effectiveSkill(l, 'rhetoric'),
            martial: effectiveSkill(l, 'martial'),
            intrigus: effectiveSkill(l, 'intrigus'),
          },
          traits: l.traits?.map(t => t.id),
        })),
      })),
    }));
  }

  it('loads with every displayed skill unchanged, and again when loaded twice', async () => {
    const saved = oldSave();
    const before = Object.fromEntries(
      [...saved.family, ...saved.clans.flatMap((c: any) => c.leaders)]
        .map((p: any) => [p.id, SKILLS.map(k => p.skills[k])]),
    );

    await saveProvider.save(saved);
    useGameStore.getState().loadGame((await saveProvider.load())!);
    expect(shown()).toEqual(before);
    const child = leader('child-1') as Character;
    expect(child.traits).toEqual([{ id: 'silver_tongue', source: 'birth' }]);
    expect(child.skills.rhetoric).toBe(1);
    expect(child).not.toHaveProperty('inheritedTraits');

    await saveProvider.save(useGameStore.getState());
    useGameStore.getState().loadGame((await saveProvider.load())!);
    expect(shown()).toEqual(before);
    expect((leader('child-1') as Character).skills.rhetoric).toBe(1);
  });
});
