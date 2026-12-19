"use client";

import { FormEvent, useState } from "react";
import { Banknote, CalendarDays, ClipboardList, Filter, GraduationCap, LayoutDashboard, Music2, ReceiptText, RefreshCw, TrendingDown } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SangeetKalaTimetableAdmin } from "@/components/sangeet-timetable";
import { SangeetGalleryAdmin } from "@/components/sangeet-gallery";

type Row = Record<string, unknown>;
type PaymentDecision = (payment: Row, decision: "approved" | "declined") => Promise<void>;
type AdmissionDecision = (admissionId: string, decision: "approved" | "declined") => Promise<void>;

const SANGEET_WING_ID = "sangeet-kala-academy";

function field(row: Row, key: string): string {
  const value = row[key];
  return value === null || value === undefined ? "" : String(value);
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

function FilterHeader({
  label,
  value,
  open,
  onToggle,
  onChange,
}: {
  label: string;
  value: string;
  open: boolean;
  onToggle: () => void;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <div className="flex items-center gap-1 whitespace-nowrap">
        <span>{label}</span>
        <button type="button" aria-label={`Filter by ${label}`} aria-expanded={open} onClick={onToggle} className={`rounded-md p-1 transition ${open || value ? "bg-red-50 text-red-700" : "text-ink/50 hover:bg-cream hover:text-ink"}`}>
          <Filter size={14} aria-hidden="true" />
        </button>
      </div>
      {open && <input autoFocus type="search" aria-label={`Filter by ${label}`} value={value} onChange={(event) => onChange(event.target.value)} placeholder={`Filter ${label.toLowerCase()}`} className="mt-2 w-32 rounded-lg border border-ink/15 bg-white px-2 py-1.5 text-xs font-normal normal-case tracking-normal text-ink outline-none focus:border-red-400" />}
    </div>
  );
}

function Panel({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <section className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">
      {title && <h2 className="mb-5 text-xl font-bold text-ink">{title}</h2>}
      {children}
    </section>
  );
}

export function SangeetKalaAdminDashboard({
  email,
  loading,
  message,
  messageIsError,
  applications,
  admissionPayments,
  students,
  payments,
  pendingPayments,
  feeStructures,
  orders,
  expenses,
  wingEnrollments,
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
  admissionPayments: Row[];
  students: Row[];
  payments: Row[];
  pendingPayments: Row[];
  feeStructures: Row[];
  orders: Row[];
  expenses: Row[];
  wingEnrollments: Row[];
  busy: boolean;
  onAdmissionDecision: AdmissionDecision;
  onRefreshData: () => Promise<void>;
  onPaymentDecision: PaymentDecision;
  onAddExpense: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onSignOut: () => void | Promise<void>;
}) {
  const [activeSection, setActiveSection] = useState("overview");
  const [studentFilters, setStudentFilters] = useState<Record<string, string>>({});
  const [paymentFilters, setPaymentFilters] = useState<Record<string, string>>({});
  const [openStudentFilter, setOpenStudentFilter] = useState<string | null>(null);
  const [openPaymentFilter, setOpenPaymentFilter] = useState<string | null>(null);
  const sections = [
    { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    { id: "applications", label: "Applications", icon: ClipboardList },
    { id: "students", label: "Approved students", icon: GraduationCap },
    { id: "payments", label: "Fee payments", icon: Banknote },
    { id: "timetable", label: "Timetable", icon: CalendarDays },
    { id: "gallery", label: "Music gallery", icon: Music2 },
    { id: "wing-overview", label: "Wing overview", icon: LayoutDashboard },
    { id: "fees", label: "Fee structure", icon: ReceiptText },
    { id: "expenses", label: "Expenses", icon: TrendingDown },
  ];
  const admissionById = new Map(applications.map((admission) => [field(admission, "id"), admission]));
  const studentById = new Map(students.map((student) => [field(student, "id"), student]));
  const admissionPaymentById = new Map(admissionPayments.map((payment) => [field(payment, "admission_id"), payment]));
  const approvedStudents = students.filter((student) => {
    const admissionId = field(student, "admission_id");
    return !admissionId || field(admissionById.get(admissionId) ?? {}, "status") === "approved";
  });
  const studentColumns = [
    { id: "studentId", label: "Student ID", get: (student: Row) => field(student, "student_code") },
    { id: "name", label: "Student", get: (student: Row) => field(student, "full_name") },
    { id: "class", label: "Course / class", get: (student: Row) => field(student, "class_name") },
    { id: "instrument", label: "Instrument", get: (student: Row) => field(student, "instrument") },
    { id: "phone", label: "Phone", get: (student: Row) => field(student, "phone") },
    { id: "dob", label: "Date of birth", get: (student: Row) => dateLabel(field(student, "date_of_birth")) },
    { id: "status", label: "Account status", get: (student: Row) => field(student, "status") || "active" },
    { id: "applied", label: "Applied", get: (student: Row) => dateLabel(field(admissionById.get(field(student, "admission_id")) ?? {}, "created_at")) },
  ];
  const filteredStudents = approvedStudents.filter((student) =>
    studentColumns.every(({ id, get }) => {
      const filter = (studentFilters[id] ?? "").trim().toLowerCase();
      return !filter || get(student).toLowerCase().includes(filter);
    }),
  );
  const paymentColumns = [
    { id: "studentId", label: "Student ID", get: (payment: Row) => field(studentById.get(field(payment, "student_id")) ?? {}, "student_code") },
    { id: "student", label: "Student", get: (payment: Row) => field(studentById.get(field(payment, "student_id")) ?? {}, "full_name") },
    { id: "class", label: "Course / class", get: (payment: Row) => field(studentById.get(field(payment, "student_id")) ?? {}, "class_name") },
    { id: "instrument", label: "Instrument", get: (payment: Row) => field(studentById.get(field(payment, "student_id")) ?? {}, "instrument") },
    { id: "amount", label: "Amount", get: (payment: Row) => money(payment.amount) },
    { id: "type", label: "Fee type", get: (payment: Row) => field(payment, "payment_type").replaceAll("_", " ") },
    { id: "method", label: "Method", get: (payment: Row) => field(payment, "method").toUpperCase() },
    { id: "date", label: "Date", get: (payment: Row) => dateLabel(field(payment, "payment_date")) },
    { id: "reference", label: "Reference", get: (payment: Row) => field(payment, "reference_number") },
    { id: "status", label: "Status", get: (payment: Row) => field(payment, "status") },
  ];
  const filteredPayments = payments.filter((payment) =>
    paymentColumns.every(({ id, get }) => {
      const filter = (paymentFilters[id] ?? "").trim().toLowerCase();
      return !filter || get(payment).toLowerCase().includes(filter);
    }),
  );
  const visibleFees = feeStructures
    .filter((fee) => field(fee, "wing_id") === SANGEET_WING_ID && field(fee, "active") === "true")
    .sort((left, right) => field(right, "academic_year").localeCompare(field(left, "academic_year")));
  const latestFees = new Map<string, Row>();
  for (const fee of visibleFees) {
    const key = `${field(fee, "class_name")}|${field(fee, "fee_name")}|${field(fee, "fee_type")}`;
    if (!latestFees.has(key)) latestFees.set(key, fee);
  }
  const feeSchedules = new Map<string, { className: string; instrument: string; admission?: Row; monthly?: Row }>();
  for (const fee of latestFees.values()) {
    const className = field(fee, "class_name");
    const instrument = field(fee, "fee_name");
    const key = `${className}|${instrument}`;
    const schedule = feeSchedules.get(key) ?? { className, instrument };
    if (field(fee, "fee_type") === "admission") schedule.admission = fee;
    if (field(fee, "fee_type") === "monthly") schedule.monthly = fee;
    feeSchedules.set(key, schedule);
  }
  const approvedCollections = payments.filter((payment) => field(payment, "status") === "approved")
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const totalExpenses = expenses.filter((expense) => field(expense, "wing_id") === SANGEET_WING_ID)
    .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  const paidOrders = orders.filter((order) => field(order, "payment_status") === "paid");
  const totalSales = paidOrders.reduce((sum, order) => sum + Number(order.total_amount || 0), 0);

  const filterHeader = (
    section: "student" | "payment",
    id: string,
    label: string,
  ) => {
    const filters = section === "student" ? studentFilters : paymentFilters;
    const setFilters = section === "student" ? setStudentFilters : setPaymentFilters;
    const open = section === "student" ? openStudentFilter === id : openPaymentFilter === id;
    const toggle = () => section === "student"
      ? setOpenStudentFilter((current) => current === id ? null : id)
      : setOpenPaymentFilter((current) => current === id ? null : id);
    return (
      <FilterHeader
        label={label}
        value={filters[id] ?? ""}
        open={open}
        onToggle={toggle}
        onChange={(value) => setFilters((current) => ({ ...current, [id]: value }))}
      />
    );
  };

  return (
    <div className="min-h-screen bg-cream">
      <SiteHeader
        wingSlug={SANGEET_WING_ID}
        adminMode
        adminSection={activeSection}
        onAdminNavigate={setActiveSection}
        onSignOut={onSignOut}
      />
      <div className="mx-auto max-w-7xl lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
        <aside className="border-b border-ink/10 bg-white text-ink lg:sticky lg:top-[4.5rem] lg:h-[calc(100vh-4.5rem)] lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <div className="flex h-full flex-col px-4 py-5 sm:px-5 lg:px-6 lg:py-7">
            <div className="mb-6 hidden items-center gap-3 lg:flex">
              <p className="text-sm font-bold leading-tight">Sangeet Kala Academy</p>
            </div>
            <nav aria-label="Sangeet admin sections" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
              {sections.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" onClick={() => setActiveSection(id)} aria-current={activeSection === id ? "page" : undefined} className={`flex shrink-0 items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm font-semibold transition ${activeSection === id ? "border-red-100 bg-red-50 text-red-700 shadow-sm" : "border-transparent text-ink/65 hover:border-red-100 hover:bg-red-50 hover:text-red-700"}`}>
                  <Icon size={18} aria-hidden="true" /><span>{label}</span>
                </button>
              ))}
            </nav>
            <div className="mt-auto hidden border-t border-ink/10 pt-5 lg:block">
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-ink/45">Signed in as</p>
              <p className="mt-1 truncate text-xs font-medium text-ink/80">{email}</p>
            </div>
          </div>
        </aside>
        <main id="sangeet-admin-overview" className="min-w-0 space-y-6 px-4 py-6 sm:px-7 lg:px-9 lg:py-8">
          <div className="flex justify-end sm:hidden"><p className="truncate text-xs font-medium text-ink/60">{email}</p></div>
          {message && <p role={messageIsError ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ${messageIsError ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{message}</p>}
          {loading && <p className="text-sm text-ink/60">Loading Sangeet records…</p>}

          {activeSection === "overview" && <Panel>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: "Applications", value: String(applications.filter((application) => field(application, "status") !== "approved").length) },
                { label: "Approved students", value: String(approvedStudents.length) },
                { label: "Payments to review", value: String(pendingPayments.length) },
                { label: "Active fee schedules", value: String(feeSchedules.size) },
              ].map(({ label, value }) => <article key={label} className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm"><p className="text-xs font-bold uppercase tracking-wide text-ink/50">{label}</p><p className="mt-3 text-3xl font-bold text-ink">{value}</p></article>)}
            </div>
          </Panel>}

          {activeSection === "applications" && <Panel>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-ink">Applications</h2>
              <button type="button" disabled={loading} onClick={() => void onRefreshData()} className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-4 py-2 text-sm font-semibold text-ink transition hover:border-leaf hover:text-leaf disabled:opacity-50">
                <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />
                {loading ? "Refreshing…" : "Refresh"}
              </button>
            </div>
            {applications.filter((application) => field(application, "status") !== "approved").length ? (
              <div className="space-y-3">
                {applications.filter((application) => field(application, "status") !== "approved").map((admission) => {
                  const payment = admissionPaymentById.get(field(admission, "id")) ?? {};
                  return (
                    <article key={field(admission, "id")} className="rounded-2xl border border-ink/10 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-ink">{field(admission, "applicant_name")}</h3>
                          <p className="mt-1 text-sm text-ink/65">{field(admission, "requested_class")} · {field(admission, "requested_instrument")} · {field(admission, "phone")}</p>
                          <p className="mt-1 text-xs text-ink/55">{field(admission, "email")} · DOB {dateLabel(field(admission, "date_of_birth"))}</p>
                          <p className="mt-1 text-xs text-ink/55">Applied {dateLabel(field(admission, "created_at"))}</p>
                        </div>
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${field(admission, "status") === "declined" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>{field(admission, "status")}</span>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-3 text-sm">
                        <p className="text-ink/65">Admission fee: <strong className="text-ink">{payment.id ? money(payment.amount) : "Not submitted"}</strong> · {field(payment, "method") || "Cash"} · <span className="capitalize">{field(payment, "status") || "pending"}</span></p>
                        {field(admission, "status") === "pending" && field(payment, "status") === "pending" && (
                          <div className="flex gap-2">
                            <button type="button" disabled={busy} onClick={() => void onAdmissionDecision(field(admission, "id"), "approved")} className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Approve fee and create account</button>
                            <button type="button" disabled={busy} onClick={() => void onAdmissionDecision(field(admission, "id"), "declined")} className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-800 disabled:opacity-50">Decline</button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : <p className="text-sm text-ink/55">No applications to review.</p>}
          </Panel>}

          {activeSection === "students" && <Panel>
            {Object.values(studentFilters).some((filter) => filter.trim()) && <button type="button" onClick={() => setStudentFilters({})} className="mb-3 text-xs font-semibold text-leaf hover:underline">Clear filters</button>}
            {approvedStudents.length ? (
              filteredStudents.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1050px] text-left text-sm">
                    <thead className="border-b border-ink/10 text-xs uppercase text-ink/50"><tr>{studentColumns.map(({ id, label }) => <th key={id} className="px-3 py-3">{filterHeader("student", id, label)}</th>)}</tr></thead>
                    <tbody>{filteredStudents.map((student) => <tr key={field(student, "id")} className="border-b border-ink/5">{studentColumns.map(({ id, get }) => <td key={id} className="px-3 py-3">{get(student) || "—"}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              ) : <p className="text-sm text-ink/55">No approved students match these filters.</p>
            ) : <p className="text-sm text-ink/55">No approved Sangeet students yet.</p>}
          </Panel>}

          {activeSection === "payments" && <Panel>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-ink">Fee payments</h2>
              <button type="button" disabled={loading} onClick={() => void onRefreshData()} className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-4 py-2 text-sm font-semibold text-ink transition hover:border-leaf hover:text-leaf disabled:opacity-50">
                <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />
                {loading ? "Refreshing…" : "Refresh"}
              </button>
            </div>
            <h3 className="font-bold text-ink">Pending payments</h3>
            {pendingPayments.length ? <div className="mt-3 space-y-3">{pendingPayments.map((payment) => {
              const student = studentById.get(field(payment, "student_id")) ?? {};
              return <article key={field(payment, "id")} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/10 p-4">
                <div>
                  <p className="font-semibold text-ink">{field(student, "full_name") || "Student"} · {money(payment.amount)}</p>
                  <p className="mt-1 text-xs text-ink/55">{field(student, "class_name")} · {field(student, "instrument")} · {field(payment, "method").toUpperCase()} · {dateLabel(field(payment, "payment_date"))}</p>
                  {field(payment, "reference_number") && <p className="mt-1 text-xs text-ink/55">Reference: {field(payment, "reference_number")}</p>}
                </div>
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => void onPaymentDecision(payment, "approved")} className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Approve</button>
                  <button type="button" disabled={busy} onClick={() => void onPaymentDecision(payment, "declined")} className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-800 disabled:opacity-50">Decline</button>
                </div>
              </article>;
            })}</div> : <p className="mt-3 text-sm text-ink/55">No pending Sangeet payment claims.</p>}
            <h3 className="mt-6 border-t border-ink/10 pt-5 font-bold text-ink">Payment history</h3>
            {Object.values(paymentFilters).some((filter) => filter.trim()) && <button type="button" onClick={() => setPaymentFilters({})} className="mt-2 text-xs font-semibold text-leaf hover:underline">Clear payment filters</button>}
            {payments.length ? (
              filteredPayments.length ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[1250px] text-left text-sm">
                    <thead className="border-b border-ink/10 bg-cream/60 text-xs uppercase text-ink/50"><tr>{paymentColumns.map(({ id, label }) => <th key={id} className="px-3 py-3">{filterHeader("payment", id, label)}</th>)}</tr></thead>
                    <tbody>{filteredPayments.map((payment) => <tr key={field(payment, "id")} className="border-b border-ink/5">{paymentColumns.map(({ id, get }) => <td key={id} className={`px-3 py-3 ${id === "amount" ? "whitespace-nowrap font-semibold" : ""} ${id === "status" || id === "type" ? "capitalize" : ""}`}>{get(payment) || "—"}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              ) : <p className="mt-3 text-sm text-ink/55">No payments match these filters.</p>
            ) : <p className="mt-3 text-sm text-ink/55">No Sangeet payments have been recorded.</p>}
          </Panel>}

          {activeSection === "timetable" && <SangeetKalaTimetableAdmin />}
          {activeSection === "gallery" && <SangeetGalleryAdmin />}

          {activeSection === "wing-overview" && <Panel title="Wing overview">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {[
                { label: "Active enrollments", value: String(wingEnrollments.filter((item) => field(item, "status") === "active").length) },
                { label: "Approved collections", value: money(approvedCollections) },
                { label: "Paid commerce orders", value: String(paidOrders.length) },
                { label: "Commerce sales", value: money(totalSales) },
                { label: "Recorded expenses", value: money(totalExpenses) },
              ].map(({ label, value }) => <div key={label} className="rounded-2xl border border-ink/10 bg-cream/50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-ink/50">{label}</p><p className="mt-2 text-xl font-bold text-ink">{value}</p></div>)}
            </div>
            {orders.length ? <div className="mt-5 space-y-2">{orders.map((order) => <div key={field(order, "id")} className="flex justify-between gap-3 border-t border-ink/10 pt-3 text-sm"><span>{field(order, "order_number")} · {field(order, "order_status")} · {field(order, "payment_status")}</span><strong>{money(order.total_amount)}</strong></div>)}</div> : <p className="mt-4 text-sm text-ink/55">No commerce orders have been recorded.</p>}
          </Panel>}

          {activeSection === "fees" && <Panel title="Fee structure">
            {[...feeSchedules.values()].length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="border-b border-ink/10 text-xs uppercase text-ink/50"><tr><th className="px-3 py-3">Course / class</th><th className="px-3 py-3">Instrument</th><th className="px-3 py-3">Admission fee</th><th className="px-3 py-3">Monthly fee</th></tr></thead>
                  <tbody>{[...feeSchedules.values()].sort((left, right) => left.className.localeCompare(right.className) || left.instrument.localeCompare(right.instrument)).map((schedule) => <tr key={`${schedule.className}|${schedule.instrument}`} className="border-b border-ink/5"><td className="px-3 py-3">{schedule.className || "All classes"}</td><td className="px-3 py-3">{schedule.instrument}</td><td className="px-3 py-3 font-semibold">{schedule.admission ? money(schedule.admission.amount) : "—"}</td><td className="px-3 py-3 font-semibold">{schedule.monthly ? money(schedule.monthly.amount) : "—"}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <p className="text-sm text-ink/55">No active Sangeet fee structures have been configured.</p>}
          </Panel>}

          {activeSection === "expenses" && <Panel title="Expenses">
            <p className="mb-5 text-sm text-ink/60">Record and review expenses for Sangeet Kala Academy.</p>
            <form onSubmit={(event) => void onAddExpense(event)} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <label className="text-sm font-semibold text-ink">Expense description<input name="description" required maxLength={200} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
              <label className="text-sm font-semibold text-ink">Category<input name="category" required maxLength={100} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
              <label className="text-sm font-semibold text-ink">Amount (₹)<input name="amount" type="number" min="0.01" step="0.01" required className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
              <label className="text-sm font-semibold text-ink">Paid from<select name="method" defaultValue="cash" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal">{["cash", "bank", "upi", "card"].map((method) => <option key={method} value={method}>{method.toUpperCase()}</option>)}</select></label>
              <label className="text-sm font-semibold text-ink">Date<input name="expense_date" type="date" required className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
              <button type="submit" disabled={busy} className="w-fit self-end rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? "Saving…" : "Add expense"}</button>
            </form>
            <div className="mt-7 border-t border-ink/10 pt-5">
              <h3 className="font-bold text-ink">Recorded expenses</h3>
              {expenses.length ? <div className="mt-3 space-y-2">{expenses.map((expense) => <article key={field(expense, "id")} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/10 p-4"><div><p className="font-semibold text-ink">{field(expense, "description")}</p><p className="mt-1 text-xs capitalize text-ink/55">{field(expense, "category")} · {field(expense, "method")} · {dateLabel(field(expense, "expense_date"))}</p></div><strong>{money(expense.amount)}</strong></article>)}</div> : <p className="mt-3 text-sm text-ink/55">No Sangeet expenses have been recorded.</p>}
            </div>
          </Panel>}
        </main>
      </div>
    </div>
  );
}
