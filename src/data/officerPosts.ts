import type { OfficerPostKind } from '../models/command';

/** The posts a consul fills, and how many of each his army has. */
export const OFFICER_POSTS: Record<OfficerPostKind, { name: string; seats: number }> = {
  'military-tribune': { name: 'military tribune', seats: 2 },
  prefect: { name: 'prefect', seats: 1 },
  legate: { name: 'legate', seats: 1 },
};

export const OFFICER_POST_KINDS = Object.keys(OFFICER_POSTS) as OfficerPostKind[];
