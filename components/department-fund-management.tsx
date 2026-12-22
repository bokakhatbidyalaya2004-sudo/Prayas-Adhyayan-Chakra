"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Banknote,
  Building2,
  Check,
  CircleDollarSign,
  ClipboardList,
  Landmark,
  LockKeyhole,
  Pencil,
  Plus,
  ShieldCheck,
  WalletCards,
  X,
} from "lucide-react";
import { departmentFundRequest } from "@/lib/department-fund-client";

type Department = {
  id: string;
  name: string;
  code: string;
  description: string;
  administrator_name: string;
  login_username: string;
  opening_balance: number | string;
  available_balance: number | string;
  fund_source: string | null;
  active: boolean;
  created_at: string;
};

type FundRequest = {
  id: string;
  department_id: string;
  department_name?: string;
  amount: number | string;
  purpose: string;
  status?: string;
  review_note?: string | null;
  created_at: string;
};

type Transfer = {
  id: string;
  from_department_id: string;
  to_department_id: string;
  from_department_name?: string;
  to_department_name?: string;
  amount: number | string;
  purpose: string;
  status?: string;
  review_note?: string | null;
  created_at: string;
};

type ExpenseRequest = {
  id: string;
  department_id: string;
  department_name?: string;
  description: string;
  category: string;
  amount: number | string;
  payment_method: string;
  expense_date: string;
  status?: string;
  review_note?: string | null;
  created_at: string;
};

type LedgerEntry = {
  id: string;
  entry_type: string;
  amount: number | string;
  description: string;
  category: string | null;
  payment_method: string | null;
  expense_date: string | null;
  fund_source: string | null;
  created_at: string;
};

type Overview = {
  departments: Department[];
  pendingRequests: FundRequest[];
  pendingTransfers: Transfer[];
  pendingExpenses: ExpenseRequest[];
};

type DepartmentDetail = {
  department: Omit<Department, "available_balance">;
  ledger: LedgerEntry[];
  requests: FundRequest[];
  transfers: Transfer[];
  expenseRequests: ExpenseRequest[];
};

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function money(value: number | string): string {
  const amount = Number(value);
  return Number.isFinite(amount) ? currency.format(amount) : "—";
}

function dateLabel(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN");
}

function entryLabel(type: string): string {
  return ({
    opening_balance: "Opening balance",
    allocation: "Fund allocation",
    expense: "Expense",
    transfer_in: "Transfer received",
    transfer_out: "Transfer sent",
  } as Record<string, string>)[type] ?? type;
}

function SummaryCard({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Banknote }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-ink/55">{label}</p>
        <span className="rounded-xl bg-red-50 p-2 text-red-700"><Icon size={17} aria-hidden="true" /></span>
      </div>
      <p className="mt-3 text-lg font-bold text-ink">{value}</p>
    </div>
  );
}

