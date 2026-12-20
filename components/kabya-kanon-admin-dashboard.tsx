"use client";

import { FormEvent, useMemo, useState } from "react";
import { Banknote, BookOpen, CalendarDays, ClipboardList, Filter, GraduationCap, LayoutDashboard, ReceiptText, RefreshCw, TrendingDown } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { KabyaKanonTimetableAdmin } from "@/components/kabya-kanon-timetable";
import { KabyaKanonLiteraryGalleryAdmin } from "@/components/kabya-kanon-literary-gallery-admin";

type Row = Record<string, unknown>;
type PaymentDecision = (payment: Row, decision: "approved" | "declined") => Promise<void>;
type AdmissionDecision = (admissionId: string, decision: "approved" | "declined") => Promise<void>;

const KABYA_KANON_WING_ID = "prayas-kabya-kanon";

function field(row: Row, key: string): string {
  const raw = row[key];
  return raw === null || raw === undefined ? "" : String(raw);
}

function money(value: unknown): string {
  const amount = Number(value);
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 })
    .format(Number.isFinite(amount) ? amount : 0);
}

function dateLabel(value: string): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN");
}

function Panel({ children, title }: { children: React.ReactNode; title?: string }) {
  return <section className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">{title && <h2 className="mb-5 text-xl font-bold text-ink">{title}</h2>}{children}</section>;
}

