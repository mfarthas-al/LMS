'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { authApi } from '@/lib/api';
import type { TeacherOption } from '../components/CourseDetailsForm';

/**
 * Admins: active teacher (and admin) accounts a course can belong to. Pass `enabled = false` for
 * teachers, who always own what they create. Returns null while loading.
 */
export function useTeacherOptions(enabled: boolean): TeacherOption[] | null | undefined {
  const { user } = useAuth();
  const [options, setOptions] = useState<TeacherOption[] | null | undefined>(enabled ? null : undefined);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setOptions(null);
    const load = (role: 'TEACHER' | 'ADMIN') =>
      authApi.admin.listUsers({ role, pageSize: 100 }).then(
        (r) => r.items,
        () => [], // e.g. an admin who may not list other admins
      );
    Promise.all([load('TEACHER'), load('ADMIN')]).then(([teachers, admins]) => {
      if (!alive) return;
      const list = [...teachers, ...admins]
        .filter((u) => u.isActive)
        .map((u) => ({ id: u.id, name: u.name, role: u.role as string }));
      // An admin who also teaches can own courses themselves.
      if (user?.role === 'ADMIN' && !list.some((u) => u.id === user.id)) {
        list.push({ id: user.id, name: user.name, role: 'ADMIN' });
      }
      setOptions(list.sort((a, b) => a.name.localeCompare(b.name)));
    });
    return () => {
      alive = false;
    };
  }, [enabled, user]);

  return options;
}
