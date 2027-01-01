// Characters ticket 05 — what a trait, a milestone or an ambition promises
// happens in a game.

import { useGameStore } from '../src/state/gameStore';
import { changeTrait, traitIds } from '../src/engine/traitEngine';
import { calcHouseholdIncome } from '../src/engine/resourceEngine';
import { TRAIT_DEFINITIONS } from '../src/data/traits';
import type { HeldTrait } from '../src/models/character';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

const store = () => useGameStore.getState();
const held = (...ids: string[]): HeldTrait[] => ids.map(id => ({ id, source: 'birth' }));
const pater = () => store().family.find(c => c.isPlayer)!;

/** A new game in which only the pater holds the given traits. */
function startWith(...ids: string[]) {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 12345,
    family: store().family.map(c => ({ ...c, traits: c.isPlayer ? held(...ids) : [] })),
  });
}

const withMilestone = (definitionId: string, threshold: number) =>
  store().legacyObjectives.map(o =>
    o.definitionId === definitionId ? { ...o, currentValue: threshold, milestonesReached: [threshold] } : o);

describe('changing traits', () => {
  it('removes the traits a new one excludes, and reports both', () => {
    const { person, changes } = changeTrait({ traits: held('ruthless') }, { gain: 'nobilitas', source: 'legacy' });
    expect(traitIds(person)).toEqual(['nobilitas']);
    expect(changes).toEqual([
      { traitId: 'nobilitas', change: 'gained' },
      { traitId: 'ruthless', change: 'lost' },
    ]);
  });

  it('changes nothing for a trait already held or not held', () => {
    const person = { traits: held('nobilitas') };
    expect(changeTrait(person, { gain: 'nobilitas', source: 'event' }).changes).toEqual([]);
    expect(changeTrait(person, { lose: 'ruthless' }).changes).toEqual([]);
  });

  it('claims no auctoritas anywhere', () => {
    expect(JSON.stringify(TRAIT_DEFINITIONS)).not.toContain('auctoritas');
  });
});

describe('season bonuses', () => {
  it('are forecast, paid and reported for each holder in the house', () => {
    // Sharp Mind adds the same Rhetoric as Father of the Senate and pays nothing.
    startWith('sharp_mind');
    const base = calcHouseholdIncome(store()).fides;
    startWith('father_of_senate', 'conqueror', 'nobilitas');
    useGameStore.setState({
      family: store().family.map(c => (c.role === 'spouse' ? { ...c, traits: held('ancient_blood') } : c)),
    });
    expect(calcHouseholdIncome(store())).toMatchObject({
      fides: base + 5, traits: { imperium: 3, lifetimeDignitas: 8 },
    });

    const before = store().imperium;
    store().endSeason();
    expect(store().imperium - before).toBe(3);
    expect(store().lastSeasonLedger!.traits).toContain(
      "Your house's traits bring +8 Dignitas, +5 Fides, +3 Imperium.");
  });
});

describe('legacy milestones', () => {
  it('grant their trait to the pater once, and say so', () => {
    startWith();
    useGameStore.setState({ legacyObjectives: withMilestone('survival_legacy', 200), pendingEvents: [] });
    store().endSeason();

    expect(traitIds(pater())).toContain('ancient_blood');
    expect(store().grantedMilestoneTraits).toEqual(['survival_legacy:200']);
    expect(store().lastSeasonLedger!.traits!.join(' ')).toContain('gains the trait Ancient Blood (Eternal Gens).');
    const cards = [store().activeEvent, ...store().pendingEvents].filter(e => e?.defId === 'evt-legacy-trait');
    expect(cards).toHaveLength(1);

    useGameStore.setState({ family: store().family.map(c => (c.isPlayer ? { ...c, traits: [] } : c)) });
    store().endSeason();
    expect(traitIds(pater())).not.toContain('ancient_blood');
  });

  it('are paid out on loading a save that had already passed one', () => {
    startWith();
    const { grantedMilestoneTraits: _absent, ...old } = store();
    store().loadGame({
      ...old, legacyObjectives: withMilestone('consular_line', 7), activeEvent: null, pendingEvents: [],
    } as never);

    expect(traitIds(pater())).toContain('nobilitas');
    expect(store().activeEvent?.defId).toBe('evt-legacy-trait');

    store().loadGame(store());
    expect(store().pendingEvents).toEqual([]);
  });
});

describe('ambition rewards', () => {
  it("grant the trait to the ambition's person", () => {
    startWith('ruthless');
    useGameStore.setState({
      fides: 500,
      ambitions: [{
        definitionId: 'great_orator', scope: 'character', status: 'active',
        assignedCharacterId: pater().id, turnActivated: 0,
      }],
    });
    store().endSeason();

    expect(traitIds(pater())).toEqual(['great_orator']);
    expect(store().lastSeasonLedger!.traits).toEqual([
      `${pater().name} gains the trait Great Orator (Voice of the Republic).`,
      `${pater().name} loses the trait Ruthless (Voice of the Republic).`,
    ]);
  });
});
