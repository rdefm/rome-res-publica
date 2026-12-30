import type { BlockId, DayOptionId, SeasonPlan } from '../models/day';

/** `{son}` is filled with the name of the son being taught, `{block}` with the
 *  voter block being canvassed. */
export const DAY_OPTION_TITLES: Record<DayOptionId, string> = {
  'receive-clients': 'Receive your clients',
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

/** A block spent following a lead of a law case. */
export const CASE_WORK_TITLE = 'Work on the case';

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
