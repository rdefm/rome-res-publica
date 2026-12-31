// Acting on bills costs the midday block (v2 revisions 04).

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { freeCaseBlocks, listBlockOptions, senateClosed } from '../src/engine/dayEngine';
import { BALANCE } from '../src/data/balance';
import { SENATE_CLOSED } from '../src/data/dayBlocks';
import { MAMERTINE_SUMMONS_ID } from '../src/data/senateDebate';
import type { Bill } from '../src/models/bill';

const store = () => useGameStore.getState();

const bill: Bill = {
  id: 'q-1', name: 'Lex Testis', desc: '', support: 0, turnsLeft: 3, passEffect: '', failEffect: '',
};

beforeEach(() => {
  store().startGame('standard', 'senator');
  useGameStore.setState({
    bills: [bill], summonses: [], fides: 200, senate: { ...store().senate, status: 'member' },
  });
});

const attend = () => store().setBlockChoice('midday', { option: 'attend-senate' });
const offered = () => listBlockOptions(store(), 'midday').map(o => o.choice.option);
const actOnBill = () => {
  store().voteBill('q-1', 'vote_for');
  store().speechBill('q-1', 'for');
  store().filibusterBill('q-1');
  store().setQuestionSide('q-1', 'no');
  store().bribeBlock('bill:q-1', 'country');
};

test('without the block the bill is left alone and costs nothing', () => {
  expect(senateClosed(store())).toBe(SENATE_CLOSED.notChosen);
  actOnBill();
  expect(store().bills[0]).toEqual(bill);
  expect(store().fides).toBe(200);
  expect(store().senateActed).toBe(false);
});

test('one block covers every action, at the usual Fides', () => {
  attend();
  store().voteBill('q-1', 'vote_for');
  expect(store().fides).toBe(200 - BALANCE.senate.voteFidesCostDefault);
  store().filibusterBill('q-1');
  store().setQuestionSide('q-1', 'no');
  expect(store().bills[0]).toMatchObject({ playerSide: 'no', heldSeasons: 1 });
});

test('once the house has acted, the midday stays spent', () => {
  attend();
  store().voteBill('q-1', 'vote_for');
  store().setBlockChoice('midday', null);
  expect(store().seasonPlan.midday?.option).toBe('attend-senate');
  expect(freeCaseBlocks(store(), ['midday', 'afternoon'])).toEqual(['afternoon']);

  store().endSeason();
  expect(store().senateActed).toBe(false);
});

test('answering a sitting counts as attending, and cannot be taken back after', () => {
  useGameStore.setState({ summonses: [{ defId: MAMERTINE_SUMMONS_ID, block: 'midday', declined: false }] });
  expect(senateClosed(store())).toBeNull();

  store().voteBill('q-1', 'vote_for');
  store().setSummonsDeclined('midday', true);
  expect(store().summonses[0].declined).toBe(false);
});

test('a man who stays away from a sitting cannot act, whatever last season he chose', () => {
  attend();
  useGameStore.setState({ summonses: [{ defId: 'senate-session', block: 'midday', declined: true }] });
  expect(offered()).not.toContain('attend-senate');
  expect(senateClosed(store())).toBe(SENATE_CLOSED.stayingAway);
  actOnBill();
  expect(store().bills[0]).toEqual(bill);
});

test('proposing needs no block', () => {
  store().submitBill({ ...bill, name: 'Lex Nova' });
  expect(store().bills.map(b => b.name)).toContain('Lex Nova');
});

test('is not offered away from Rome', () => {
  expect(offered()).toContain('attend-senate');
  useGameStore.setState({
    family: store().family.map(c => (c.isPlayer ? { ...c, captivity: { status: 'imprisoned', demandDenarii: 0, capturedTurn: 1 } } : c)),
  });
  expect(offered()).not.toContain('attend-senate');
  expect(senateClosed(store())).toBe(SENATE_CLOSED.away);
});
