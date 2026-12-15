'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';

/** Signed-in students get the full page (their purchases, progress, buying) instead of the visitor view. */
export function StudentRedirect({ to }: { to: string }) {
  const { user } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (user?.role === 'STUDENT') router.replace(to);
  }, [user, router, to]);
  return null;
}
