import { PageHeader } from '@/components/ui';
import { UsersManager } from './UsersManager';

export default function Page() {
  return (
    <>
      <PageHeader title="Users" description="Create accounts and manage access." />
      <UsersManager />
    </>
  );
}