export function KabyaKanonAdminDashboard({
  email,
  loading,
  message,
  messageIsError,
  applications,
  students,
  payments,
  pendingPayments,
  feeStructures,
  expenses,
  busy,
  onAdmissionDecision,
  onRefreshData,
  onPaymentDecision,
  onAddExpense,
  onSignOut,
}: {
  email: string;
  loading: boolean;
  message: string;
  messageIsError: boolean;
  applications: Row[];
  students: Row[];
  payments: Row[];
  pendingPayments: Row[];
  feeStructures: Row[];
  expenses: Row[];
  busy: boolean;
  onAdmissionDecision: AdmissionDecision;
  onRefreshData: () => Promise<void>;
  onPaymentDecision: PaymentDecision;
  onAddExpense: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onSignOut: () => void | Promise<void>;
}) {
  const [activeSection, setActiveSection] = useState("overview");
  const [studentFilters, setStudentFilters] = useState({ studentId: "", name: "", dateOfBirth: "", className: "", phone: "", status: "" });
  const [paymentFilters, setPaymentFilters] = useState({ studentId: "", name: "", className: "", amount: "", method: "", date: "", status: "" });
  const sections = [
    { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    { id: "applications", label: "Applications", icon: ClipboardList },
    { id: "students", label: "Approved students", icon: GraduationCap },
    { id: "payments", label: "Fee payments", icon: Banknote },
    { id: "timetable", label: "Timetable", icon: CalendarDays },
    { id: "gallery", label: "Literary gallery", icon: BookOpen },
    { id: "fees", label: "Fee structure", icon: ReceiptText },
    { id: "expenses", label: "Expenses", icon: TrendingDown },
  ];
  const studentById = useMemo(() => new Map(students.map((student) => [field(student, "id"), student])), [students]);
  const approvedStudents = students.filter((student) => {
    const admissionId = field(student, "admission_id");
    const admission = applications.find((item) => field(item, "id") === admissionId);
    return !admissionId || field(admission ?? {}, "status") === "approved";
  });
  const visibleApplications = applications.filter((application) => field(application, "status") !== "approved");
  const studentRows = useMemo(() => approvedStudents.filter((student) => (
    field(student, "student_code").toLowerCase().includes(studentFilters.studentId.toLowerCase())
    && field(student, "full_name").toLowerCase().includes(studentFilters.name.toLowerCase())
    && dateLabel(field(student, "date_of_birth")).toLowerCase().includes(studentFilters.dateOfBirth.toLowerCase())
    && field(student, "class_name").toLowerCase().includes(studentFilters.className.toLowerCase())
    && field(student, "phone").toLowerCase().includes(studentFilters.phone.toLowerCase())
    && field(student, "status").toLowerCase().includes(studentFilters.status.toLowerCase())
  )), [approvedStudents, studentFilters]);
  const paymentRows = useMemo(() => payments.filter((payment) => {
    const student = studentById.get(field(payment, "student_id")) ?? {};
    return field(student, "student_code").toLowerCase().includes(paymentFilters.studentId.toLowerCase())
      && field(student, "full_name").toLowerCase().includes(paymentFilters.name.toLowerCase())
      && field(student, "class_name").toLowerCase().includes(paymentFilters.className.toLowerCase())
      && money(payment.amount).toLowerCase().includes(paymentFilters.amount.toLowerCase())
      && field(payment, "method").toLowerCase().includes(paymentFilters.method.toLowerCase())
      && dateLabel(field(payment, "payment_date")).toLowerCase().includes(paymentFilters.date.toLowerCase())
      && field(payment, "status").toLowerCase().includes(paymentFilters.status.toLowerCase());
  }), [payments, paymentFilters, studentById]);
  const latestFees = new Map<string, Row>();
  for (const fee of feeStructures
    .filter((item) => field(item, "wing_id") === KABYA_KANON_WING_ID && field(item, "active") === "true" && field(item, "fee_type") === "monthly" && field(item, "fee_name") === "Monthly fee")
    .sort((left, right) => field(right, "academic_year").localeCompare(field(left, "academic_year")))) {
    if (!latestFees.has(field(fee, "class_name"))) latestFees.set(field(fee, "class_name"), fee);
  }
  const totalExpenses = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  const collections = payments.filter((payment) => field(payment, "status") === "approved")
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

  const refreshButton = <button type="button" disabled={loading} onClick={() => void onRefreshData()} className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-4 py-2 text-sm font-semibold text-ink transition hover:border-leaf hover:text-leaf disabled:opacity-50"><RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />{loading ? "Refreshing…" : "Refresh"}</button>;

  return (
    <div className="min-h-screen bg-cream">
      <SiteHeader wingSlug={KABYA_KANON_WING_ID} adminMode adminSection={activeSection} onAdminNavigate={setActiveSection} onSignOut={onSignOut} />
      <div className="mx-auto max-w-7xl lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
        <aside className="border-b border-ink/10 bg-white text-ink lg:sticky lg:top-[4.5rem] lg:h-[calc(100vh-4.5rem)] lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <div className="flex h-full flex-col px-4 py-5 sm:px-5 lg:px-6 lg:py-7">
            <p className="mb-6 hidden text-sm font-bold leading-tight lg:block">Prayas Kabya Kanon</p>
            <nav aria-label="Kabya Kanon admin sections" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
              {sections.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setActiveSection(id)} aria-current={activeSection === id ? "page" : undefined} className={`flex shrink-0 items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm font-semibold transition ${activeSection === id ? "border-red-100 bg-red-50 text-red-700 shadow-sm" : "border-transparent text-ink/65 hover:border-red-100 hover:bg-red-50 hover:text-red-700"}`}><Icon size={18} aria-hidden="true" /><span>{label}</span></button>)}
            </nav>
            <div className="mt-auto hidden border-t border-ink/10 pt-5 lg:block"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-ink/45">Signed in as</p><p className="mt-1 truncate text-xs font-medium text-ink/80">{email}</p></div>
          </div>
        </aside>
        <main id="kabya-kanon-admin-overview" className="min-w-0 space-y-6 px-4 py-6 sm:px-7 lg:px-9 lg:py-8">
          <div className="flex justify-end sm:hidden"><p className="truncate text-xs font-medium text-ink/60">{email}</p></div>
          {message && <p role={messageIsError ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ${messageIsError ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{message}</p>}
          {loading && <p className="text-sm text-ink/60">Loading Kabya Kanon records…</p>}
          {activeSection === "overview" && <Panel><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[{ label: "Applications to review", value: String(applications.filter((application) => field(application, "status") === "pending").length) }, { label: "Approved students", value: String(approvedStudents.length) }, { label: "Payments to review", value: String(pendingPayments.length) }, { label: "Monthly fee schedules", value: String(latestFees.size) }, { label: "Approved collections", value: money(collections) }, { label: "Recorded expenses", value: money(totalExpenses) }].map(({ label, value }) => <article key={label} className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm"><p className="text-xs font-bold uppercase tracking-wide text-ink/50">{label}</p><p className="mt-3 text-2xl font-bold text-ink">{value}</p></article>)}
          </div></Panel>}

          {activeSection === "applications" && <Panel><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold text-ink">Applications</h2>{refreshButton}</div>
            {visibleApplications.length ? <div className="space-y-3">{visibleApplications.map((application) => <article key={field(application, "id")} className="rounded-2xl border border-ink/10 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold text-ink">{field(application, "applicant_name")}</h3><p className="mt-1 text-sm text-ink/65">{field(application, "requested_class")} · {field(application, "phone")}</p><p className="mt-1 text-xs text-ink/55">{field(application, "email")} · DOB {dateLabel(field(application, "date_of_birth"))} · Applied {dateLabel(field(application, "created_at"))}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${field(application, "status") === "declined" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>{field(application, "status")}</span></div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-3 text-sm"><p className="text-ink/65">No admission fee is collected.</p>{field(application, "status") === "pending" && <div className="flex gap-2"><button type="button" disabled={busy} onClick={() => void onAdmissionDecision(field(application, "id"), "approved")} className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Approve and create account</button><button type="button" disabled={busy} onClick={() => void onAdmissionDecision(field(application, "id"), "declined")} className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-800 disabled:opacity-50">Decline</button></div>}</div>
            </article>)}</div> : <p className="text-sm text-ink/55">No applications have been submitted.</p>}
          </Panel>}

          {activeSection === "students" && <Panel><h2 className="mb-5 text-xl font-bold text-ink">Approved students</h2>
            {approvedStudents.length ? <div className="overflow-x-auto"><table className="w-full min-w-[950px] text-left text-sm"><thead className="border-b border-ink/10 text-xs uppercase text-ink/50"><tr>
              {([["studentId", "Student ID"], ["name", "Student"], ["dateOfBirth", "Date of birth"], ["className", "Course / class"], ["phone", "Phone"], ["status", "Status"]] as const).map(([key, label]) => <th key={key} className="px-3 py-3"><label className="flex items-center gap-1">{label}<Filter size={13} aria-hidden="true" /></label><input aria-label={`Filter ${label}`} value={studentFilters[key]} onChange={(event) => setStudentFilters((current) => ({ ...current, [key]: event.target.value }))} className="mt-2 w-32 rounded-md border border-ink/15 px-2 py-1 text-xs font-normal normal-case" /></th>)}
            </tr></thead><tbody>{studentRows.map((student) => <tr key={field(student, "id")} className="border-b border-ink/5"><td className="px-3 py-3 font-semibold">{field(student, "student_code") || "—"}</td><td className="px-3 py-3">{field(student, "full_name") || "—"}</td><td className="px-3 py-3">{dateLabel(field(student, "date_of_birth"))}</td><td className="px-3 py-3">{field(student, "class_name") || "—"}</td><td className="px-3 py-3">{field(student, "phone") || "—"}</td><td className="px-3 py-3 capitalize">{field(student, "status") || "active"}</td></tr>)}</tbody></table></div> : <p className="text-sm text-ink/55">No approved Kabya Kanon students yet.</p>}
          </Panel>}

          {activeSection === "payments" && <Panel><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold text-ink">Fee payments</h2>{refreshButton}</div>
            <h3 className="font-bold text-ink">Pending monthly payments</h3>
            {pendingPayments.length ? <div className="mt-3 space-y-3">{pendingPayments.map((payment) => { const student = studentById.get(field(payment, "student_id")) ?? {}; return <article key={field(payment, "id")} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/10 p-4"><div><p className="font-semibold text-ink">{field(student, "full_name") || "Student"} · {money(payment.amount)}</p><p className="mt-1 text-xs text-ink/55">{field(student, "student_code")} · {field(student, "class_name")} · {field(payment, "method").toUpperCase()} · {dateLabel(field(payment, "payment_date"))}</p>{field(payment, "reference_number") && <p className="mt-1 text-xs text-ink/55">Reference: {field(payment, "reference_number")}</p>}</div><div className="flex gap-2"><button type="button" disabled={busy} onClick={() => void onPaymentDecision(payment, "approved")} className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Approve</button><button type="button" disabled={busy} onClick={() => void onPaymentDecision(payment, "declined")} className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-800 disabled:opacity-50">Decline</button></div></article>; })}</div> : <p className="mt-3 text-sm text-ink/55">No pending Kabya Kanon payment claims.</p>}
            <h3 className="mt-6 border-t border-ink/10 pt-5 font-bold text-ink">Payment history</h3>
            {payments.length ? <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-sm"><thead className="border-b border-ink/10 bg-cream/60 text-xs uppercase text-ink/50"><tr>
              {([["studentId", "Student ID"], ["name", "Student"], ["className", "Course / class"], ["amount", "Amount"], ["method", "Method"], ["date", "Date"], ["status", "Status"]] as const).map(([key, label]) => <th key={key} className="px-3 py-3"><label className="flex items-center gap-1">{label}<Filter size={13} aria-hidden="true" /></label><input aria-label={`Filter ${label}`} value={paymentFilters[key]} onChange={(event) => setPaymentFilters((current) => ({ ...current, [key]: event.target.value }))} className="mt-2 w-32 rounded-md border border-ink/15 px-2 py-1 text-xs font-normal normal-case" /></th>)}
            </tr></thead><tbody>{paymentRows.map((payment) => { const student = studentById.get(field(payment, "student_id")) ?? {}; return <tr key={field(payment, "id")} className="border-b border-ink/5"><td className="px-3 py-3">{field(student, "student_code") || "—"}</td><td className="px-3 py-3">{field(student, "full_name") || "—"}</td><td className="px-3 py-3">{field(student, "class_name") || "—"}</td><td className="px-3 py-3 font-semibold">{money(payment.amount)}</td><td className="px-3 py-3 uppercase">{field(payment, "method") || "—"}</td><td className="px-3 py-3">{dateLabel(field(payment, "payment_date"))}</td><td className="px-3 py-3 capitalize">{field(payment, "status")}</td></tr>; })}</tbody></table></div> : <p className="mt-3 text-sm text-ink/55">No Kabya Kanon payments have been recorded.</p>}
          </Panel>}

          {activeSection === "timetable" && <KabyaKanonTimetableAdmin />}
          {activeSection === "gallery" && <KabyaKanonLiteraryGalleryAdmin />}
          {activeSection === "fees" && <Panel title="Monthly fee structure">{latestFees.size ? <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-left text-sm"><thead className="border-b border-ink/10 text-xs uppercase text-ink/50"><tr><th className="px-3 py-3">Course / class</th><th className="px-3 py-3">Monthly fee</th></tr></thead><tbody>{[...latestFees.values()].sort((left, right) => field(left, "class_name").localeCompare(field(right, "class_name"))).map((fee) => <tr key={field(fee, "id")} className="border-b border-ink/5"><td className="px-3 py-3">{field(fee, "class_name") || "All classes"}</td><td className="px-3 py-3 font-semibold">{money(fee.amount)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-ink/55">No active Kabya Kanon monthly fees have been configured.</p>}</Panel>}
          {activeSection === "expenses" && <Panel title="Expenses"><p className="mb-5 text-sm text-ink/60">Record and review expenses for Prayas Kabya Kanon.</p>
            <form onSubmit={(event) => void onAddExpense(event)} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <label className="text-sm font-semibold text-ink">Expense description<input name="description" required maxLength={200} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
              <label className="text-sm font-semibold text-ink">Category<input name="category" required maxLength={100} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
              <label className="text-sm font-semibold text-ink">Amount (₹)<input name="amount" type="number" min="0.01" step="0.01" required className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
              <label className="text-sm font-semibold text-ink">Paid from<select name="method" defaultValue="cash" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal">{["cash", "bank", "upi", "card"].map((method) => <option key={method} value={method}>{method.toUpperCase()}</option>)}</select></label>
              <label className="text-sm font-semibold text-ink">Date<input name="expense_date" type="date" required className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
              <button type="submit" disabled={busy} className="w-fit self-end rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? "Saving…" : "Add expense"}</button>
            </form>
            <div className="mt-7 border-t border-ink/10 pt-5"><h3 className="font-bold text-ink">Recorded expenses</h3>{expenses.length ? <div className="mt-3 space-y-2">{expenses.map((expense) => <article key={field(expense, "id")} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/10 p-4"><div><p className="font-semibold text-ink">{field(expense, "description")}</p><p className="mt-1 text-xs capitalize text-ink/55">{field(expense, "category")} · {field(expense, "method")} · {dateLabel(field(expense, "expense_date"))}</p></div><strong>{money(expense.amount)}</strong></article>)}</div> : <p className="mt-3 text-sm text-ink/55">No Kabya Kanon expenses have been recorded.</p>}</div>
          </Panel>}
        </main>
      </div>
    </div>
  );
}
