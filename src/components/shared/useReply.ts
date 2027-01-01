// The reply to something asked of a relative. It belongs to one person, request
// and season, which the component showing it can outlive.

import { useState } from 'react';
import { useGameStore } from '../../state/gameStore';

export function useReply() {
  const turn = useGameStore(s => s.turnNumber);
  const [reply, setReply] = useState<{ key: string; text: string | null } | null>(null);
  return {
    replyTo: (key: string) => (reply?.key === `${turn}:${key}` ? reply.text : null),
    setReply: (key: string, text: string | null) => setReply({ key: `${turn}:${key}`, text }),
  };
}
