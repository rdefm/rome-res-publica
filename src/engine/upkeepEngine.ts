// ─── Army upkeep ─────────────────────────────────────────────────────────────
// Settled at season's end, and looked ahead to by the wage forecast. Pure.
//
// Upkeep settlement (finalizes C2's declaration / C3's settleUpkeep,
// wired here per that function's own "C7's job" comment). Only
// 'player' and 'rome_state' armies draw on tracked denarii/war-chest —
// no NPC economy exists for 'rome_rival'/'carthage' armies yet (same
// scope musterEngine.settleUpkeep's header comment already notes), so
// their unpaidSeasons is left untouched rather than guessing a source.
// 'player' mirrors raiseTroops' existing war-chest-first-then-personal
// pattern when the player holds the command; 'rome_state' ALWAYS draws
// the war chest only, never personal denarii (Command.warChest's own
// "never mixed into personal denarii" invariant).

import type { GameState } from '../state/gameStore';
import type { Army } from '../models/army';
import { upkeepFor } from './armyEngine';
import { houseChest, spendWarChest } from './commandEngine';
import { settleUpkeep } from './musterEngine';

/** Whether the war's armies are still kept, and so paid, at season's end. */
export const upkeepFalls = (s: Pick<GameState, 'endlessMode' | 'armies' | 'theatre'>) =>
  !s.endlessMode && !!s.armies && !!s.theatre?.controllers;

export function settleArmyUpkeep(
  s: Pick<GameState, 'armies' | 'commands' | 'denarii' | 'theatre' | 'cities'>,
): { armies: Army[]; commands: GameState['commands']; denarii: number; notices: string[] } {
  const notices: string[] = [];
  let commands = s.commands;
  let denariiAfterUpkeep = s.denarii;
  const settledArmies: Army[] = [];
  for (const army of s.armies) {
    if (army.owner !== 'player' && army.owner !== 'rome_state') {
      settledArmies.push(army);
      continue;
    }
    const cost = upkeepFor(army, s.theatre, s.cities);
    let paid: boolean;
    if (army.owner === 'rome_state') {
      // State money only: his own command's chest, or for a legion left
      // without a commander, one the house holds.
      const chest = commands.find(c => c.holderId === army.commanderId) ?? houseChest(commands, cost);
      paid = !!chest && chest.warChest >= cost;
      if (paid) commands = spendWarChest(commands, chest!.id, cost).commands;
    } else {
      const spend = spendWarChest(commands, houseChest(commands)?.id, cost);
      paid = denariiAfterUpkeep >= cost - spend.spent;
      if (paid) {
        commands = spend.commands;
        denariiAfterUpkeep -= cost - spend.spent;
      }
    }
    const settlement = settleUpkeep(army, paid);
    if (settlement.disbanded) {
      notices.push(`${army.name} disbands, unpaid and mutinous.`);
    } else if (settlement.army) {
      settledArmies.push(settlement.army);
    }
  }
  return { armies: settledArmies, commands, denarii: denariiAfterUpkeep, notices };
}
