jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { answerOmen, candidacyParties, candidacyPutOff, omenChoices, omenFor, receiveOmen } from '../src/engine/omenEngine';
import { getOfficeStatus } from '../src/engine/officeStatus';
import { OFFICES } from '../src/data/offices';
import { traitsExclude } from '../src/engine/traitEngine';
import { saveProvider } from '../src/state/saveLoad';
import { BALANCE } from '../src/data/balance';
import type { HeldTrait } from '../src/models/character';
import type { Omen } from '../src/models/omen';

const store = () => useGameStore.getState();
const pater = () => store().family.find(c => c.isPlayer)!;
const son = () => store().family.find(c => !c.isPlayer && c.role === 'son')!;
const leaders = () => store().clans.flatMap(c => c.leaders);
const appius = () => leaders().find(l => l.id === 'claudius-pulcher')!;
const neutral = () => leaders().find(l => l.id === 'claudius-marcellus')!;

const pious: HeldTrait[] = [{ id: 'pious', source: 'event' }];

/** The first season whose omen for this man is of `kind` (null: none). */
const turnWith = (characterId: string, kind: 'ill' | 'good' | null) => {
  for (let turn = 1; turn < 500; turn++) {
    if ((omenFor(store().rngSeed, turn, `candidacy:${characterId}`)?.kind ?? null) === kind) return turn;
  }
  throw new Error('no such season');
};

const quaestor = OFFICES.find(o => o.id === 'quaestor')!;

const give = (id: string, traits: HeldTrait[]) => useGameStore.setState({
  family: store().family.map(c => (c.id === id ? { ...c, traits } : c)),
});

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1,
    family: store().family.map(c => (c.isPlayer ? { ...c, age: 40 } : { ...c, loyalty: 80 })),
  });
});

test('Appius starts Impious, and the two traits exclude each other', () => {
  expect(appius().traits?.map(t => t.id)).toContain('impious');
  expect(traitsExclude('pious', 'impious')).toBe(true);
});

test('a season without an omen declares at once', () => {
  useGameStore.setState({ turnNumber: turnWith(pater().id, null) });
  store().declareCampaign('quaestor');
  expect(store()).toMatchObject({ pendingOmen: null, campaigning: 'quaestor' });
});

describe('an ill omen', () => {
  beforeEach(() => {
    useGameStore.setState({ turnNumber: turnWith(pater().id, 'ill') });
    give(son().id, pious);
  });

  test('heeding it puts the candidacy off with nothing spent', () => {
    const { denarii, fides } = store();
    const [before, loyalty] = [appius().relationship, son().loyalty];
    store().declareCampaign('quaestor');
    expect(store().campaigning).toBeNull();
    store().answerOmen('heed');
    expect(store()).toMatchObject({ campaigning: null, pendingOmen: null, denarii, fides });
    expect(appius().relationship).toBe(before + BALANCE.omens.impious.heeded);
    expect(son().loyalty).toBe(loyalty);
  });

  test('ignoring it goes ahead and moves the Pious and Impious, not the rest', () => {
    const [scorner, other, loyalty] = [appius().relationship, neutral().relationship, son().loyalty];
    store().declareCampaign('quaestor');
    store().answerOmen('ignore');
    expect(store().campaigning).toBe('quaestor');
    expect(son().loyalty).toBe(loyalty + BALANCE.omens.pious.ignored);
    expect(appius().relationship).toBe(scorner + BALANCE.omens.impious.ignored);
    expect(neutral().relationship).toBe(other);
  });

  test('heeding it bars that man, and only him, until next season', () => {
    store().declareCampaign('quaestor');
    store().answerOmen('heed');
    const regard = appius().relationship;
    store().declareCampaign('aedile');
    expect(store()).toMatchObject({ pendingOmen: null, campaigning: null });
    expect(appius().relationship).toBe(regard);
    expect(getOfficeStatus(pater(), quaestor, store())).toMatchObject({ status: 'locked', reason: /omen/ });
    expect(candidacyPutOff(store(), son().id)).toBe(false);
    store().endSeason();
    expect(candidacyPutOff(store(), pater().id)).toBe(false);
  });

  test('once gone against, it is not asked about again', () => {
    store().declareCampaign('quaestor');
    store().answerOmen('ignore');
    store().declareCampaign('aedile');
    expect(store()).toMatchObject({ pendingOmen: null, campaigning: 'aedile' });
  });

  test('a Pious candidate gains strain, less with a finer shrine', () => {
    give(pater().id, pious);
    const { received, against } = BALANCE.omens.strain;
    const before = pater().strain ?? 0;
    store().declareCampaign('quaestor');
    expect(pater().strain).toBe(before + received);
    store().answerOmen('ignore');
    expect(pater().strain).toBe(before + received + against);

    const house = { ...store().house!, furnishings: ['household-shrine'] };
    const omen: Omen = { key: 'test', kind: 'ill', text: '' };
    const patch = receiveOmen({ ...store(), house, omensAnswered: [] }, omen, candidacyParties(store(), pater().id));
    expect(patch.family!.find(c => c.isPlayer)!.strain).toBe(before + received + against + received / 2);
  });

  test('a relative draws one too, and the choice says what it costs and who minds', () => {
    useGameStore.setState({ turnNumber: turnWith(son().id, 'ill'), familyRank: 'plebeian' });
    expect(store().declareTribuneCandidate(son().id)).toBeNull();
    const [heed, ignore] = omenChoices(store(), store().pendingOmen!);
    expect(heed.lines[0]).toMatch(/Nothing is spent/);
    expect(heed.lines.join(' ')).toContain(appius().name);
    expect(ignore.lines.join(' ')).toContain(appius().name);
    store().answerOmen('ignore');
    expect(store().tribuneCandidateId).toBe(son().id);
  });

  test('the bar and the omen survive a reload', async () => {
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    store().declareCampaign('quaestor');
    const first = store().pendingOmen!.omen;
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    store().declareCampaign('quaestor');
    expect(store().pendingOmen!.omen).toEqual(first);
    store().answerOmen('heed');
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    expect(candidacyPutOff(store(), pater().id)).toBe(true);
  });
});

test('a good omen pleases the Pious and the candidacy goes ahead', () => {
  useGameStore.setState({ turnNumber: turnWith(pater().id, 'good') });
  give(son().id, pious);
  const loyalty = son().loyalty;
  store().declareCampaign('quaestor');
  store().answerOmen('accept');
  expect(son().loyalty).toBe(loyalty + BALANCE.omens.pious.good);
  expect(store().campaigning).toBe('quaestor');
});

test('an omen leaves the odds of winning alone', () => {
  const patch = answerOmen(store(), { key: 'test', kind: 'ill', text: '' }, candidacyParties(store(), pater().id), 'ignore');
  expect(patch).not.toHaveProperty('campaignEfforts');
});
