// Every effect string in the game that reaches resourceEngine.applyEffectString,
// labelled with where it came from. Used by the content lint tests. City event
// effects have their own grammar (cityEngine.CITY_EVENT_TOKEN) and are not here.
//
// A new content source of effect strings must be added here to be linted.

import { ALL_EVENT_POOLS } from '../src/data/eventPools';
import {
  BILL_TEMPLATES,
  AUTO_BILL_TEMPLATES,
  HISTORICAL_BILL_TEMPLATES,
  STARTING_BILLS,
  buildRepealBill,
} from '../src/data/billTemplates';
import { OFFICES, TRIBUNE_OFFICE } from '../src/data/offices';
import { TREATY_TERMS } from '../src/data/treatyTerms';
import { ALL_CITIES } from '../src/data/cityDefinitions';
import {
  buildIncorporationBill,
  buildDeclareWarBill,
  buildAmbassadorPostingBill,
} from '../src/engine/cityEngine';
import { buildMamertineQuestion } from '../src/engine/effectRegistry';
import { buildTriumphBill } from '../src/engine/turnSequencer';
import {
  buildTreatyBill,
  buildWarTriumphBill,
  buildWarFundingBill,
  buildSueForPeaceBill,
} from '../src/engine/warEngine';
import type { GameState } from '../src/state/gameStore';
import type { Bill } from '../src/models/bill';
import type { CityState } from '../src/models/city';
import type { WarState } from '../src/models/war';

export interface EffectSource {
  /** "file › owner › choice.field" — what the lint prints on failure. */
  where: string;
  effect: string;
}

type BillLike = Partial<Pick<Bill, 'passEffect' | 'failEffect' | 'ongoingEffect'>>;

function fromBill(file: string, owner: string, bill: BillLike): EffectSource[] {
  return (['passEffect', 'failEffect', 'ongoingEffect'] as const)
    .filter(field => bill[field] !== undefined)
    .map(field => ({ where: `${file} › ${owner} › ${field}`, effect: bill[field]! }));
}

function engineBuiltBills(): EffectSource[] {
  const character = { id: 'pc-1', name: 'Lucius', skills: { martial: 5 } } as GameState['family'][0];
  const state = {
    year: -260, turnNumber: 10, clans: [], popularesRel: 0, optimatesRel: 0,
  } as unknown as GameState;
  const war = { id: 'war-carthage-1', enemyId: 'carthage' } as WarState;

  const out: EffectSource[] = [
    ...fromBill('src/engine/effectRegistry.ts', 'buildMamertineQuestion', buildMamertineQuestion({ turnNumber: 10, senateMove: null }, 'yes')),
    ...fromBill('src/engine/turnSequencer.ts', 'buildTriumphBill', buildTriumphBill(character, state)),
    ...fromBill('src/engine/warEngine.ts', 'buildWarTriumphBill', buildWarTriumphBill(character, state, war)),
    ...fromBill('src/engine/warEngine.ts', 'buildTreatyBill', buildTreatyBill(war, [], state, 'rome')),
    ...fromBill('src/engine/warEngine.ts', 'buildWarFundingBill', buildWarFundingBill(war, state)),
    ...fromBill('src/engine/warEngine.ts', 'buildSueForPeaceBill', buildSueForPeaceBill(war, state)),
  ];
  for (const def of ALL_CITIES) {
    const city = { id: def.id } as CityState;
    out.push(
      ...fromBill('src/engine/cityEngine.ts', `buildIncorporationBill(${def.id})`, buildIncorporationBill(city, def)),
      ...fromBill('src/engine/cityEngine.ts', `buildDeclareWarBill(${def.id})`, buildDeclareWarBill(city, def)),
      ...fromBill('src/engine/cityEngine.ts', `buildAmbassadorPostingBill(${def.id})`,
        buildAmbassadorPostingBill(city, def, 'pc-1', 'Lucius')),
    );
  }
  return out;
}

export function collectEffectSources(): EffectSource[] {
  const out: EffectSource[] = [];

  for (const pool of ALL_EVENT_POOLS) {
    for (const def of pool.defs) {
      for (const choice of def.choices) {
        for (const field of ['successEffect', 'failureEffect'] as const) {
          out.push({ where: `${pool.file} › ${def.id} › ${choice.id}.${field}`, effect: choice[field] });
        }
      }
    }
  }

  const billFile = 'src/data/billTemplates.ts';
  for (const bill of [...BILL_TEMPLATES, ...AUTO_BILL_TEMPLATES, ...HISTORICAL_BILL_TEMPLATES, ...STARTING_BILLS]) {
    out.push(...fromBill(billFile, bill.id, bill));
    out.push(...fromBill(billFile, `buildRepealBill(${bill.id})`, buildRepealBill({
      billId: bill.id, name: bill.name, passedOnTurn: 1, repealable: true, renewable: false,
    })));
  }

  for (const office of [...OFFICES, TRIBUNE_OFFICE]) {
    for (const action of office.inOfficeActions ?? []) {
      for (const field of ['successEffect', 'failureEffect'] as const) {
        const effect = action[field];
        if (effect !== undefined) {
          out.push({ where: `src/data/offices.ts › ${office.id} › ${action.id}.${field}`, effect });
        }
      }
    }
  }

  for (const term of TREATY_TERMS) {
    for (const field of ['effectsAsWinner', 'effectsAsLoser'] as const) {
      out.push({ where: `src/data/treatyTerms.ts › ${term.id} › ${field}`, effect: term[field] });
    }
  }

  out.push(...engineBuiltBills());
  return out;
}
