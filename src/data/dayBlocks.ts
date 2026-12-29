import type { BlockId, DayOptionId, SeasonPlan } from '../models/day';

/** `{son}` is filled with the name of the son being taught. */
export const DAY_OPTION_TITLES: Record<DayOptionId, string> = {
  'receive-clients': 'Receive your clients',
  'accounts':        'Go over the accounts',
  'teach-son':       'Teach {son}',
  'rest':            'Rest in the garden',
};

export const DAY_BLOCKS: { id: BlockId; label: string; emptyText: string }[] = [
  { id: 'morning',   label: 'MORNING · ATRIUM', emptyText: 'The door stays shut this morning.' },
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
