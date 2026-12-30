// Muster and levy sanction. Each man's office sits on his own record. The
// house's muster (raiseTroops, no characterId) is sanctioned by an office held
// by any of its men; a man's own levy (raiseLevy) only by the office he holds.

import { useGameStore, INITIAL_STATE } from '../src/state/gameStore';
import { calcLevyCost } from '../src/engine/troopEngine';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

/** A standard game with a son who is aedile and a pater who holds nothing. */
function sonIsAedile() {
  useGameStore.getState().startGame('standard');
  const player = useGameStore.getState().family.find(c => c.isPlayer)!;
  useGameStore.setState({
    family: [
      player,
      { ...player, id: 'son-1', name: 'Gaius', isPlayer: false, officeId: 'aedile', officeSeasons: 4, raisedLegions: [], formalImperium: 0 },
    ],
    denarii: 1000,
  });
  return player;
}

function levyCostPaid(characterId: string) {
  const before = useGameStore.getState().denarii;
  useGameStore.getState().raiseLevy(characterId, 'samnium');
  return before - useGameStore.getState().denarii;
}

afterEach(() => useGameStore.setState(INITIAL_STATE));

describe('raiseLevy — sanctioned by the office of the man raising it', () => {
  test('the man in office is sanctioned', () => {
    sonIsAedile();
    expect(levyCostPaid('son-1')).toBe(calcLevyCost(60, useGameStore.getState().crisisLevel, true));
  });

  test('a kinsman without one is not', () => {
    const player = sonIsAedile();
    expect(levyCostPaid(player.id)).toBe(calcLevyCost(60, useGameStore.getState().crisisLevel, false));
  });
});

describe("raiseTroops — the house's muster", () => {
  test("is sanctioned by a son's office", () => {
    sonIsAedile();
    // below imperiumThresholdBase, so only the office can sanction this
    useGameStore.setState({ imperium: 0 });
    useGameStore.getState().raiseTroops('campania', 'standard', null);
    expect(useGameStore.getState().armies.some(a => a.owner === 'player')).toBe(true);
  });

  test('is refused when no man of the house holds office', () => {
    useGameStore.getState().startGame('standard');
    useGameStore.setState({ imperium: 0 });
    useGameStore.getState().raiseTroops('campania', 'standard', null);
    expect(useGameStore.getState().armies.some(a => a.owner === 'player')).toBe(false);
  });
});
