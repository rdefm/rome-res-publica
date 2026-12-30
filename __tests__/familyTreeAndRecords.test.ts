// Ticket 33 — the painted family tree and the case records.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { viewCard } from '../src/engine/cardRunner';
import { caseStateOf } from '../src/engine/caseState';
import { calcPlayerElectionScore, resolveElection } from '../src/engine/electionEngine';
import { applyInvokeAncestors, invokeAncestorsBonus } from '../src/engine/trialEngine';
import { getAncestorArgumentBonus, getAncestryVotes } from '../src/engine/houseEngine';
import { applySuccession } from '../src/engine/inheritanceEngine';
import { describeHouse } from '../src/engine/floorplanEngine';
import { EVENT_PACKAGES } from '../src/data/packages';
import { HOUSE_FURNISHINGS } from '../src/data/houseFurnishings';
import { GLOSSARY_TERMS } from '../src/data/glossaryTerms';
import type { HonouredDead } from '../src/models/house';
import type { CaseState } from '../src/models/event';

const tree = HOUSE_FURNISHINGS.find(f => f.id === 'family-tree')!;
const records = HOUSE_FURNISHINGS.find(f => f.id === 'case-records')!;
const store = () => useGameStore.getState();
const mask: HonouredDead = { id: 'a-1', name: 'Lucius', turnNumber: 0, rememberedDetail: 'who served Rome as Consul' };

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ denarii: 1000, honouredDead: [mask] });
});

describe('the family tree', () => {
  test('is painted in an ala and needs at least one mask', () => {
    expect(tree.roomId).toBe('ala-left');
    useGameStore.setState({ honouredDead: [] });
    store().buyFurnishing('family-tree');
    expect(store().denarii).toBe(1000);
    expect(store().house.furnishings).toEqual([]);

    useGameStore.setState({ honouredDead: [mask] });
    store().buyFurnishing('family-tree');
    expect(store().denarii).toBe(1000 - tree.cost);
    expect(describeHouse(store()).find(r => r.id === 'ala-left')!.furnishings.map(f => f.id)).toEqual(['family-tree']);
  });

  test('adds votes at elections, in the standing and in the count', () => {
    const before = calcPlayerElectionScore(store());
    const counted = () => resolveElection({ ...store(), campaigning: 'quaestor' }, () => 0.5).playerVotes;
    const countedBefore = counted();
    store().buyFurnishing('family-tree');
    const votes = getAncestryVotes(store().house);
    expect(votes).toBeGreaterThan(0);
    expect(calcPlayerElectionScore(store())).toBe(before + votes);
    expect(counted()).toBe(countedBefore + votes);
  });

  test('strengthens an appeal to the ancestors at a trial', () => {
    const prep = { ethos: 0, actionsUsed: [] } as unknown as Parameters<typeof applyInvokeAncestors>[0];
    store().buyFurnishing('family-tree');
    const extra = getAncestorArgumentBonus(store().house);
    expect(extra).toBeGreaterThan(0);
    expect(applyInvokeAncestors(prep, 100, extra).ethos).toBe(invokeAncestorsBonus(100) + extra);
  });
});

describe('the veteran\'s debt', () => {
  const pkg = EVENT_PACKAGES.find(p => p.id === 'pkg-veterans-debt')!;
  const view = (cardId: string, found: CaseState = {}) => {
    const event = { defId: pkg.id, firedAtTurn: 1, targetCharacterId: 'pc-1', caseState: found };
    return viewCard(pkg, cardId, store(), undefined, caseStateOf(pkg, event, 1))!;
  };
  const choice = (cardId: string, id: string) => view(cardId).choices.find(c => c.id === id);

  test('the appeal to the house moves the judge further with the tree painted', () => {
    const lean = (id: string, result: 'success' | 'failure' = 'success') => {
      const outcome = pkg.cards.find(c => c.id === 'opening')!.choices.find(c => c.id === id)![result]!;
      return (outcome.changes!.find(c => c.name === 'lean') as { add: number }).add;
    };
    expect(choice('opening', 'house')).toBeDefined();
    expect(choice('opening', 'house-tree')).toBeUndefined();
    store().buyFurnishing('family-tree');
    expect(choice('opening', 'house')).toBeUndefined();
    expect(choice('opening', 'house-tree')).toBeDefined();
    expect(lean('house-tree')).toBeGreaterThan(lean('house'));
    // Never worse than without the tree.
    expect(lean('house-tree', 'failure')).toBe(lean('house'));
  });

  test('the records improve the odds of the legal arguments, and say so', () => {
    const found = { readTablets: true };
    const odds = (id: string) => view('opening', found).choices.find(c => c.id === id)!;
    const law = odds('law').odds!;
    const form = odds('form').odds!;
    store().buyFurnishing('case-records');
    expect(odds('law').odds).toBeGreaterThan(law);
    expect(odds('form').odds).toBeGreaterThan(form);
    expect(odds('law').factors.map(f => f.label)).toContain('Your records hold a case like this');
  });
});

test('both pass to the heir', () => {
  store().buyFurnishing('family-tree');
  store().buyFurnishing('case-records');
  useGameStore.setState(s => ({
    family: [...s.family, { ...s.family.find(c => c.isPlayer)!, id: 'heir', isPlayer: false, role: 'son', age: 20 }],
  }));
  useGameStore.setState(applySuccession(store(), 'heir', false));
  expect(store().family.find(c => c.id === 'heir')!.isPlayer).toBe(true);
  expect(store().house.furnishings).toEqual(['family-tree', 'case-records']);
});

test('both furnishings have glossary terms', () => {
  for (const f of [tree, records]) {
    expect(GLOSSARY_TERMS.some(t => t.id === f.glossaryTermId)).toBe(true);
  }
});
