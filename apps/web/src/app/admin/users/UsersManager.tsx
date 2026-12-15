'use client';

import {
  adminCreateUserSchema,
  CREATABLE_ROLES,
  isPendingTeacher,
  type AdminCreateUserResponse,
  type AdminUserRow,
  type Paginated,
  type Role,
} from '@lms/shared';
import { Check, Copy, KeyRound, Mail, Power, PowerOff, User, UserPlus, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Dropdown } from '@/components/Dropdown';
import { useAuth } from '@/components/auth/AuthProvider';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Pagination,
  SearchInput,
  Segmented,
  Skeleton,
  Table,
  tableHeadClass,
  tableRowClass,
  Toolbar,
} from '@/components/ui';
import { authApi } from '@/lib/api';
import { ROLE_LABEL } from '@/lib/auth';
import { apiErrors, validate, type FieldErrors } from '@/lib/forms';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;

/**
 * Create and manage accounts. Super admins manage admins, teachers and students;
 * admins manage teachers and students (enforced by the API too).
 */
export function UsersManager() {
  const { user } = useAuth();
  const manageable = user ? CREATABLE_ROLES[user.role] : [];

  const [filterRole, setFilterRole] = useState<Role | ''>('');
  // The overview's "waiting for approval" link opens /admin/users?status=pending.
  const [waitingOnly, setWaitingOnly] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('status') === 'pending') setWaitingOnly(true);
  }, []);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<AdminUserRow> | null>(null);
  const [listError, setListError] = useState('');
  const [issued, setIssued] = useState<(AdminCreateUserResponse & { reason: 'created' | 'reset' }) | null>(null);

  const load = useCallback(() => {
    setListError('');
    authApi.admin
      .listUsers({
        role: waitingOnly ? 'TEACHER' : filterRole || undefined,
        status: waitingOnly ? 'pending' : undefined,
        search: query || undefined,
        page,
        pageSize: PAGE_SIZE,
      })
      .then(setData)
      .catch((err) => setListError(apiErrors(err).message));
  }, [filterRole, waitingOnly, query, page]);
  useEffect(load, [load]);

  // Debounce the search box.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-8">
      <CreateUserForm
        roles={manageable}
        onCreated={(res) => {
          setIssued({ ...res, reason: 'created' });
          setPage(1);
          load();
        }}
      />

      {issued && <TemporaryPassword issued={issued} onClose={() => setIssued(null)} />}

      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Accounts</h2>
            {data && (
              <p className="mt-0.5 text-sm text-slate-500">
                {data.total.toLocaleString()} account{data.total === 1 ? '' : 's'}
              </p>
            )}
          </div>
        </div>

        <Toolbar className="mb-4">
          <Segmented
            label="Filter by role"
            value={filterRole}
            onChange={(v) => {
              setFilterRole(v);
              setPage(1);
            }}
            options={[{ value: '' as Role | '', label: 'All' }, ...manageable.map((r) => ({ value: r as Role | '', label: ROLE_LABEL[r] }))]}
          />
          <button
            type="button"
            aria-pressed={waitingOnly}
            onClick={() => {
              setWaitingOnly((w) => !w);
              setPage(1);
            }}
            className={cn(
              'rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition',
              waitingOnly ? 'bg-amber-100 text-amber-900 ring-amber-300' : 'bg-white text-slate-700 ring-slate-200 hover:ring-slate-300',
            )}
          >
            Teachers waiting for approval
          </button>
          <SearchInput label="Search accounts" value={search} onChange={setSearch} placeholder="Name or email" />
        </Toolbar>

        <div className="space-y-4">
          <Alert>{listError}</Alert>

          {data && data.items.length === 0 ? (
            <EmptyState icon={Users} title="No accounts found" description="Try a different name, email or role." />
          ) : (
            <Table tableClassName="">
              <thead className={tableHeadClass}>
                <tr>
                  <th>Name</th>
                  <th className="hidden md:table-cell">Role</th>
                  <th className="hidden sm:table-cell">Status</th>
                  <th className="hidden lg:table-cell">Created by</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data?.items.map((row) => (
                  <UserRow
                    key={row.id}
                    row={row}
                    isSelf={row.id === user?.id}
                    onChanged={load}
                    onReset={(res) => setIssued({ ...res, reason: 'reset' })}
                  />
                ))}
                {!data &&
                  !listError &&
                  [0, 1, 2, 3, 4].map((i) => (
                    <tr key={i} className={tableRowClass}>
                      <td colSpan={5}>
                        <div className="flex items-center gap-3">
                          <Skeleton className="h-9 w-9 rounded-full" />
                          <div className="space-y-1.5">
                            <Skeleton className="h-3.5 w-40" />
                            <Skeleton className="h-3 w-52" />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </Table>
          )}

          {data && <Pagination page={page} pages={pages} onChange={setPage} total={data.total} noun="accounts" />}
        </div>
      </section>
    </div>
  );
}

function CreateUserForm({
  roles,
  onCreated,
}: {
  roles: readonly Role[];
  onCreated: (res: AdminCreateUserResponse) => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>(roles[0] ?? 'STUDENT');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const { data, errors } = validate(adminCreateUserSchema, { name, email, role });
    setErrors(errors);
    if (!data) return;
    setLoading(true);
    try {
      const res = await authApi.admin.createUser(data);
      setName('');
      setEmail('');
      onCreated(res);
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setFormError(message);
      setErrors(fields);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
          <UserPlus className="h-4 w-4" aria-hidden />
        </span>
        <div>
          <h2 className="text-lg font-bold tracking-tight text-brand-600">Create an account</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            A temporary password is generated. The person must change it at first sign-in.
          </p>
        </div>
      </div>
      <form
        onSubmit={onSubmit}
        className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_11rem_auto] lg:items-start"
        noValidate
      >
        <Field label="Full name" icon={User} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} required />
        <Field
          label="Email"
          type="email"
          icon={Mail}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          required
        />
        <Dropdown
          label="Role"
          value={role}
          onChange={setRole}
          options={roles.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
          className="sm:w-48"
        />
        <Button type="submit" loading={loading} className="sm:mt-[1.6rem]">
          Create account
        </Button>
      </form>
      {formError && (
        <div className="mt-4">
          <Alert>{formError}</Alert>
        </div>
      )}
    </Card>
  );
}

