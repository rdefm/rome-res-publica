// v2 revisions 09: the season draw's older events as packages, with the same
// ids, conditions, weights, checks and effects as the definitions they replaced.

import { EVENT_PACKAGES } from '../src/data/packages';
import BEFORE from './fixtures/random-events-before.json';

/** choice: needs client | check | success effects | failure effects | next event */
const now = (id: string) => {
  const pkg = EVENT_PACKAGES.find(p => p.id === id)!;
  return {
    conditions: pkg.conditions,
    weight: pkg.weight,
    ...(pkg.seasons ? { seasons: pkg.seasons } : {}),
    choices: Object.fromEntries(pkg.cards[0].choices.map(c => {
      const client = c.requires?.[0].condition;
      const check = c.check && 'atLeast' in c.check ? `${c.check.skill} ${c.check.atLeast}` : '';
      // The harvest loan's repayment was an event of its own; now it is a card.
      const next = c.success.next === 'repayment' ? 'evt-autumn-repayment' : '';
      return [c.id, [
        client?.type === 'hasClient' ? client.clientType : '',
        check, c.success.effects ?? '', c.failure?.effects ?? '', next,
      ].join('|')];
    })),
  };
};

test.each(Object.entries(BEFORE))('%s is as it was', (id, before) => {
  expect(EVENT_PACKAGES.find(p => p.id === id)!.trigger).toBe('season');
  expect(now(id)).toEqual(before);
});

test('the season draw holds them in their old order', () => {
  const ids = Object.keys(BEFORE);
  expect(EVENT_PACKAGES.slice(0, ids.length).map(p => p.id)).toEqual(ids);
});
