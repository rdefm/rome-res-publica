// The checks the tests run, plus the one they make across files: ids are not
// shared. Used by the server before it writes, and by the page as you type.

import { EVENT_DEF_IDS, gameEffectRefs } from '../../src/engine/lintRefs';
import { lintPackage } from '../../src/engine/packageLint';

/** `others` are the ids of every other package in the game; `publishedId` the
 *  one this package has there already. */
export function checkPackage(pkg: any, others: string[], images: string[], publishedId?: string): string[] {
  const problems = lintPackage(pkg, { effects: gameEffectRefs([...others, pkg?.id]), images: new Set(images) });
  if (others.includes(pkg?.id) || EVENT_DEF_IDS.includes(pkg?.id)) {
    problems.push(`${pkg.id}: another event already has the id '${pkg.id}'`);
  }
  // Other events and saved games know it by this id.
  if (publishedId !== undefined && pkg?.id !== publishedId) {
    problems.push(`${pkg?.id}: the id of an event in the game cannot change from '${publishedId}'`);
  }
  return problems;
}