function TemporaryPassword({
  issued,
  onClose,
}: {
  issued: AdminCreateUserResponse & { reason: 'created' | 'reset' };
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="animate-fade-in rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6" role="status">
      <h3 className="flex items-center gap-2 font-semibold text-emerald-900">
        <Check className="h-4 w-4" aria-hidden />
        {issued.reason === 'created' ? 'Account created' : 'Password reset'} for {issued.user.name} ({ROLE_LABEL[issued.user.role]})
      </h3>
      <p className="mt-1 text-sm text-emerald-800">
        Give them these sign-in details privately. The temporary password is shown only once.
      </p>
      <dl className="mt-4 divide-y divide-emerald-200/70 rounded-xl border border-emerald-200 bg-white text-sm">
        <div className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <dt className="text-slate-500">Email</dt>
          <dd className="font-medium text-slate-900">{issued.user.email}</dd>
        </div>
        <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <dt className="text-slate-500">Temporary password</dt>
          <dd className="flex items-center gap-2">
            <code className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[15px] text-slate-900">{issued.temporaryPassword}</code>
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-emerald-700 transition hover:bg-emerald-50 hover:text-emerald-900"
              onClick={async () => {
                await navigator.clipboard.writeText(issued.temporaryPassword).catch(() => undefined);
                setCopied(true);
              }}
            >
              {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </dd>
        </div>
      </dl>
      <Button type="button" variant="secondary" className="mt-5" onClick={onClose}>
        Done
      </Button>
    </div>
  );
}

function UserRow({
  row,
  isSelf,
  onChanged,
  onReset,
}: {
  row: AdminUserRow;
  isSelf: boolean;
  onChanged: () => void;
  onReset: (res: AdminCreateUserResponse) => void;
}) {
  const [busy, setBusy] = useState<'status' | 'reset' | null>(null);
  const [error, setError] = useState('');

  async function toggle() {
    if (row.isActive && !confirm(`Disable ${row.name}? They will be signed out on every device.`)) return;
    setBusy('status');
    setError('');
    try {
      await authApi.admin.setUserStatus(row.id, !row.isActive);
      onChanged();
    } catch (err) {
      setError(apiErrors(err).message);
    } finally {
      setBusy(null);
    }
  }

  async function reset() {
    if (!confirm(`Reset ${row.name}'s password? They will be signed out and must use the new temporary password.`)) return;
    setBusy('reset');
    setError('');
    try {
      onReset(await authApi.admin.resetUserPassword(row.id));
      onChanged();
    } catch (err) {
      setError(apiErrors(err).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <tr className={cn(tableRowClass, !row.isActive && 'bg-slate-50/70')}>
      <td>
        <div className="flex items-center gap-3">
          <Avatar name={row.name} className={cn(!row.isActive && 'opacity-50 grayscale')} />
          <div className="min-w-0">
            <p className={cn('truncate font-medium', row.isActive ? 'text-slate-900' : 'text-slate-500')}>
              {row.name}
              {isSelf && <span className="ml-1.5 text-xs font-normal text-slate-400">(you)</span>}
            </p>
            <p className="truncate text-xs text-slate-500">{row.email}</p>
            <div className="mt-1 flex flex-wrap gap-1.5 sm:hidden">
              <StatusBadge row={row} />
            </div>
            <p className="mt-0.5 text-xs text-slate-500 md:hidden">{ROLE_LABEL[row.role]}</p>
            {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
          </div>
        </div>
      </td>
      <td className="hidden text-slate-700 md:table-cell">{ROLE_LABEL[row.role]}</td>
      <td className="hidden sm:table-cell">
        <StatusBadge row={row} />
      </td>
      <td className="hidden text-xs text-slate-500 lg:table-cell">{row.createdBy?.name ?? 'Self sign-up'}</td>
      <td className="text-right">
        {!isSelf && (
          <div className="flex justify-end gap-1">
            <Button type="button" variant="ghost" size="sm" icon={KeyRound} loading={busy === 'reset'} onClick={reset} aria-label="Reset password">
              <span className="hidden xl:inline">Reset password</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={row.isActive ? PowerOff : Power}
              className={cn(row.isActive && 'text-red-600 hover:bg-red-50 hover:text-red-700')}
              loading={busy === 'status'}
              onClick={toggle}
              aria-label={row.isActive ? 'Disable account' : isPendingTeacher(row) ? 'Approve teacher' : 'Enable account'}
            >
              <span className="hidden xl:inline">{row.isActive ? 'Disable' : isPendingTeacher(row) ? 'Approve' : 'Enable'}</span>
            </Button>
          </div>
        )}
      </td>
    </tr>
  );
}

function StatusBadge({ row }: { row: AdminUserRow }) {
  if (isPendingTeacher(row))
    return (
      <Badge tone="amber" dot>
        Waiting for approval
      </Badge>
    );
  if (!row.isActive) return <Badge dot>Disabled</Badge>;
  if (row.mustChangePassword)
    return (
      <Badge tone="amber" dot>
        Awaiting first sign-in
      </Badge>
    );
  return (
    <Badge tone="green" dot>
      Active
    </Badge>
  );
}
