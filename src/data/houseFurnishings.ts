import type { FurnishingDefinition } from '../models/house';
import { MONEY } from './terms';

// ─── Family House — furnishings ──────────────────────────────────────────────
// Things a room of the fixed plan can be fitted with, bought once and kept with
// the house. Adding one is an entry here: gameStore.buyFurnishing and the room
// sheet read this list. ALL prices and effect values are PLACEHOLDERS until
// balanced.

const BENCH_CLIENT_SLOTS = 2; // PLACEHOLDER
const STRONGBOX_LOSS_REDUCTION = 0.25; // PLACEHOLDER
const SHRINE_FIDES = 1; // PLACEHOLDER
const SHRINE_MISFORTUNE_REDUCTION = 0.5; // PLACEHOLDER
const LOOM_FIDES = 2; // PLACEHOLDER
const COUCH_REGARD = 3; // PLACEHOLDER
const PLATE_ODDS = 10; // PLACEHOLDER
const COOK_REGARD = 2; // PLACEHOLDER
const COOK_ODDS = 5; // PLACEHOLDER
const COOK_YEARLY = 40; // PLACEHOLDER
const JAR_MEASURES = 3; // PLACEHOLDER
const JAR_SHORTAGE_RELIEF = 0.75; // PLACEHOLDER
const GARDEN_REST_RELIEF = 6; // PLACEHOLDER
const GARDEN_ILLNESS_REDUCTION = 0.5; // PLACEHOLDER
const CORNER_LESSON_CHANCE = 0.25; // PLACEHOLDER
const TREE_VOTES = 3; // PLACEHOLDER
const TREE_ARGUMENT = 4; // PLACEHOLDER

