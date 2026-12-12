import type { ReactNode } from 'react';
import { RequireAuth } from '@/components/auth/RequireAuth';

// Finance is for the super admin only (other admins keep slip review). The API enforces the same.
export default function FinanceLayout({ children }: { children: ReactNode }) {
  return <RequireAuth roles={['SUPER_ADMIN']}>{children}</RequireAuth>;
}
