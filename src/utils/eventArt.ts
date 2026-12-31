import { EVENT_IMAGES } from '../data/eventImages';

/** The picture packages name until they have their own. */
export const PLACEHOLDER_IMAGE = 'portrait-paterfamilias';

/** An event's own art, or nothing: its card then shows a plain themed panel. */
export function eventArt(key: string): number | undefined {
  return key === PLACEHOLDER_IMAGE ? undefined : EVENT_IMAGES[key];
}