export const HOUSE_FURNISHINGS: FurnishingDefinition[] = [
  {
    id: 'door-benches',
    roomId: 'door',
    name: 'Benches by the door',
    planLabel: 'benches',
    cost: 100, // PLACEHOLDER
    description: `Stone benches along the street front, where clients can wait for the morning greeting. Bought once, in ${MONEY.many}, and they stay with the house.`,
    effectText: `Room for ${BENCH_CLIENT_SLOTS} more clients`,
    effect: { clientSlots: BENCH_CLIENT_SLOTS },
  },
  {
    id: 'strongbox-and-tablets',
    roomId: 'tablinum',
    name: 'Strongbox and account tablets',
    planLabel: 'strongbox',
    cost: 150, // PLACEHOLDER
    description: 'An iron-bound chest for the coin, and wax tablets that record what goes out and to whom.',
    effectText: `Extortion takes ${STRONGBOX_LOSS_REDUCTION * 100}% less from the house`,
    effect: { lossReduction: STRONGBOX_LOSS_REDUCTION },
  },
  {
    id: 'household-shrine',
    roomId: 'atrium',
    name: 'A finer household shrine',
    planLabel: 'shrine',
    cost: 120, // PLACEHOLDER
    description: 'A painted shrine for the Lar of the house, with proper vessels for the daily offering.',
    effectText: `+${SHRINE_FIDES} Fides/season. An ill omen or a death costs ${SHRINE_MISFORTUNE_REDUCTION * 100}% less Fides, and an ill omen brings ${SHRINE_MISFORTUNE_REDUCTION * 100}% less strain`,
    effect: { fidesPerSeason: SHRINE_FIDES, misfortuneReduction: SHRINE_MISFORTUNE_REDUCTION },
    glossaryTermId: 'household-shrine',
  },
  {
    id: 'loom',
    roomId: 'atrium',
    name: 'A great loom',
    planLabel: 'loom',
    cost: 60, // PLACEHOLDER
    description: 'An upright loom set where visitors can see it. Cloth woven at home speaks well of an old-fashioned household.',
    effectText: `+${LOOM_FIDES} Fides/season while a wife or grown daughter is at home to work it`,
    effect: { weavingFides: LOOM_FIDES },
    glossaryTermId: 'loom',
  },
  // Bronze couches, rich coverlets and the cook as a prized craftsman all came
  // to Rome with the army from Asia in 187 BC (Livy 39.6), so none is offered:
  // the couches are wood and wool, and the cook an ordinary slave.
  {
    id: 'dining-couches',
    roomId: 'triclinium',
    name: 'Better couches',
    planLabel: 'fine couches',
    cost: 130, // PLACEHOLDER
    description: 'Well-joined wooden couches with thick cushions and new woollen covers, so that guests stay late and easy.',
    effectText: `A dinner to build a tie earns +${COUCH_REGARD} more regard with each guest`,
    effect: { dinnerRegard: COUCH_REGARD, display: 1 },
    glossaryTermId: 'display-censure',
  },
  {
    id: 'silver-plate',
    roomId: 'triclinium',
    name: 'Silver on the table',
    planLabel: 'silver',
    cost: 200, // PLACEHOLDER
    description: 'Silver cups and dishes in place of earthenware. A guest sees at once what kind of house is asking.',
    effectText: `A favour asked over dinner is +${PLATE_ODDS} more likely`,
    effect: { dinnerOdds: PLATE_ODDS, display: 2 },
    removal: 'store',
    glossaryTermId: 'display-censure',
  },
  {
    id: 'kitchen-cook',
    roomId: 'kitchen',
    name: 'A cook for the house',
    planLabel: 'cook',
    cost: 120, // PLACEHOLDER
    yearlyCost: COOK_YEARLY,
    removal: 'dismiss',
    description: 'A slave who knows the hearth and can feed guests properly. His keep and supplies are paid at each new year.',
    effectText: `+${COOK_REGARD} regard with each guest, and a favour is +${COOK_ODDS} more likely. Costs ${COOK_YEARLY} ${MONEY.many} every year, and he is sold if you cannot pay`,
    effect: { dinnerRegard: COOK_REGARD, dinnerOdds: COOK_ODDS, display: 1 },
    glossaryTermId: 'household-cook',
  },
  {
    id: 'grain-jars',
    roomId: 'stores',
    name: 'Larger grain jars',
    planLabel: 'great jars',
    cost: 110, // PLACEHOLDER
    description: 'Great earthenware jars sunk into the floor, to lay by grain against a dear season. They are filled when bought, and again from each harvest.',
    effectText: `Holds ${JAR_MEASURES} measures of grain. Dear grain costs ${JAR_SHORTAGE_RELIEF * 100}% less while any is left, and a measure can be given to a client`,
    effect: { grainStore: JAR_MEASURES, shortageRelief: JAR_SHORTAGE_RELIEF },
    glossaryTermId: 'grain-jars',
  },
  {
    id: 'garden-bench',
    roomId: 'hortus',
    name: 'A bench and herb beds',
    planLabel: 'bench · herbs',
    cost: 90, // PLACEHOLDER
    description: 'A shaded seat among beds of rue, sage and mint, where a tired man can sit out of reach of callers. The herbs serve the household as remedies.',
    effectText: `A rest block removes ${GARDEN_REST_RELIEF} more strain, and strain is ${GARDEN_ILLNESS_REDUCTION * 100}% less likely to bring illness`,
    effect: { restRelief: GARDEN_REST_RELIEF, illnessReduction: GARDEN_ILLNESS_REDUCTION },
  },
  // A Greek tutor was not usual this early, so these are lessons at home.
  {
    id: 'lesson-corner',
    roomId: 'cubiculum-sons',
    name: 'A corner for lessons',
    planLabel: 'lessons',
    cost: 80, // PLACEHOLDER
    description: 'A corner of the sons\u2019 bedchamber with a stool, a lamp and wax tablets, where lessons at home can go on undisturbed.',
    effectText: `+${CORNER_LESSON_CHANCE * 100}% chance that a lesson with a son takes`,
    effect: { lessonBonus: CORNER_LESSON_CHANCE },
    glossaryTermId: 'lessons-at-home',
  },
  {
    id: 'family-tree',
    roomId: 'ala-left',
    name: 'A painted family tree',
    planLabel: 'family tree',
    cost: 180, // PLACEHOLDER
    needsMask: true,
    description: 'Painted lines running from mask to mask, so that a visitor can read who descends from whom and what each of them was.',
    effectText: `+${TREE_VOTES} votes at elections, and your ancestors count for more in court`,
    effect: { ancestryVotes: TREE_VOTES, ancestorArgument: TREE_ARGUMENT },
    glossaryTermId: 'stemmata',
  },
  // What a case file holds is read by the content itself (the furnishing
  // condition in data/packages), so there is no number here.
  {
    id: 'case-records',
    roomId: 'tablinum',
    name: 'Records of cases and offices',
    planLabel: 'records',
    cost: 130, // PLACEHOLDER
    description: 'The notes your house has kept of suits argued and offices held, sorted and copied out where they can be found again.',
    effectText: 'Better odds when you argue the law in a case',
    effect: {},
    glossaryTermId: 'commentarii',
  },
];

export function getFurnishingDefinition(id: string): FurnishingDefinition | undefined {
  return HOUSE_FURNISHINGS.find(f => f.id === id);
}
