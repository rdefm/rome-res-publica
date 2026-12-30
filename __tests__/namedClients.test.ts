// Ticket 16 — named clients: attention, warning, drift, and how they are earned.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { clientNeed, clientStanding, clientUse } from '../src/engine/clientEngine';
import { generateAgenda } from '../src/engine/agendaEngine';
import { applyEffectString } from '../src/engine/resourceEngine';
import { saveProvider } from '../src/state/saveLoad';
import { EVENT_PACKAGES } from '../src/data/packages';
import { BALANCE } from '../src/data/balance';
import type { Client } from '../src/models/client';

const store = () => useGameStore.getState();
const { max, warnAt } = BALANCE.clients.attention;

const client = (id: string, extra: Partial<Client> = {}): Client => ({
  id, name: id, type: 'muscle', flavourTitle: 'Veteran', flavourText: '', bonus: {}, acquiredTurn: 0, ...extra,
});

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ rngSeed: 1, clients: [client('Marcus')] });
});

const season = (morning: boolean) => {
  store().setBlockChoice('morning', morning ? { option: 'receive-clients' } : null);
  store().endSeason();
};

const marcus = () => store().clients.find(c => c.id === 'Marcus');
const agendaWarning = () => generateAgenda(store()).find(i => i.id === 'agenda-warning-client-Marcus');

test('a client has a need and a use', () => {
  expect(clientNeed(marcus()!)).toBeTruthy();
  expect(clientUse(marcus()!)).toBeTruthy();
  expect(clientNeed(client('x', { flavourTitle: 'Unheard of' }))).toBeTruthy();
});

test('receiving in the morning keeps every client fully attended', () => {
  for (let i = 0; i < max + 1; i++) season(true);
  expect(clientStanding(marcus()!)).toEqual({ standing: 'attended', attention: max });
});

test('a neglected client warns before leaving', () => {
  for (let i = 0; i < max - warnAt; i++) season(false);
  expect(clientStanding(marcus()!).standing).toBe('warned');
  expect(store().seasonOverlayEvents.some(e => e.includes('Marcus'))).toBe(true);
  expect(agendaWarning()).toBeTruthy();

  for (let i = 0; i < warnAt; i++) season(false);
  expect(marcus()).toBeUndefined();
  expect(store().seasonOverlayEvents.some(e => e.includes('Marcus has stopped calling'))).toBe(true);
});

test('a warned client is won back by one reception', () => {
  for (let i = 0; i < max - 1; i++) season(false);
  season(true);
  expect(marcus()!.attention).toBe(max);
  expect(agendaWarning()).toBeUndefined();
});

test('nothing moves while the pater is away', () => {
  useGameStore.setState({
    family: store().family.map(c => (c.isPlayer ? { ...c, captivity: { captorName: 'Carthage' } as never } : c)),
  });
  season(false);
  expect(marcus()!.attention).toBeUndefined();
});

test('no warning is raised while the pater cannot receive', () => {
  for (let i = 0; i < max - warnAt; i++) season(false);
  useGameStore.setState({
    family: store().family.map(c => (c.isPlayer ? { ...c, captivity: { captorName: 'Carthage' } as never } : c)),
  });
  expect(agendaWarning()).toBeUndefined();
});

test('a provincial client never drifts', () => {
  useGameStore.setState({ clients: [client('Marcus', { isProvincialClient: true })] });
  for (let i = 0; i < max + 1; i++) season(false);
  expect(clientStanding(marcus()!).standing).toBe('distant');
});

test('attention survives a save and load', async () => {
  season(false);
  await saveProvider.save(store());
  useGameStore.setState({ clients: [] });
  store().loadGame((await saveProvider.load())!);
  expect(marcus()!.attention).toBe(max - 1);
});

test.each([
  ['pkg-veterans-boundary', 'door', 'speak', 'Veteran'],
  ['pkg-tenants-seed-corn', 'grateful', 'done', 'Tenant farmer'],
  ['pkg-manumission', 'ask', 'free', 'Freedman'],
])('%s earns a client', (pkgId, cardId, choiceId, title) => {
  const pkg = EVENT_PACKAGES.find(p => p.id === pkgId)!;
  const choice = pkg.cards.find(c => c.id === cardId)!.choices.find(c => c.id === choiceId)!;
  const patch = applyEffectString(choice.success.effects!, store(), { rng: () => 0.5 });
  expect(patch._addClient?.flavourTitle).toBe(title);
});

test('freeing a slave asks nothing further', () => {
  const pkg = EVENT_PACKAGES.find(p => p.id === 'pkg-manumission')!;
  const after = pkg.cards.find(c => c.id === 'freed')!;
  expect(after.choices).toHaveLength(1);
  expect(after.choices[0].success.effects).toBeUndefined();
});
