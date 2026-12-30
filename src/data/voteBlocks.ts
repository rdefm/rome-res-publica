import type { Assembly, AssemblyId, VoteBlock } from '../models/vote';

// PLACEHOLDER weights and leans. The totals (193 centuries, 33 tribes) and the
// 18 + 80 who vote first are researched (plans/v2/roman-assemblies-research.md);
// the split of the lower classes and of city and country tribes is not checked,
// and every baseLean is a stand-in until balance work.

const TRIBES: VoteBlock[] = [
  { id: 'city',    name: 'City tribes',    units: 4,  baseLean: 0.5 },
  { id: 'country', name: 'Country tribes', units: 29, baseLean: 0.5 },
];

export const VOTE_ASSEMBLIES: Record<AssemblyId, Assembly> = {
  centuries: {
    id: 'centuries',
    name: 'Centuries',
    patriciansVote: true,
    blocks: [
      { id: 'cavalry', name: 'Cavalry',       units: 18, baseLean: 0.5 },
      { id: 'first',   name: 'First class',   units: 80, baseLean: 0.5 },
      { id: 'second',  name: 'Second class',  units: 20, baseLean: 0.5 },
      { id: 'third',   name: 'Third class',   units: 20, baseLean: 0.5 },
      { id: 'fourth',  name: 'Fourth class',  units: 20, baseLean: 0.5 },
      { id: 'fifth',   name: 'Fifth class',   units: 30, baseLean: 0.5 },
      // Craftsmen, horn-blowers and the men with no property.
      { id: 'unarmed', name: 'Unarmed centuries', units: 5, baseLean: 0.5 },
    ],
  },
  tribes: { id: 'tribes', name: 'Tribes', patriciansVote: true, blocks: TRIBES },
  plebs:  { id: 'plebs',  name: 'Plebs',  patriciansVote: false, blocks: TRIBES },
};
