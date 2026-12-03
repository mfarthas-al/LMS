'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Saved courses, kept in this browser for now (per user id). Moves to the API once the
 * backend stores saved courses, so it follows the student across devices.
 */
const EVENT = 'lms:saved-changed';
const key = (userId: string) => `lms.saved.${userId}`;

function read(userId: string): string[] {
  try {
    const raw = localStorage.getItem(key(userId));
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function useSaved(userId: string | undefined) {
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    if (!userId) return;
    const sync = () => setIds(read(userId));
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [userId]);

  const toggle = useCallback(
    (courseId: string) => {
      if (!userId) return;
      const current = read(userId);
      const next = current.includes(courseId) ? current.filter((x) => x !== courseId) : [courseId, ...current];
      try {
        localStorage.setItem(key(userId), JSON.stringify(next));
      } catch {
        /* storage unavailable: keep in memory only */
      }
      setIds(next);
      window.dispatchEvent(new Event(EVENT));
    },
    [userId],
  );

  return { ids, isSaved: (id: string) => ids.includes(id), toggle };
}
