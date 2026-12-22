"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  CalendarDays,
  CircleDollarSign,
  ClipboardList,
  LogOut,
  WalletCards,
} from "lucide-react";
import { departmentFundRequest } from "@/lib/department-fund-client";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type Department = {
  id: string;
  name: string;
  code: string;
  description: string;
  administrator_name: string;
  login_username: string;
  opening_balance: number | string;
  fund_source: string | null;
  active: boolean;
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

type FundRequest = {
  id: string;
  amount: number | string;
  purpose: string;
  status: string;
  review_note: string | null;
  created_at: string;
  reviewed_at: string | null;
};

type ExpenseRequest = {
  id: string;
  description: string;
  category: string;
  amount: number | string;
  payment_method: string;
  expense_date: string;
  status: string;
  review_note: string | null;
  created_at: string;
  reviewed_at: string | null;
};

type Transfer = {
  id: string;
  from_department_id: string;
  to_department_id: string;
  from_department_name: string;
  to_department_name: string;
  amount: number | string;
  purpose: string;
  status: string;
  review_note: string | null;
  created_at: string;
  reviewed_at: string | null;
};

type DepartmentDashboardData = {
  department: Department;
  ledger: LedgerEntry[];
  requests: FundRequest[];
  expenseRequests: ExpenseRequest[];
  transfers: Transfer[];
  peers: Array<{ id: string; name: string }>;
  availableBalance: number;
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

function transactionLabel(type: string): string {
  return ({
    opening_balance: "Opening balance",
    allocation: "Fund allocation",
    expense: "Expense",
    transfer_in: "Transfer received",
    transfer_out: "Transfer sent",
  } as Record<string, string>)[type] ?? type;
}

function statusStyle(status: string): string {
  if (status === "approved" || status === "completed") return "bg-emerald-50 text-emerald-700";
  if (status === "rejected") return "bg-red-50 text-red-700";
  return "bg-amber-50 text-amber-700";
}

function transferStatusLabel(status: string): string {
  if (status === "approved") return "Awaiting send";
  if (status === "sent") return "Sent · awaiting receipt";
  if (status === "completed") return "Completed";
  return status;
}

function transferStatusStyle(status: string): string {
  if (status === "completed") return "bg-emerald-50 text-emerald-700";
  if (status === "rejected") return "bg-red-50 text-red-700";
  return "bg-amber-50 text-amber-700";
}

function Stat({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Banknote }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-ink/55">{label}</p>
        <span className="rounded-xl bg-leaf/10 p-2 text-leaf"><Icon size={17} aria-hidden="true" /></span>
      </div>
      <p className="mt-3 text-lg font-bold text-ink">{value}</p>
    </div>
  );
}

export function DepartmentFundDashboard() {
  const router = useRouter();
  const [data, setData] = useState<DepartmentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      setData(await departmentFundRequest<DepartmentDashboardData>("/api/department-funds", "GET"));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Department account data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const totals = useMemo(() => {
    const result = { received: 0, expenses: 0, transfersOut: 0 };
    for (const entry of data?.ledger ?? []) {
      const amount = Number(entry.amount);
      if (entry.entry_type === "allocation" || entry.entry_type === "transfer_in") result.received += amount;
      if (entry.entry_type === "expense") result.expenses += amount;
      if (entry.entry_type === "transfer_out") result.transfersOut += amount;
    }
    return result;
  }, [data]);

  async function submitAction(
    event: FormEvent<HTMLFormElement>,
    action: string,
    fields: (values: FormData) => Record<string, unknown>,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      const result = await departmentFundRequest<{ message?: string }>("/api/department-funds", "POST", {
        action,
        ...fields(new FormData(form)),
      });
      setSuccessMessage(result.message ?? "Department transaction submitted.");
      form.reset();
      await refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "The department transaction could not be submitted.");
    } finally {
      setBusy(false);
    }
  }

  async function updateTransfer(action: "send_transfer" | "receive_transfer", transferId: string) {
    setBusy(true);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      const result = await departmentFundRequest<{ message?: string }>("/api/department-funds", "POST", {
        action,
        transferId,
      });
      setSuccessMessage(result.message ?? "Transfer status updated.");
      await refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "The transfer could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMessage("Sign-out is unavailable because the database connection is not configured.");
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    router.replace("/login");
  }

  return (
    <main className="min-h-screen bg-cream px-4 py-6 sm:px-7 sm:py-9">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-7">
          <div className="flex items-center gap-3">
            <span className="rounded-2xl bg-leaf/10 p-3 text-leaf"><Building2 size={23} aria-hidden="true" /></span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[.18em] text-leaf">Department financial account</p>
              <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">{data?.department.name ?? "Department workspace"}</h1>
              {data?.department && <p className="mt-1 text-sm text-ink/55">{data.department.code} · Admin: {data.department.administrator_name}</p>}
            </div>
          </div>
          <button type="button" onClick={() => void signOut()} className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-4 py-2.5 text-sm font-bold text-ink/70 hover:border-ink/30 hover:text-ink">
            <LogOut size={16} aria-hidden="true" />Sign out
          </button>
        </header>

        {errorMessage && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{errorMessage}</p>}
        {successMessage && <p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{successMessage}</p>}

        {loading ? (
          <p role="status" className="mt-8 rounded-2xl bg-white p-6 text-sm text-ink/55">Loading department account…</p>
        ) : data ? (
          <div className="mt-6 space-y-6">
            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Department financial summary">
              <Stat label="Opening balance" value={money(data.department.opening_balance)} icon={WalletCards} />
              <Stat label="Available balance" value={money(data.availableBalance)} icon={CircleDollarSign} />
              <Stat label="Funds allocated / received" value={money(totals.received)} icon={ArrowDownLeft} />
              <Stat label="Expenses recorded" value={money(totals.expenses)} icon={ClipboardList} />
            </section>

            <section className="grid gap-5 xl:grid-cols-2" aria-label="Department fund actions">
              <form onSubmit={(event) => void submitAction(event, "request_fund", (values) => ({
                amount: values.get("amount"),
                purpose: values.get("purpose"),
              }))} className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card">
                <h2 className="flex items-center gap-2 text-lg font-bold text-ink"><Banknote size={19} className="text-leaf" aria-hidden="true" />Request funds</h2>
                <p className="mt-1 text-xs leading-5 text-ink/55">The Super Admin may approve or decline. If approved, another department is ordered to send the funds; confirm receipt to complete the transfer.</p>
                <label className="mt-4 block text-sm font-semibold text-ink">Amount (₹)<input name="amount" required type="number" min="0.01" step="0.01" disabled={busy || !data.department.active} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 outline-none focus:border-leaf disabled:bg-ink/[.04]" /></label>
                <label className="mt-3 block text-sm font-semibold text-ink">Purpose<textarea name="purpose" required maxLength={500} rows={3} disabled={busy || !data.department.active} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 outline-none focus:border-leaf disabled:bg-ink/[.04]" /></label>
                <button type="submit" disabled={busy || !data.department.active} className="mt-4 w-full rounded-full bg-leaf px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? "Submitting…" : "Submit fund request"}</button>
              </form>

              <form onSubmit={(event) => void submitAction(event, "record_expense", (values) => ({
                description: values.get("description"),
                category: values.get("category"),
                amount: values.get("amount"),
                paymentMethod: values.get("payment_method"),
                expenseDate: values.get("expense_date"),
              }))} className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card">
                <h2 className="flex items-center gap-2 text-lg font-bold text-ink"><ClipboardList size={19} className="text-leaf" aria-hidden="true" />Record expense</h2>
                <p className="mt-1 text-xs leading-5 text-ink/55">Every expense is sent to the Super Admin for approval before it is recorded or deducted from your balance.</p>
                <label className="mt-4 block text-sm font-semibold text-ink">Description<input name="description" required maxLength={500} disabled={busy || !data.department.active} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 outline-none focus:border-leaf disabled:bg-ink/[.04]" /></label>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className="block text-sm font-semibold text-ink">Category<input name="category" required maxLength={120} disabled={busy || !data.department.active} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 outline-none focus:border-leaf disabled:bg-ink/[.04]" /></label>
                  <label className="block text-sm font-semibold text-ink">Amount (₹)<input name="amount" required type="number" min="0.01" step="0.01" disabled={busy || !data.department.active} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 outline-none focus:border-leaf disabled:bg-ink/[.04]" /></label>
                  <label className="block text-sm font-semibold text-ink">Method<select name="payment_method" defaultValue="cash" disabled={busy || !data.department.active} className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 disabled:bg-ink/[.04]"><option value="cash">Cash</option><option value="bank">Bank</option><option value="upi">UPI</option><option value="card">Card</option></select></label>
                  <label className="block text-sm font-semibold text-ink">Date<input name="expense_date" required type="date" defaultValue={new Date().toISOString().slice(0, 10)} disabled={busy || !data.department.active} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 disabled:bg-ink/[.04]" /></label>
                </div>
                <button type="submit" disabled={busy || !data.department.active} className="mt-4 w-full rounded-full bg-leaf px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? "Submitting…" : "Submit for approval"}</button>
              </form>

            </section>

            <section className="grid gap-5 xl:grid-cols-3" aria-label="Department requests and transfers">
              <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">
                <h2 className="flex items-center gap-2 text-lg font-bold text-ink"><Banknote size={18} className="text-leaf" aria-hidden="true" />Fund request history</h2>
                {data.requests.length ? <div className="mt-4 space-y-3">{data.requests.map((item) => (
                  <article key={item.id} className="rounded-xl bg-cream/60 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div><p className="font-bold text-ink">{money(item.amount)}</p><p className="mt-1 text-sm text-ink/70">{item.purpose}</p></div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${statusStyle(item.status)}`}>{item.status}</span>
                    </div>
                    <p className="mt-2 text-xs text-ink/50">{dateLabel(item.created_at)}{item.review_note ? ` · ${item.review_note}` : ""}</p>
                  </article>
                ))}</div> : <p className="mt-4 text-sm text-ink/55">No fund requests.</p>}
              </div>
              <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">
                <h2 className="flex items-center gap-2 text-lg font-bold text-ink"><ArrowLeftRight size={18} className="text-leaf" aria-hidden="true" />Transfer history</h2>
                {data.transfers.length ? <div className="mt-4 space-y-3">{data.transfers.map((item) => {
                  const outgoing = item.from_department_id === data.department.id;
                  return (
                    <article key={item.id} className="rounded-xl bg-cream/60 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-ink">{outgoing ? <ArrowUpRight size={14} className="mr-1 inline text-red-700" aria-hidden="true" /> : <ArrowDownLeft size={14} className="mr-1 inline text-emerald-700" aria-hidden="true" />}{money(item.amount)}</p>
                          <p className="mt-1 text-sm text-ink/70">{outgoing ? `To ${item.to_department_name}` : `From ${item.from_department_name}`} · {item.purpose}</p>
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${transferStatusStyle(item.status)}`}>{transferStatusLabel(item.status)}</span>
                      </div>
                      <p className="mt-2 text-xs text-ink/50">{dateLabel(item.created_at)}{item.review_note ? ` · ${item.review_note}` : ""}</p>
                      {(item.status === "approved" || item.status === "sent") && (
                        <p className="mt-2 text-xs text-ink/55">Available balances update only after the requesting department confirms receipt.</p>
                      )}
                      {outgoing && item.status === "approved" && (
                        <button type="button" disabled={busy || !data.department.active} onClick={() => void updateTransfer("send_transfer", item.id)} className="mt-3 rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                          {busy ? "Sending…" : "Send funds"}
                        </button>
                      )}
                      {!outgoing && item.status === "sent" && (
                        <button type="button" disabled={busy || !data.department.active} onClick={() => void updateTransfer("receive_transfer", item.id)} className="mt-3 rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                          {busy ? "Confirming…" : "Confirm received"}
                        </button>
                      )}
                    </article>
                  );
                })}</div> : <p className="mt-4 text-sm text-ink/55">No transfers.</p>}
              </div>
              <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">
                <h2 className="flex items-center gap-2 text-lg font-bold text-ink"><ClipboardList size={18} className="text-leaf" aria-hidden="true" />Expense requests</h2>
                {data.expenseRequests.length ? <div className="mt-4 space-y-3">{data.expenseRequests.map((item) => (
                  <article key={item.id} className="rounded-xl bg-cream/60 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-ink">{money(item.amount)} · {item.category}</p>
                        <p className="mt-1 text-sm text-ink/70">{item.description}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${statusStyle(item.status)}`}>{item.status}</span>
                    </div>
                    <p className="mt-2 text-xs text-ink/50">{dateLabel(item.expense_date)} · {item.payment_method.toUpperCase()}{item.review_note ? ` · ${item.review_note}` : ""}</p>
                  </article>
                ))}</div> : <p className="mt-4 text-sm text-ink/55">No expense requests.</p>}
              </div>
            </section>

            <section className="overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-card" aria-labelledby="department-ledger">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 px-5 py-4 sm:px-6">
                <div>
                  <h2 id="department-ledger" className="flex items-center gap-2 text-lg font-bold text-ink"><WalletCards size={19} className="text-leaf" aria-hidden="true" />Complete transaction history</h2>
                  <p className="mt-1 text-xs text-ink/55">Every credit and debit is retained in this department’s ledger.</p>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full bg-leaf/10 px-3 py-2 text-xs font-bold text-leaf">
                  <CalendarDays size={14} aria-hidden="true" />{data.ledger.length} transactions
                </span>
              </div>
              {data.ledger.length ? (
                <>
                  <div className="divide-y divide-ink/10 sm:hidden">
                    {data.ledger.map((entry) => (
                      <article key={entry.id} className="px-4 py-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-ink">{transactionLabel(entry.entry_type)}</p>
                            <p className="mt-1 text-sm text-ink/70">{entry.description}</p>
                          </div>
                          <p className={`shrink-0 text-right font-bold ${["expense", "transfer_out"].includes(entry.entry_type) ? "text-red-700" : "text-emerald-700"}`}>
                            {["expense", "transfer_out"].includes(entry.entry_type) ? "−" : "+"}{money(entry.amount)}
                          </p>
                        </div>
                        <p className="mt-2 text-xs text-ink/50">
                          {dateLabel(entry.expense_date ?? entry.created_at)}
                          {entry.category ? ` · ${entry.category}` : ""}
                          {entry.payment_method ? ` · ${entry.payment_method.toUpperCase()}` : ""}
                          {entry.fund_source ? ` · ${entry.fund_source}` : ""}
                        </p>
                      </article>
                    ))}
                  </div>
                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full min-w-[700px] border-collapse text-left text-sm">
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
                        {data.ledger.map((entry) => (
                          <tr key={entry.id}>
                            <td className="whitespace-nowrap px-4 py-3">{dateLabel(entry.expense_date ?? entry.created_at)}</td>
                            <td className="whitespace-nowrap px-4 py-3 font-semibold">{transactionLabel(entry.entry_type)}</td>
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
                </>
              ) : <p className="px-5 py-6 text-sm text-ink/55">No transactions recorded yet.</p>}
            </section>
          </div>
        ) : (
          <p className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white p-6 text-sm text-ink/60">
            Department account information is unavailable. Contact the Super Admin.
          </p>
        )}
      </div>
    </main>
  );
}
