import type { BlockId, DayOptionId, SeasonPlan } from '../models/day';

/** `{son}` is filled with the name of the son being taught, `{block}` with the
 *  voter block being canvassed, `{person}` with whoever is being read. */
export const DAY_OPTION_TITLES: Record<DayOptionId, string> = {
  'receive-clients': 'Receive your clients',
  'attend-senate':   'Attend the Senate',
  'attend-assembly': 'Attend the assembly',
  'canvass':         'Canvass {block}',
  'accounts':        'Go over the accounts',
  'teach-son':       'Teach {son}',
  'rest':            'Rest in the garden',
  'dinner-tie':      'Dine with {guests}',
  'dinner-favour':   'Ask {guests} a favour',
  'inspect-troops':  'Inspect the troops',
  'plan-strategy':   'Plan your strategy',
  'send-scouts':     'Send out scouts',
  'drill':           'Drill the men',
  'supplies':        'See to the supplies',
  'letter-clients':  'Write to your clients',
  'letter-accounts': 'Instruct your steward',
  'letter-son':      'Write to {son}',
  'letter-favour':   'Write to {guests}',
  'study-ambition':  'Learn what {person} wants',
};

/** The one row a block shows before it names everyone the pater could read. */
export const STUDY_GROUP_TEXT = {
  title: 'Learn what someone wants',
  detail: 'Choose a relative or clan leader.',
};

/** Every day option, for the schemas that validate one. */
export const DAY_OPTION_IDS = Object.keys(DAY_OPTION_TITLES) as [DayOptionId, ...DayOptionId[]];

/** Away from Rome there is no garden to rest in. */
export const AWAY_REST_TITLE = 'Rest';

/** What the blocks are called while the pater is away from Rome. */
export const AWAY_BLOCK_TEXT: Record<BlockId, { label: string; emptyText: string }> = {
  morning:   { label: 'MORNING',          emptyText: 'No troops answer to you this morning.' },
  midday:    { label: 'MIDDAY · LETTERS', emptyText: 'No letter goes to Rome.' },
  afternoon: { label: 'AFTERNOON',        emptyText: 'The afternoon is unspoken for.' },
  evening:   { label: 'EVENING · LETTERS', emptyText: 'No letter goes to Rome.' },
};

/** The midday options that open bills to the house: the Senate for a senator,
 *  the assembly for any other citizen. */
export const ATTENDANCE_OPTIONS: DayOptionId[] = ['attend-senate', 'attend-assembly'];

/** Why the Senate's bills are closed to the house this season. */
export const SENATE_CLOSED = {
  notSenator: 'Only senators vote and speak in the Senate.',
  away: 'The paterfamilias is away from Rome.',
  caseWork: 'Your midday is spent on a case this season.',
  search: 'Your midday is spent searching for household staff.',
  stayingAway: 'You are staying away from the sitting.',
  notChosen: `Choose "${DAY_OPTION_TITLES['attend-senate']}" for your midday to act on bills.`,
};

/** Under the closed reason, on a question before an assembly. */
export const SENATE_CLOSED_QUESTION = 'Backing a side and working on the count need the Senate too.';

/** Why a question before an assembly is closed to a house outside the Senate. */
export const ASSEMBLY_CLOSED = {
  notChosen: `Choose "${DAY_OPTION_TITLES['attend-assembly']}" for your midday to back a side.`,
  patrician: 'Patricians have no vote in the plebeian council.',
};

/** On the midday card once the house has acted. */
export const SENATE_MIDDAY_HELD = 'You have acted on a bill, so this midday is spent.';

/** A block spent following a lead of a law case. */
export const CASE_WORK_TITLE = 'Work on the case';

/** A block spent searching for household staff. */
export const STAFF_SEARCH_TITLE = 'Search for household staff';

export const DAY_BLOCKS: { id: BlockId; label: string; emptyText: string }[] = [
  { id: 'morning',   label: 'MORNING · ATRIUM', emptyText: 'No clients wait at your door.' },
  { id: 'midday',    label: 'MIDDAY · FORUM',   emptyText: 'Nothing calls you to the Forum yet.' },
  { id: 'afternoon', label: 'AFTERNOON',        emptyText: 'The afternoon is unspoken for.' },
  { id: 'evening',   label: 'EVENING',          emptyText: 'A quiet evening.' },
];

export const EMPTY_SEASON_PLAN: SeasonPlan = {
  morning: null,
  midday: null,
  afternoon: null,
  evening: null,
};
