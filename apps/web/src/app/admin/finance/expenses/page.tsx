'use client';

import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABEL, type ExpenseCategory, type ExpenseList, type ExpenseRow } from '@lms/shared';
import { Download, FileText, Paperclip, Pencil, Plus, Receipt, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Dropdown } from '@/components/Dropdown';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Field,
  PageHeader,
  Pagination,
  Skeleton,
  Table,
  tableHeadClass,
  tableRowClass,
  TextArea,
  Toolbar,
} from '@/components/ui';
import { AmountField, csvRupees, dayLabel, Dialog, downloadCsv, RangePicker, rangeDays, rs, today, type Range } from '@/features/finance/shared';
import { financeApi } from '@/lib/api';
import { apiErrors, type FieldErrors } from '@/lib/forms';

const PAGE_SIZE = 25;

/** Super admin: running costs (hosting, video, staff…), with optional receipts. */
export default function Page() {
  const [range, setRange] = useState<Range>({ preset: 'this_month' });
  const [category, setCategory] = useState<ExpenseCategory | ''>('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ExpenseList | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<ExpenseRow | 'new' | null>(null);
  const [deleting, setDeleting] = useState<ExpenseRow | null>(null);
  const days = rangeDays(range);
  const filters = { ...days, category: category || undefined };

  const load = useCallback(() => {
    setError('');
    financeApi.expenses({ ...filters, page, pageSize: PAGE_SIZE }).then(setData, (err) => setError(apiErrors(err).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days.from, days.to, category, page]);
  useEffect(load, [load]);

  async function exportCsv() {
    try {
      const all = await financeApi.expenses({ ...filters, page: 1, pageSize: 200 });
      const rows = [...all.items];
      for (let p = 2; (p - 1) * 200 < all.total; p++) rows.push(...(await financeApi.expenses({ ...filters, page: p, pageSize: 200 })).items);
      downloadCsv(
        `expenses-${today()}.csv`,
        ['Date', 'Category', 'Description', 'Amount (Rs)', 'Receipt', 'Added by'],
        rows.map((e) => [e.spentOn, EXPENSE_CATEGORY_LABEL[e.category], e.description, csvRupees(e.amountCents), e.receiptMimeType ? 'Yes' : 'No', e.createdBy.name]),
      );
    } catch (err) {
      setError(apiErrors(err).message);
    }
  }

  async function openReceipt(e: ExpenseRow) {
    // Open the tab now (popup blockers allow it during the click), then load the private file into it.
    const tab = window.open('', '_blank');
    try {
      const blob = await financeApi.receipt(e.id);
      const url = URL.createObjectURL(blob);
      if (tab) tab.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      tab?.close();
      setError(apiErrors(err).message);
    }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader
        title="Expenses"
        description="Running costs. They’re taken from commission to give net profit."
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!data?.total}>
              Export CSV
            </Button>
            <Button icon={Plus} onClick={() => setEditing('new')}>
              Add expense
            </Button>
          </>
        }
      />
      <Toolbar>
        <RangePicker
          value={range}
          onChange={(r) => {
            setRange(r);
            setPage(1);
          }}
        />
        <Dropdown
          label="Category"
          hideLabel
          className="sm:w-52"
          value={category}
          onChange={(v) => {
            setCategory(v);
            setPage(1);
          }}
          options={[{ value: '' as const, label: 'All categories' }, ...EXPENSE_CATEGORIES.map((c) => ({ value: c, label: EXPENSE_CATEGORY_LABEL[c] }))]}
        />
      </Toolbar>
      <Alert>{error}</Alert>
      <Alert kind="success">{notice}</Alert>

      {data && data.total > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2 rounded-3xl bg-white p-4 ring-1 ring-black/[0.05]">
          <p className="mr-3 text-sm text-slate-500">
            Total <span className="ml-1 text-xl font-bold tabular-nums text-brand-600">{rs(data.totalCents)}</span>
          </p>
          {data.byCategory.map((c) => (
            <Badge key={c.category} tone="slate">
              {EXPENSE_CATEGORY_LABEL[c.category]} {rs(c.amountCents)}
            </Badge>
          ))}
        </div>
      )}

      {!data && !error && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 rounded-2xl" />
          ))}
        </div>
      )}

      {data?.items.length === 0 && <EmptyState icon={Receipt} title="No expenses in this period" description="Add costs like hosting, video or staff." />}

      {data && data.items.length > 0 && (
        <>
          <Table tableClassName="min-w-[48rem]">
            <thead className={tableHeadClass}>
              <tr>
                <th>Date</th>
                <th>Category</th>
                <th>Description</th>
                <th className="text-right">Amount</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((e) => (
                <tr key={e.id} className={tableRowClass}>
                  <td className="whitespace-nowrap text-slate-600">{dayLabel(e.spentOn)}</td>
                  <td>
                    <Badge tone="slate">{EXPENSE_CATEGORY_LABEL[e.category]}</Badge>
                  </td>
                  <td className="max-w-sm text-slate-900">
                    {e.description}
                    <p className="text-xs text-slate-400">by {e.createdBy.name}</p>
                  </td>
                  <td className="text-right font-semibold tabular-nums text-slate-900">{rs(e.amountCents)}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      {e.receiptMimeType && (
                        <Button size="sm" variant="ghost" icon={FileText} onClick={() => openReceipt(e)}>
                          Receipt
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(e)} aria-label={`Edit ${e.description}`} />
                      <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDeleting(e)} aria-label={`Delete ${e.description}`} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="mt-4">
            <Pagination page={page} pages={pages} total={data.total} noun="expenses" onChange={setPage} />
          </div>
        </>
      )}

      {editing && (
        <ExpenseDialog
          expense={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(e) => {
            setEditing(null);
            setNotice(`Saved: ${e.description} (${rs(e.amountCents)}).`);
            load();
          }}
        />
      )}

      {deleting && (
        <Dialog title="Delete this expense?" description={`${deleting.description}, ${rs(deleting.amountCents)} on ${dayLabel(deleting.spentOn)}.`} onClose={() => setDeleting(null)}>
          <p className="text-sm text-slate-600">It disappears from lists and reports. The record and its receipt are kept for the books.</p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleting(null)} data-autofocus>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                try {
                  await financeApi.deleteExpense(deleting.id);
                  setNotice('Expense deleted.');
                  load();
                } catch (err) {
                  setError(apiErrors(err).message);
                }
                setDeleting(null);
              }}
            >
              Delete
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function ExpenseDialog({ expense, onClose, onSaved }: { expense: ExpenseRow | null; onClose: () => void; onSaved: (e: ExpenseRow) => void }) {
  const [category, setCategory] = useState<ExpenseCategory | ''>(expense?.category ?? '');
  const [amount, setAmount] = useState(expense ? String(expense.amountCents / 100) : '');
  const [spentOn, setSpentOn] = useState(expense?.spentOn ?? today());
  const [description, setDescription] = useState(expense?.description ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const form = new FormData();
    form.set('category', category);
    form.set('amount', amount);
    form.set('spentOn', spentOn);
    form.set('description', description);
    if (file) form.set('receipt', file);
    setSaving(true);
    setErrors({});
    setMessage('');
    try {
      onSaved(expense ? await financeApi.updateExpense(expense.id, form) : await financeApi.addExpense(form));
    } catch (err) {
      const { message: m, fields } = apiErrors(err);
      setErrors(fields);
      setMessage(Object.keys(fields).length ? '' : m);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog title={expense ? 'Edit expense' : 'Add expense'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Alert>{message}</Alert>
        <div className="grid gap-4 sm:grid-cols-2">
          <Dropdown
            label="Category"
            value={category}
            onChange={setCategory}
            placeholder="Choose a category"
            options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: EXPENSE_CATEGORY_LABEL[c] }))}
            error={errors.category}
          />
          <Field label="Date" type="date" max={today()} value={spentOn} onChange={(e) => setSpentOn(e.target.value)} error={errors.spentOn} />
        </div>
        <AmountField label="Amount (Rs.)" value={amount} onChange={setAmount} error={errors.amount} />
        <TextArea label="Description" rows={2} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} />
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-slate-700">Receipt (optional)</p>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-600 hover:border-brand-600/40">
            <Paperclip className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">{file ? file.name : expense?.receiptMimeType ? 'Replace the saved receipt (JPG, PNG or PDF)' : 'Attach a JPG, PNG or PDF'}</span>
            <input type="file" accept="image/jpeg,image/png,application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          {errors.receipt && <p className="text-sm text-red-700">{errors.receipt}</p>}
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save expense
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