export function DepartmentFundManagement() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [detail, setDetail] = useState<DepartmentDetail | null>(null);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [fundSources, setFundSources] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const nextOverview = await departmentFundRequest<Overview>("/api/management/departments", "GET");
      setOverview(nextOverview);
      if (selectedDepartmentId) {
        const nextDetail = await departmentFundRequest<DepartmentDetail>(
          `/api/management/departments?departmentId=${encodeURIComponent(selectedDepartmentId)}`,
          "GET",
        );
        setDetail(nextDetail);
      } else {
        setDetail(null);
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Department data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [selectedDepartmentId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const detailTotals = useMemo(() => {
    const totals = { allocations: 0, expenses: 0, transferIn: 0, transferOut: 0 };
    for (const entry of detail?.ledger ?? []) {
      const amount = Number(entry.amount);
      if (entry.entry_type === "allocation") totals.allocations += amount;
      if (entry.entry_type === "expense") totals.expenses += amount;
      if (entry.entry_type === "transfer_in") totals.transferIn += amount;
      if (entry.entry_type === "transfer_out") totals.transferOut += amount;
    }
    return totals;
  }, [detail]);
  async function performRequest(
    method: "POST" | "PATCH",
    body: Record<string, unknown>,
    fallbackMessage: string,
  ): Promise<boolean> {
    setBusy(true);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      const result = await departmentFundRequest<{ message?: string }>("/api/management/departments", method, body);
      setSuccessMessage(result.message ?? fallbackMessage);
      await refresh();
      return true;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : fallbackMessage);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function createDepartment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const created = await performRequest("POST", {
      name: values.get("name"),
      code: values.get("code"),
      description: values.get("description"),
      administratorName: values.get("administrator_name"),
      loginUsername: values.get("login_username"),
      temporaryPassword: values.get("temporary_password"),
      openingBalance: values.get("opening_balance"),
      fundSource: values.get("fund_source"),
      active: values.get("active") === "true",
    }, "Department created.");
    if (created) {
      form.reset();
      setShowCreateForm(false);
    }
  }

  async function updateDepartment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    const values = new FormData(event.currentTarget);
    await performRequest("PATCH", {
      action: "update",
      departmentId: detail.department.id,
      name: values.get("name"),
      code: values.get("code"),
      description: values.get("description"),
      administratorName: values.get("administrator_name"),
      fundSource: values.get("fund_source"),
      active: values.get("active") === "true",
    }, "Department profile updated.");
  }

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const done = await performRequest("PATCH", {
      action: "reset_password",
      departmentId: detail.department.id,
      temporaryPassword: values.get("temporary_password"),
    }, "Department password reset.");
    if (done) form.reset();
  }

  async function allocateFunds(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const done = await performRequest("PATCH", {
      action: "allocate_funds",
      departmentId: detail.department.id,
      amount: values.get("amount"),
      description: values.get("description"),
      fundSource: values.get("fund_source"),
    }, "Funds allocated.");
    if (done) form.reset();
  }

  async function reviewRequest(
    action: "review_fund_request" | "review_transfer" | "review_expense_request",
    id: string,
    decision: "approved" | "rejected",
    sourceDepartmentId?: string,
  ) {
    await performRequest("PATCH", {
      action,
      ...(action === "review_fund_request"
        ? { requestId: id, sourceDepartmentId }
        : action === "review_transfer"
          ? { transferId: id }
          : { expenseRequestId: id }),
      decision,
    }, decision === "approved" ? "Request approved." : "Request rejected.");
  }

  return (
    <div className="space-y-6">
      {errorMessage && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{successMessage}</p>}

      <section className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-7" aria-labelledby="create-department">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-red-50 p-2.5 text-red-700"><Building2 size={19} aria-hidden="true" /></span>
            <div>
              <h3 id="create-department" className="text-xl font-bold text-ink">Create Department</h3>
              <p className="mt-1 text-sm text-ink/55">Department accounts are created by Super Admin only.</p>
            </div>
          </div>
          <button
            type="button"
            aria-expanded={showCreateForm}
            aria-controls="department-create-form"
            onClick={() => setShowCreateForm((open) => !open)}
            className="inline-flex items-center gap-2 rounded-full bg-red-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-800"
          >
            {showCreateForm ? <X size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
            {showCreateForm ? "Cancel" : "Create Department"}
          </button>
        </div>
        {showCreateForm && <form id="department-create-form" onSubmit={createDepartment} className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className="block text-sm font-semibold text-ink">
            Department Name
            <input name="name" required maxLength={120} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 outline-none focus:border-leaf" />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Department Code
            <input name="code" maxLength={15} pattern="[A-Za-z0-9](?:[A-Za-z0-9]|-){0,14}" title="Use 1–15 letters, numbers, or hyphens." placeholder="Auto-generated if blank" className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 uppercase outline-none focus:border-leaf" />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Department Administrator Name
            <input name="administrator_name" required maxLength={120} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 outline-none focus:border-leaf" />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Login Username
            <input name="login_username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9](?:[A-Za-z0-9._]|-){2,29}" autoComplete="username" className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 outline-none focus:border-leaf" />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Temporary Password
            <input name="temporary_password" required minLength={10} maxLength={256} type="password" autoComplete="new-password" className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 outline-none focus:border-leaf" />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Initial Opening Balance (₹)
            <input name="opening_balance" required type="number" min="0" step="0.01" defaultValue="0" className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 outline-none focus:border-leaf" />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Fund Source (optional)
            <input name="fund_source" maxLength={160} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 outline-none focus:border-leaf" />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Account Status
            <select name="active" defaultValue="true" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 outline-none focus:border-leaf">
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </label>
          <label className="block text-sm font-semibold text-ink sm:col-span-2 xl:col-span-3">
            Department Description
            <textarea name="description" rows={2} maxLength={1000} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 outline-none focus:border-leaf" />
          </label>
          <div className="sm:col-span-2 xl:col-span-3">
            <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-red-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-800 disabled:opacity-60">
              <Plus size={17} aria-hidden="true" />{busy ? "Creating…" : "Save Department"}
            </button>
          </div>
        </form>}
      </section>

      <section className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-7" aria-labelledby="created-departments">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-red-50 p-2.5 text-red-700"><Building2 size={19} aria-hidden="true" /></span>
          <div>
            <h3 id="created-departments" className="text-xl font-bold text-ink">Departments</h3>
            <p className="mt-1 text-sm text-ink/55">Opening balances are fixed ledger entries; available balances are ledger-derived.</p>
          </div>
        </div>
        {loading ? <p role="status" className="mt-5 text-sm text-ink/55">Loading departments…</p> : overview?.departments.length ? (
          <div className="mt-5 overflow-x-auto rounded-2xl border border-ink/10">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead className="bg-cream text-xs uppercase tracking-wide text-ink/60">
                <tr>
                  <th scope="col" className="px-4 py-3">Department</th>
                  <th scope="col" className="px-4 py-3 text-right">Opening Balance</th>
                  <th scope="col" className="px-4 py-3 text-right">Available Balance</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {overview.departments.map((department) => (
                  <tr key={department.id}>
                    <th scope="row" className="px-4 py-3">
                      <span className="block font-bold text-ink">{department.name}</span>
                      <span className="mt-1 block text-xs font-normal text-ink/50">{department.code} · @{department.login_username}</span>
                    </th>
                    <td className="px-4 py-3 text-right">{money(department.opening_balance)}</td>
                    <td className="px-4 py-3 text-right font-bold text-ink">{money(department.available_balance)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${department.active ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>
                        {department.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => setSelectedDepartmentId(department.id)} className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-3 py-2 text-xs font-bold text-ink hover:border-red-200 hover:text-red-700">
                        <Pencil size={14} aria-hidden="true" />Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-5 rounded-xl border border-dashed border-ink/20 bg-cream/60 px-4 py-5 text-sm text-ink/60">
            No departments yet. Create the first department above.
          </p>
        )}
      </section>

      {overview && (overview.pendingRequests.length > 0 || overview.pendingTransfers.length > 0 || overview.pendingExpenses.length > 0) && (
        <section className="grid gap-5 xl:grid-cols-3" aria-label="Pending department approvals">
          <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-7">
            <h3 className="flex items-center gap-2 text-lg font-bold text-ink"><ClipboardList size={18} aria-hidden="true" />Fund Requests</h3>
            {overview.pendingRequests.length ? (
              <div className="mt-4 space-y-3">
                {overview.pendingRequests.map((item) => (
                  <div key={item.id} className="rounded-xl bg-cream/60 p-4">
                    <p className="font-bold text-ink">{item.department_name} · {money(item.amount)}</p>
                    <p className="mt-1 text-sm text-ink/70">{item.purpose}</p>
                    <p className="mt-1 text-xs text-ink/50">{dateLabel(item.created_at)}</p>
                    <label className="mt-3 block text-xs font-semibold text-ink/65">
                      Order funds from
                      <select
                        value={fundSources[item.id] ?? ""}
                        onChange={(event) => setFundSources((current) => ({ ...current, [item.id]: event.target.value }))}
                        disabled={busy}
                        className="mt-1 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm"
                      >
                        <option value="">Select an active department with sufficient funds</option>
                        {overview.departments.filter((department) => department.active && department.id !== item.department_id).map((department) => (
                          <option
                            key={department.id}
                            value={department.id}
                            disabled={Number(department.available_balance) < Number(item.amount)}
                          >
                            {department.name} · {money(department.available_balance)}
                            {Number(department.available_balance) < Number(item.amount) ? " (insufficient)" : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={busy || !fundSources[item.id] || !overview.departments.some((department) => (
                          department.id === fundSources[item.id] && department.active
                          && Number(department.available_balance) >= Number(item.amount)
                        ))}
                        onClick={() => void reviewRequest("review_fund_request", item.id, "approved", fundSources[item.id])}
                        className="rounded-full bg-leaf px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                      >Approve and order</button>
                      <button type="button" disabled={busy} onClick={() => void reviewRequest("review_fund_request", item.id, "rejected")} className="rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-800 disabled:opacity-50">Decline</button>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="mt-3 text-sm text-ink/55">No pending fund requests.</p>}
          </div>
          <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-7">
            <h3 className="flex items-center gap-2 text-lg font-bold text-ink"><Landmark size={18} aria-hidden="true" />Transfer Requests</h3>
            {overview.pendingTransfers.length ? (
              <div className="mt-4 space-y-3">
                {overview.pendingTransfers.map((item) => (
                  <div key={item.id} className="rounded-xl bg-cream/60 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-ink">{item.from_department_name} → {item.to_department_name} · {money(item.amount)}</p>
                        <p className="mt-1 text-sm text-ink/70">{item.purpose}</p>
                        <p className="mt-1 text-xs text-ink/50">{dateLabel(item.created_at)}</p>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" disabled={busy} onClick={() => void reviewRequest("review_transfer", item.id, "approved")} className="rounded-full bg-leaf px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Approve order</button>
                        <button type="button" disabled={busy} onClick={() => void reviewRequest("review_transfer", item.id, "rejected")} className="rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-800 disabled:opacity-50">Decline</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="mt-3 text-sm text-ink/55">No pending outgoing transfers.</p>}
          </div>
          <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-7">
            <h3 className="flex items-center gap-2 text-lg font-bold text-ink"><ClipboardList size={18} aria-hidden="true" />Expense Approvals</h3>
            {overview.pendingExpenses.length ? (
              <div className="mt-4 space-y-3">
                {overview.pendingExpenses.map((item) => (
                  <div key={item.id} className="rounded-xl bg-cream/60 p-4">
                    <p className="font-bold text-ink">{item.department_name} · {money(item.amount)}</p>
                    <p className="mt-1 text-sm text-ink/70">{item.category} · {item.description}</p>
                    <p className="mt-1 text-xs text-ink/50">{dateLabel(item.expense_date)} · {item.payment_method.toUpperCase()}</p>
                    <div className="mt-3 flex gap-2">
                      <button type="button" disabled={busy} onClick={() => void reviewRequest("review_expense_request", item.id, "approved")} className="rounded-full bg-leaf px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Approve</button>
                      <button type="button" disabled={busy} onClick={() => void reviewRequest("review_expense_request", item.id, "rejected")} className="rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-800 disabled:opacity-50">Decline</button>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="mt-3 text-sm text-ink/55">No pending expense approvals.</p>}
          </div>
        </section>
      )}

      {detail && (
        <section className="space-y-5 rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-7" aria-labelledby="manage-selected-department">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.16em] text-red-700">Department profile</p>
              <h3 id="manage-selected-department" className="mt-1 text-2xl font-bold text-ink">{detail.department.name}</h3>
              <p className="mt-1 text-sm text-ink/55">{detail.department.code} · Admin: {detail.department.administrator_name} · @{detail.department.login_username}</p>
            </div>
            <button type="button" onClick={() => setSelectedDepartmentId("")} className="rounded-full border border-ink/15 p-2 text-ink/60 hover:text-ink" aria-label="Close department management">
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard label="Opening balance" value={money(detail.department.opening_balance)} icon={WalletCards} />
            <SummaryCard label="Available balance" value={money(detailTotals.allocations + detailTotals.transferIn + Number(detail.department.opening_balance) - detailTotals.expenses - detailTotals.transferOut)} icon={CircleDollarSign} />
            <SummaryCard label="Funds allocated / received" value={money(detailTotals.allocations + detailTotals.transferIn)} icon={Banknote} />
            <SummaryCard label="Expenses" value={money(detailTotals.expenses)} icon={ClipboardList} />
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <form key={detail.department.id} onSubmit={updateDepartment} className="rounded-2xl border border-ink/10 p-4 sm:p-5">
              <h4 className="flex items-center gap-2 font-bold text-ink"><Pencil size={16} aria-hidden="true" />Edit department information</h4>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-ink/65">Department name<input name="name" required defaultValue={detail.department.name} maxLength={120} className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 text-sm text-ink" /></label>
                <label className="text-xs font-semibold text-ink/65">Department code<input name="code" required defaultValue={detail.department.code} maxLength={15} className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 text-sm uppercase text-ink" /></label>
                <label className="text-xs font-semibold text-ink/65">Administrator name<input name="administrator_name" required defaultValue={detail.department.administrator_name} maxLength={120} className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 text-sm text-ink" /></label>
                <label className="text-xs font-semibold text-ink/65">Fund source<input name="fund_source" defaultValue={detail.department.fund_source ?? ""} maxLength={160} className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 text-sm text-ink" /></label>
                <label className="text-xs font-semibold text-ink/65 sm:col-span-2">Description<textarea name="description" rows={2} defaultValue={detail.department.description} maxLength={1000} className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 text-sm text-ink" /></label>
                <label className="text-xs font-semibold text-ink/65">Account status<select name="active" defaultValue={String(detail.department.active)} className="mt-1 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink"><option value="true">Active</option><option value="false">Inactive</option></select></label>
              </div>
              <button type="submit" disabled={busy} className="mt-4 rounded-full bg-red-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">Save department</button>
            </form>

            <div className="space-y-4">
              <form onSubmit={resetPassword} className="rounded-2xl border border-ink/10 p-4 sm:p-5">
                <h4 className="flex items-center gap-2 font-bold text-ink"><LockKeyhole size={16} aria-hidden="true" />Reset department login password</h4>
                <p className="mt-1 text-xs text-ink/55">Username: @{detail.department.login_username}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input name="temporary_password" type="password" required minLength={10} maxLength={256} autoComplete="new-password" placeholder="New temporary password" className="min-w-0 flex-1 rounded-lg border border-ink/15 px-3 py-2 text-sm" />
                  <button type="submit" disabled={busy} className="rounded-full border border-ink/15 px-4 py-2 text-xs font-bold text-ink disabled:opacity-50">Reset password</button>
                </div>
              </form>
              <form onSubmit={allocateFunds} className="rounded-2xl border border-ink/10 p-4 sm:p-5">
                <h4 className="flex items-center gap-2 font-bold text-ink"><Banknote size={16} aria-hidden="true" />Add funds</h4>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-ink/65">Amount (₹)<input name="amount" required type="number" min="0.01" step="0.01" className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 text-sm" /></label>
                  <label className="text-xs font-semibold text-ink/65">Fund source<input name="fund_source" maxLength={160} className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 text-sm" /></label>
                  <label className="text-xs font-semibold text-ink/65 sm:col-span-2">Description<input name="description" required maxLength={500} className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 text-sm" /></label>
                </div>
                <button type="submit" disabled={busy || !detail.department.active} className="mt-4 rounded-full bg-leaf px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">Record fund allocation</button>
              </form>
            </div>
          </div>

          <section aria-labelledby="department-financial-report">
            <h4 id="department-financial-report" className="mb-3 flex items-center gap-2 text-lg font-bold text-ink"><CircleDollarSign size={18} aria-hidden="true" />Financial Report</h4>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <SummaryCard label="Transfers received" value={money(detailTotals.transferIn)} icon={Banknote} />
              <SummaryCard label="Transfers sent" value={money(detailTotals.transferOut)} icon={Landmark} />
              <SummaryCard label="Number of expenses" value={String(detail.ledger.filter((entry) => entry.entry_type === "expense").length)} icon={ClipboardList} />
              <SummaryCard label="Transactions" value={String(detail.ledger.length)} icon={Check} />
            </div>
          </section>

          <div className="grid gap-5 xl:grid-cols-3">
            <div className="rounded-2xl border border-ink/10 p-4 sm:p-5">
              <h4 className="font-bold text-ink">Fund request history</h4>
              {detail.requests.length ? (
                <div className="mt-3 space-y-2">
                  {detail.requests.map((item) => (
                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-cream/60 px-3 py-2.5 text-sm">
                      <span className="font-semibold text-ink">{money(item.amount)} · {item.purpose}</span>
                      <span className="text-xs capitalize text-ink/55">{item.status} · {dateLabel(item.created_at)}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="mt-3 text-sm text-ink/55">No fund requests.</p>}
            </div>
            <div className="rounded-2xl border border-ink/10 p-4 sm:p-5">
              <h4 className="font-bold text-ink">Transfer history</h4>
              {detail.transfers.length ? (
                <div className="mt-3 space-y-2">
                  {detail.transfers.map((item) => (
                    <div key={item.id} className="rounded-xl bg-cream/60 px-3 py-2.5 text-sm">
                      <p className="font-semibold text-ink">{item.from_department_name ?? "Department"} → {item.to_department_name ?? "Department"} · {money(item.amount)}</p>
                      <p className="mt-1 text-ink/70">{item.purpose}</p>
                      <p className="mt-1 text-xs capitalize text-ink/55">{item.status} · {dateLabel(item.created_at)}</p>
                    </div>
                  ))}
                </div>
              ) : <p className="mt-3 text-sm text-ink/55">No transfers.</p>}
            </div>
            <div className="rounded-2xl border border-ink/10 p-4 sm:p-5">
              <h4 className="font-bold text-ink">Expense request history</h4>
              {detail.expenseRequests.length ? (
                <div className="mt-3 space-y-2">
                  {detail.expenseRequests.map((item) => (
                    <div key={item.id} className="rounded-xl bg-cream/60 px-3 py-2.5 text-sm">
                      <p className="font-semibold text-ink">{money(item.amount)} · {item.category}</p>
                      <p className="mt-1 text-ink/70">{item.description}</p>
                      <p className="mt-1 text-xs capitalize text-ink/55">{item.status} · {dateLabel(item.created_at)}{item.review_note ? ` · ${item.review_note}` : ""}</p>
                    </div>
                  ))}
                </div>
              ) : <p className="mt-3 text-sm text-ink/55">No expense requests.</p>}
            </div>
          </div>

          <div className="rounded-2xl border border-ink/10">
            <div className="flex items-center gap-2 border-b border-ink/10 px-4 py-3">
              <ClipboardList size={17} className="text-red-700" aria-hidden="true" />
              <h4 className="font-bold text-ink">Complete transaction history</h4>
            </div>
            {detail.ledger.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                  <thead className="bg-cream text-xs uppercase tracking-wide text-ink/60">
                    <tr>
                      <th scope="col" className="px-4 py-3">Date</th>
                      <th scope="col" className="px-4 py-3">Transaction</th>
                      <th scope="col" className="px-4 py-3">Description</th>
                      <th scope="col" className="px-4 py-3">Category / Source</th>
                      <th scope="col" className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink/10">
                    {detail.ledger.map((entry) => (
                      <tr key={entry.id}>
                        <td className="whitespace-nowrap px-4 py-3">{dateLabel(entry.expense_date ?? entry.created_at)}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold">{entryLabel(entry.entry_type)}</td>
                        <td className="px-4 py-3">{entry.description}</td>
                        <td className="px-4 py-3">{entry.category ?? entry.fund_source ?? entry.payment_method ?? "—"}</td>
                        <td className={`whitespace-nowrap px-4 py-3 text-right font-bold ${["expense", "transfer_out"].includes(entry.entry_type) ? "text-red-700" : "text-emerald-700"}`}>
                          {["expense", "transfer_out"].includes(entry.entry_type) ? "−" : "+"}{money(entry.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="px-4 py-5 text-sm text-ink/55">No transactions recorded.</p>}
          </div>

          <div className="rounded-2xl border border-ink/10">
            <div className="flex items-center gap-2 border-b border-ink/10 px-4 py-3">
              <ClipboardList size={17} className="text-red-700" aria-hidden="true" />
              <h4 className="font-bold text-ink">Expense monitor</h4>
            </div>
            {detail.ledger.some((entry) => entry.entry_type === "expense") ? (
              <ul className="divide-y divide-ink/10">
                {detail.ledger.filter((entry) => entry.entry_type === "expense").map((entry) => (
                  <li key={entry.id} className="flex flex-wrap justify-between gap-3 px-4 py-3 text-sm">
                    <span><strong>{entry.category ?? "Expense"}</strong> · {entry.description}</span>
                    <span className="font-bold text-red-700">{money(entry.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="px-4 py-5 text-sm text-ink/55">No expenses recorded.</p>}
          </div>
        </section>
      )}
    </div>
  );
}
