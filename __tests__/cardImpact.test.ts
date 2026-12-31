// v2 revisions 13 — a card says what each choice costs and does, and the result
// screen lists what changed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { viewCard } from '../src/engine/cardRunner';
import { changesOf, stepCity } from '../src/engine/packageStep';
import { codeLines, FOLLOW_UP_HINT } from '../src/engine/cardImpact';
import { getEventPackage } from '../src/engine/eventEngine';
import { CODE_EVENTS } from '../src/data/codeEvents';
import type { EventPackage } from '../src/models/eventPackage';
import type { Secret } from '../src/models/secret';

const store = () => useGameStore.getState();

const pkg = (choices: EventPackage['cards'][0]['choices'], extra: Partial<EventPackage> = {}): EventPackage => ({
  id: 'pkg-impact', trigger: 'queued', conditions: [], weight: 0, start: 'start',
  cards: [{ id: 'start', title: 'T', body: 'B', image: 'x', choices }],
  ...extra,
});
const instance = { defId: 'pkg-impact', firedAtTurn: 1, targetCharacterId: '' };
const view = (p: EventPackage) => viewCard(p, undefined, store())!.choices;

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ denarii: 100, fides: 10 });
});

test('effects are listed in plain words, with gains and losses marked', () => {
  const leader = store().clans[0].leaders[0];
  const [argue] = view(pkg([
    {
      id: 'argue', label: 'Argue', check: { base: 40, modifiers: [] },
      success: { effects: `fides+5|createObligation:${leader.id}:theyOwe:help|addClient:muscle` },
      failure: { effects: `lifetimeDignitas-3|leaderRel:${leader.id}:-5`, followUp: { card: 'start', after: 1 } },
    },
    { id: 'walk', label: 'Walk away', success: {} },
  ]));
  expect(argue.base).toBe(40);
  expect(argue.success).toEqual([
    { text: '+5 Fides', tone: 'good' },
    { text: `${leader.name} owes you a favour`, tone: 'good' },
    { text: 'Gain a client', tone: 'good' },
  ]);
  expect(argue.failure).toEqual([
    { text: '-3 Dignitas', tone: 'bad' },
    { text: `-5 regard with ${leader.name}`, tone: 'bad' },
    { text: FOLLOW_UP_HINT, tone: 'neutral' },
  ]);
});

test('Asses and Fides paid through effects are a cost, and lock the choice', () => {
  const [buy, give, walk] = view(pkg([
    { id: 'buy', label: 'Buy', success: { effects: 'denarii-300|fides+2' } },
    { id: 'give', label: 'Give', success: { effects: 'fides-4' } },
    { id: 'walk', label: 'Walk', success: {} },
  ]));
  expect(buy).toMatchObject({ costText: 'Costs 300 asses', locked: 'You have 100 asses.' });
  expect(buy.success).toEqual([{ text: '+2 Fides', tone: 'good' }]);
  expect(give).toMatchObject({ costText: 'Costs 4 Fides', locked: undefined });
  expect(walk.success).toEqual([{ text: 'Nothing changes', tone: 'neutral' }]);
});

test('a payment through effects never locks every choice on a card', () => {
  const choices = view(pkg([
    { id: 'pay', label: 'Pay', success: { effects: 'denarii-300' } },
    { id: 'refuse', label: 'Refuse', success: { effects: 'fides-50' } },
  ]));
  expect(choices.map(c => c.locked)).toEqual([undefined, undefined]);
});

test('the result lists totals before and after, and who joined', () => {
  const p = pkg([
    { id: 'take', label: 'Take', success: { effects: 'denarii-15|addClient:muscle:Veteran:Titus' } },
    { id: 'walk', label: 'Walk', success: {} },
  ]);
  const before = store().clients.length;
  expect(changesOf(p, instance, 'take', store())).toEqual([
    { text: 'Asses 100 → 85', tone: 'bad' },
    { text: 'New client: Titus', tone: 'good' },
  ]);
  expect(store().clients.length).toBe(before);
  expect(store().denarii).toBe(100);
});

test('every choice the code answers is described', () => {
  const leader = store().clans[0].leaders[0];
  const secret = {
    id: 's1', type: 'affair', holder: leader.id, status: 'held', potency: 1,
    subject: { kind: 'family', characterId: store().family[0].id },
  } as unknown as Secret;
  useGameStore.setState({
    secrets: [secret],
    pendingSecretDemand: { secretId: 's1', leaderId: leader.id, clanId: store().clans[0].id, kind: 'extort' },
  });
  for (const [id, event] of Object.entries(CODE_EVENTS)) {
    for (const choiceId of [...event.choices ?? [], ...Object.values(event.later ?? {}).flat()]) {
      expect([id, choiceId, codeLines(id, choiceId, store()).length > 0]).toEqual([id, choiceId, true]);
    }
  }
  expect(getEventPackage('evt-secret-demand-extortion')).toBeDefined();
});

test('a city event choice is previewed as it will be applied', () => {
  const city = store().cities[0];
  const p = pkg(
    [{ id: 'act', label: 'Act', success: { effects: 'rel:+8,gold:-20' } }, { id: 'no', label: 'No', success: {} }],
    { trigger: 'governor' },
  );
  useGameStore.setState({ activeCityEvent: { defId: p.id, cityId: city.id } });
  const step = stepCity(p, 'act', store())!;
  expect(step.changes.map(l => l.text)).toEqual([
    'Asses 100 → 80',
    expect.stringMatching(`Relations with .+ ${city.relationshipScore} → `),
  ]);
});
