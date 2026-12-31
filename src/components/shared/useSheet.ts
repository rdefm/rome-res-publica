import { useEffect, useState } from 'react';
import { useGameStore } from '../../state/gameStore';
import type { SheetRef } from '../../models/agenda';

/** The sheet open over a tab. A request to go anywhere shuts it, and a request
 *  for one of this tab's sheets opens that one; another tab's is left alone. */
export default function useSheet<S extends SheetRef>(owns: (sheet: SheetRef) => sheet is S) {
  const [sheet, setSheet] = useState<S | null>(null);
  const navRequest = useGameStore(s => s.uiNavRequest);
  const sheetRequest = useGameStore(s => s.sheetRequest);
  const requestSheet = useGameStore(s => s.requestSheet);

  useEffect(() => {
    if (navRequest) setSheet(null);
  }, [navRequest]);

  useEffect(() => {
    if (!sheetRequest || !owns(sheetRequest)) return;
    setSheet(sheetRequest);
    requestSheet(null);
  }, [sheetRequest]);

  return [sheet, setSheet] as const;
}
