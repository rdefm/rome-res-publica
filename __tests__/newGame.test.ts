// v2 ticket 08 — the two starts, patrician/plebeian rank, and four-tab deep links.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { generateAgenda } from '../src/engine/agendaEngine';
import { START_DEFINITIONS } from '../src/data/startDefinitions';
import { GLOSSARY_TERMS } from '../src/data/glossaryTerms';
import { BALANCE } from '../src/data/balance';

// Omens would put candidacies off; omenEngine.test.ts covers them.
beforeAll(() => { BALANCE.omens.chance = 0; });

const store = () => useGameStore.getState();
const paterId = () => store().family.find(c => c.isPlayer)!.id;

describe('the two starts', () => {
  test('the picker offers the Junii Bruti and the Gens Sergia only', () => {
    expect(START_DEFINITIONS.map(d => d.name))
      .toEqual(['Junii Bruti', 'Gens Sergia']);
  });

  test('each start has its own family, resources and rank', () => {
    store().startGame('standard');
    const junii = store();
    store().startGame('sergii');
    const sergii = store();

    expect(junii.familyRank).toBe('plebeian');
    expect(sergii.familyRank).toBe('patrician');
    expect(sergii.gensPlural).toBe('Sergii');
    expect(sergii.family.find(c => c.isPlayer)!.name).toContain('Sergius');
    expect(sergii.denarii).toBe(BALANCE.newGame.sergii.startingDenarii);
    expect(sergii.denarii).not.toBe(junii.denarii);
    // No start opens on a notice card.
    expect(sergii.pendingEvents).toEqual([]);
  });

  test('rank survives a save and reload', async () => {
    store().startGame('sergii');
    await saveProvider.save(store());
    store().startGame('standard');
    store().loadGame((await saveProvider.load())!);
    expect(store().familyRank).toBe('patrician');
  });
});

describe('the Tribunate', () => {
  const declare = () => {
    useGameStore.setState({
      family: store().family.map(c => (c.isPlayer ? { ...c, age: 40 } : c)),
    });
    store().declareTribuneCandidate(paterId());
  };

  test('a patrician cannot stand', () => {
    store().startGame('sergii');
    declare();
    expect(store().tribuneCandidateId).toBeNull();
  });

  test('a plebeian can', () => {
    store().startGame('standard');
    declare();
    expect(store().tribuneCandidateId).toBe(paterId());
  });
});

describe('deep links', () => {
  test('agenda items point at the tab and section that hold the thing', () => {
    store().startGame('standard');
    useGameStore.setState({ flags: { ...store().flags, seasonsSinceLastBillPassed: 2 } });
    const item = generateAgenda(store()).find(i => i.id === 'agenda-senate-idle')!;
    expect(item.target).toEqual({ tab: 'Roma', section: 'senate' });
  });

  test('every glossary link names a tab, with a section where the tab has them', () => {
    const sections: Record<string, (string | undefined)[]> = {
      Domus: ['house', 'family', 'clients'],
      Orbis: ['map', 'armies', 'holdings'],
      Roma: ['people', 'senate', 'offices', 'voters'],
    };
    for (const term of GLOSSARY_TERMS.filter(t => t.relatedTab)) {
      expect(sections[term.relatedTab!]).toContain(term.relatedSection);
    }
  });
});
