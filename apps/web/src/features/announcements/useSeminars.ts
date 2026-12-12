'use client';

import type { Announcement } from '@lms/shared';
import { useEffect, useState } from 'react';
import { communityApi } from '@/lib/api';

/**
 * Seminars from two months ago onward (the viewer's audience only, filtered by the API), soonest
 * first. Used by the calendars. Null while loading.
 */
export function useSeminars(): Announcement[] | null {
  const [items, setItems] = useState<Announcement[] | null>(null);
  useEffect(() => {
    const from = new Date();
    from.setMonth(from.getMonth() - 2, 1);
    from.setHours(0, 0, 0, 0);
    communityApi
      .announcements({ kind: 'SEMINAR', from: from.toISOString(), pageSize: 50 })
      .then((r) => setItems(r.items), () => setItems([]));
  }, []);
  return items;
}
