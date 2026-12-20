"use client";

import Image from "next/image";
import { FormEvent, useState } from "react";
import { Banknote, CalendarDays, ClipboardList, Filter, GraduationCap, LayoutDashboard, Palette, ReceiptText, TrendingDown } from "lucide-react";
import { ChitrakalaAdmissionReview } from "@/components/chitrakala-admission-review";
import { ChitrakalaArtworkAdmin } from "@/components/chitrakala-artwork-admin";
import { ChitrakalaTimetableAdmin } from "@/components/chitrakala-timetable-admin";
import { SiteHeader } from "@/components/site-header";

type Row = Record<string, unknown>;
type PaymentDecision = (payment: Row, decision: "approved" | "declined") => Promise<void>;

const CHITRAKALA_WING_ID = "bokakhat-chitrakala-bidyalay";

function field(row: Row, key: string): string {
  const value = row[key];
  return value === null || value === undefined ? "" : String(value);
}

function money(value: unknown): string {
  const amount = Number(value);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function dateLabel(value: string): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN");
}

function SectionPanel({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title?: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">
      {(title || description) && (
        <div className="mb-5">
          {title && <h2 className="text-xl font-bold text-ink">{title}</h2>}
          {description && <p className="mt-1 text-sm leading-6 text-ink/60">{description}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

export function ChitrakalaAdminDashboard({
  email,
  loading,
  message,
  messageIsError,
  applications,
  students,
  payments,
  pendingMonthlyPayments,
  feeStructures,
  orders,
  expenses,
  wingEnrollments,
  busy,
  onPaymentDecision,
  onAddExpense,
  onAdmissionApproved,
  onSignOut,
}: {
  email: string;
  loading: boolean;
  message: string;
  messageIsError: boolean;
  applications: Row[];
  students: Row[];
  payments: Row[];
  pendingMonthlyPayments: Row[];
  feeStructures: Row[];
  orders: Row[];
  expenses: Row[];
  wingEnrollments: Row[];
  busy: boolean;
  onPaymentDecision: PaymentDecision;
  onAddExpense: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onAdmissionApproved: () => Promise<void>;
  onSignOut: () => void | Promise<void>;
}) {
  const [activeSection, setActiveSection] = useState("overview");
  const [studentFilters, setStudentFilters] = useState<Record<string, string>>({});
  const [openStudentFilter, setOpenStudentFilter] = useState<string | null>(null);
  const [paymentFilters, setPaymentFilters] = useState<Record<string, string>>({});
  const [openPaymentFilter, setOpenPaymentFilter] = useState<string | null>(null);
  const sections = [
    { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    { id: "applications", label: "Applications", icon: ClipboardList },
    { id: "students", label: "Approved students", icon: GraduationCap },
    { id: "payments", label: "Fee payments", icon: Banknote },
    { id: "timetable", label: "Timetable", icon: CalendarDays },
    { id: "artworks", label: "Artwork gallery", icon: Palette },
    { id: "wing-overview", label: "Wing overview", icon: LayoutDashboard },
    { id: "fees", label: "Fee structure", icon: ReceiptText },
    { id: "expenses", label: "Expenses", icon: TrendingDown },
  ];
  const applicationById = new Map(applications.map((application) => [field(application, "id"), application]));
  const studentById = new Map(students.map((student) => [field(student, "id"), student]));
  const approvedStudents = students.filter((student) =>
    field(applicationById.get(field(student, "admission_id")) ?? {}, "status") === "approved",
  );
  const filteredPayments = payments.filter((payment) => {
    const student = studentById.get(field(payment, "student_id")) ?? {};
    const values: Record<string, string> = {
      studentId: field(student, "student_code"),
      student: field(student, "full_name"),
      course: field(student, "class_name"),
      amount: money(payment.amount),
      type: field(payment, "payment_type"),
      method: field(payment, "method"),
      date: dateLabel(field(payment, "payment_date")),
      reference: field(payment, "reference_number"),
      status: field(payment, "status"),
    };
    return Object.entries(paymentFilters).every(([key, query]) =>
      !query.trim() || (values[key] ?? "").toLowerCase().includes(query.trim().toLowerCase()),
    );
  });
  const filteredApprovedStudents = approvedStudents.filter((student) => {
    const admission = applicationById.get(field(student, "admission_id")) ?? {};
    const values: Record<string, string> = {
      studentId: field(student, "student_code") || "—",
      student: field(student, "full_name"),
      course: field(student, "class_name") || field(admission, "requested_class"),
      phone: field(student, "phone") || field(admission, "phone"),
      dob: dateLabel(field(student, "date_of_birth")),
      status: field(student, "status") || "active",
      applied: dateLabel(field(admission, "created_at")),
    };
    return Object.entries(studentFilters).every(([key, query]) =>
      !query.trim() || (values[key] ?? "").toLowerCase().includes(query.trim().toLowerCase()),
    );
  });
  const chitrakalaFees = feeStructures
    .filter((fee) =>
      field(fee, "wing_id") === CHITRAKALA_WING_ID
      && field(fee, "active") === "true"
      && ["admission", "monthly"].includes(field(fee, "fee_type")),
    )
    .sort((left, right) =>
      field(left, "class_name").localeCompare(field(right, "class_name"))
      || field(right, "academic_year").localeCompare(field(left, "academic_year"))
      || field(left, "fee_type").localeCompare(field(right, "fee_type")),
    );
  const feeSchedulesByClass = new Map<string, { admission?: Row; monthly?: Row }>();
  for (const fee of chitrakalaFees) {
    const className = field(fee, "class_name");
    const schedule = feeSchedulesByClass.get(className) ?? {};
    const feeType = field(fee, "fee_type");
    if (feeType === "admission" && !schedule.admission) schedule.admission = fee;
    if (feeType === "monthly" && !schedule.monthly) schedule.monthly = fee;
    feeSchedulesByClass.set(className, schedule);
  }
  const feeSchedules = [...feeSchedulesByClass.entries()]
    .sort(([left], [right]) => left.localeCompare(right));
  const chitrakalaExpenses = expenses
    .filter((expense) => field(expense, "wing_id") === CHITRAKALA_WING_ID)
    .slice()
    .sort((left, right) => field(right, "expense_date").localeCompare(field(left, "expense_date")));
  const activeEnrollments = wingEnrollments.filter((enrollment) => field(enrollment, "status") === "active");
  const paidOrders = orders.filter((order) => field(order, "payment_status") === "paid");
  const totalSales = paidOrders.reduce((sum, order) => sum + Number(order.total_amount || 0), 0);
  const totalExpenses = expenses
    .filter((expense) => field(expense, "wing_id") === CHITRAKALA_WING_ID)
    .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  const totalCollections = payments
    .filter((payment) => field(payment, "status") === "approved")
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const studentFilterHeader = (key: string, label: string) => (
    <div>
      <div className="flex items-center gap-1">
        <span>{label}</span>
        <button
          type="button"
          aria-label={`Filter by ${label}`}
          aria-expanded={openStudentFilter === key}
          onClick={() => setOpenStudentFilter((current) => current === key ? null : key)}
          className={`rounded-md p-1 transition ${openStudentFilter === key || studentFilters[key] ? "bg-red-50 text-red-700" : "text-ink/50 hover:bg-cream hover:text-ink"}`}
        >
          <Filter size={14} aria-hidden="true" />
        </button>
      </div>
      {openStudentFilter === key && (
        <input
          autoFocus
          type="search"
          aria-label={`Filter ${label}`}
          value={studentFilters[key] ?? ""}
          onChange={(event) => setStudentFilters((filters) => ({ ...filters, [key]: event.target.value }))}
          placeholder={`Filter ${label.toLowerCase()}`}
          className="mt-2 w-full min-w-28 rounded-lg border border-ink/15 bg-white px-2 py-1.5 text-xs font-normal normal-case tracking-normal text-ink outline-none focus:border-red-400"
        />
      )}
    </div>
  );
  const paymentFilterHeader = (key: string, label: string) => (
    <div>
      <div className="flex items-center gap-1">
        <span>{label}</span>
        <button
          type="button"
          aria-label={`Filter payments by ${label}`}
          aria-expanded={openPaymentFilter === key}
          onClick={() => setOpenPaymentFilter((current) => current === key ? null : key)}
          className={`rounded-md p-1 transition ${openPaymentFilter === key || paymentFilters[key] ? "bg-red-50 text-red-700" : "text-ink/50 hover:bg-cream hover:text-ink"}`}
        >
          <Filter size={14} aria-hidden="true" />
        </button>
      </div>
      {openPaymentFilter === key && (
        <input
          autoFocus
          type="search"
          aria-label={`Filter payments by ${label}`}
          value={paymentFilters[key] ?? ""}
          onChange={(event) => setPaymentFilters((filters) => ({ ...filters, [key]: event.target.value }))}
          placeholder={`Filter ${label.toLowerCase()}`}
          className="mt-2 w-full min-w-28 rounded-lg border border-ink/15 bg-white px-2 py-1.5 text-xs font-normal normal-case tracking-normal text-ink outline-none focus:border-red-400"
        />
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-cream">
      <SiteHeader
        wingSlug={CHITRAKALA_WING_ID}
        adminMode
        adminSection={activeSection}
        onAdminNavigate={setActiveSection}
        onSignOut={onSignOut}
      />
      <div className="mx-auto max-w-7xl lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
        <aside className="border-b border-ink/10 bg-white text-ink lg:sticky lg:top-[4.5rem] lg:h-[calc(100vh-4.5rem)] lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <div className="flex h-full flex-col px-4 py-5 sm:px-5 lg:px-6 lg:py-7">
            <div className="mb-6 hidden items-center gap-3 lg:flex">
              <Image
                src="/images/Chitrakala/chitrakala-logo.jpeg"
                alt="Bokakhat Chitrakala Bidyalay logo"
                width={44}
                height={44}
                className="h-11 w-11 rounded-xl border border-ink/10 bg-white p-0.5 object-contain"
              />
              <div>
                <p className="max-w-[170px] text-sm font-bold leading-tight">Bokakhat Chitrakala</p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-[.2em] text-ink/45">Admin workspace</p>
              </div>
            </div>
            <nav aria-label="Chitrakala admin sections" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
              {sections.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveSection(id)}
                  aria-current={activeSection === id ? "page" : undefined}
                  className={`flex shrink-0 items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm font-semibold transition ${activeSection === id ? "border-red-100 bg-red-50 text-red-700 shadow-sm" : "border-transparent text-ink/65 hover:border-red-100 hover:bg-red-50 hover:text-red-700"}`}
                >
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

        <main id="chitrakala-admin-overview" className="min-w-0 space-y-6 px-4 py-6 sm:px-7 lg:px-9 lg:py-8">
          <header className="flex justify-end">
            <div className="hidden rounded-xl border border-ink/10 bg-white px-4 py-3 text-right sm:block lg:hidden">
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-ink/45">Signed in as</p>
              <p className="mt-1 max-w-[240px] truncate text-xs font-medium text-ink/80">{email}</p>
            </div>
          </header>
          {message && (
            <p role={messageIsError ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ${messageIsError ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>
              {message}
            </p>
          )}
          {loading && <p className="text-sm text-ink/60">Loading Chitrakala records…</p>}

          {activeSection === "overview" && (
            <div className="space-y-6">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: "Applications", value: String(applications.length) },
                  { label: "Approved students", value: String(approvedStudents.length) },
                  { label: "Monthly payments to review", value: String(pendingMonthlyPayments.length) },
                  { label: "Active fee structures", value: String(chitrakalaFees.length) },
                ].map(({ label, value }) => (
                  <article key={label} className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-wide text-ink/50">{label}</p>
                    <p className="mt-3 text-3xl font-bold text-ink">{value}</p>
                  </article>
                ))}
              </div>
              <SectionPanel
                id="chitrakala-admin-quick-access"
                title="Quick access"
                description="Jump directly to the work that needs your attention."
              >
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    { label: "Review applications", section: "applications" },
                    { label: "View approved students", section: "students" },
                    { label: "Review fee payments", section: "payments" },
                    { label: "View fee structure", section: "fees" },
                  ].map(({ label, section }) => (
                    <button
                      key={section}
                      type="button"
                      onClick={() => setActiveSection(section)}
                      className="rounded-xl border border-ink/10 bg-cream/50 px-4 py-4 text-left text-sm font-bold text-ink transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </SectionPanel>
            </div>
          )}

          {activeSection === "applications" && <section id="chitrakala-admission">
            <ChitrakalaAdmissionReview onAdmissionApproved={onAdmissionApproved} />
          </section>}

          {activeSection === "students" && <SectionPanel
            id="chitrakala-admin-students"
          >
            {approvedStudents.length ? (
              <>
                {Object.values(studentFilters).some((filter) => filter.trim()) && (
                  <button
                    type="button"
                    onClick={() => setStudentFilters({})}
                    className="mb-3 text-xs font-semibold text-leaf hover:underline"
                  >
                    Clear filters
                  </button>
                )}
                {filteredApprovedStudents.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] text-left text-sm">
                      <thead className="border-b border-ink/10 text-xs uppercase text-ink/50">
                        <tr>
                          <th className="px-3 py-3">{studentFilterHeader("studentId", "Student ID")}</th>
                          <th className="px-3 py-3">{studentFilterHeader("student", "Student")}</th>
                          <th className="px-3 py-3">{studentFilterHeader("course", "Course / class")}</th>
                          <th className="px-3 py-3">{studentFilterHeader("phone", "Phone")}</th>
                          <th className="px-3 py-3">{studentFilterHeader("dob", "Date of birth")}</th>
                          <th className="px-3 py-3">{studentFilterHeader("status", "Account status")}</th>
                          <th className="px-3 py-3">{studentFilterHeader("applied", "Applied")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredApprovedStudents.map((student) => {
                          const admission = applicationById.get(field(student, "admission_id")) ?? {};
                          return (
                            <tr key={field(student, "id")} className="border-b border-ink/5">
                              <td className="px-3 py-3 font-semibold">{field(student, "student_code") || "—"}</td>
                              <td className="px-3 py-3">{field(student, "full_name")}</td>
                              <td className="px-3 py-3">{field(student, "class_name") || field(admission, "requested_class")}</td>
                              <td className="px-3 py-3">{field(student, "phone") || field(admission, "phone")}</td>
                              <td className="px-3 py-3">{dateLabel(field(student, "date_of_birth"))}</td>
                              <td className="px-3 py-3 capitalize">{field(student, "status") || "active"}</td>
                              <td className="px-3 py-3">{dateLabel(field(admission, "created_at"))}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="text-sm text-ink/55">No approved students match these filters.</p>}
              </>
            ) : <p className="text-sm text-ink/55">No approved Chitrakala students yet.</p>}
          </SectionPanel>}

          {activeSection === "payments" && <SectionPanel
            id="chitrakala-admin-payments"
            title="Fee payments"
            description="Review pending monthly payments and see the payment history for Chitrakala students."
          >
            <h3 className="font-bold text-ink">Pending monthly payments</h3>
            {pendingMonthlyPayments.length ? (
              <div className="mt-3 space-y-3">
                {pendingMonthlyPayments.map((payment) => {
                  const student = studentById.get(field(payment, "student_id")) ?? {};
                  return (
                    <article key={field(payment, "id")} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/10 p-4">
                      <div>
                        <p className="font-semibold text-ink">{field(student, "full_name") || "Student"} · {money(payment.amount)}</p>
                        <p className="mt-1 text-xs text-ink/55">{field(student, "class_name")} · {field(payment, "method").toUpperCase()} · {dateLabel(field(payment, "payment_date"))}</p>
                        {field(payment, "reference_number") && <p className="mt-1 text-xs text-ink/55">Reference: {field(payment, "reference_number")}</p>}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onPaymentDecision(payment, "approved")}
                          className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onPaymentDecision(payment, "declined")}
                          className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-800 disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : <p className="mt-3 text-sm text-ink/55">No pending monthly payments.</p>}
            <h3 className="mt-6 border-t border-ink/10 pt-5 font-bold text-ink">Payment history</h3>
            {Object.values(paymentFilters).some((filter) => filter.trim()) && (
              <button
                type="button"
                onClick={() => setPaymentFilters({})}
                className="mt-3 text-xs font-semibold text-leaf hover:underline"
              >
                Clear payment filters
              </button>
            )}
            {payments.length ? (
              filteredPayments.length ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[1100px] text-left text-sm">
                    <thead className="border-b border-ink/10 text-xs uppercase text-ink/50">
                      <tr>
                        <th className="px-3 py-3">{paymentFilterHeader("studentId", "Student ID")}</th>
                        <th className="px-3 py-3">{paymentFilterHeader("student", "Student")}</th>
                        <th className="px-3 py-3">{paymentFilterHeader("course", "Course / class")}</th>
                        <th className="px-3 py-3">{paymentFilterHeader("amount", "Amount")}</th>
                        <th className="px-3 py-3">{paymentFilterHeader("type", "Fee type")}</th>
                        <th className="px-3 py-3">{paymentFilterHeader("method", "Method")}</th>
                        <th className="px-3 py-3">{paymentFilterHeader("date", "Date")}</th>
                        <th className="px-3 py-3">{paymentFilterHeader("reference", "Reference")}</th>
                        <th className="px-3 py-3">{paymentFilterHeader("status", "Status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPayments.map((payment) => {
                        const student = studentById.get(field(payment, "student_id")) ?? {};
                        return (
                          <tr key={field(payment, "id")} className="border-b border-ink/5">
                            <td className="px-3 py-3 font-semibold">{field(student, "student_code") || "—"}</td>
                            <td className="px-3 py-3">{field(student, "full_name") || "—"}</td>
                            <td className="px-3 py-3">{field(student, "class_name") || "—"}</td>
                            <td className="px-3 py-3 font-semibold">{money(payment.amount)}</td>
                            <td className="px-3 py-3 capitalize">{field(payment, "payment_type").replaceAll("_", " ") || "—"}</td>
                            <td className="px-3 py-3 uppercase">{field(payment, "method") || "—"}</td>
                            <td className="px-3 py-3">{dateLabel(field(payment, "payment_date"))}</td>
                            <td className="px-3 py-3">{field(payment, "reference_number") || "—"}</td>
                            <td className="px-3 py-3 capitalize">{field(payment, "status") || "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : <p className="mt-3 text-sm text-ink/55">No payments match these filters.</p>
            ) : <p className="mt-3 text-sm text-ink/55">No Chitrakala payments have been recorded.</p>}
          </SectionPanel>}

          {activeSection === "artworks" && <section id="chitrakala-creations">
            <ChitrakalaArtworkAdmin />
          </section>}

          {activeSection === "timetable" && <ChitrakalaTimetableAdmin />}

          {activeSection === "wing-overview" && <SectionPanel
            id="chitrakala-admin-wing-overview"
            title="Wing programs and commerce overview"
            description="Current Bokakhat Chitrakala enrollment, collections, expenses, and order activity."
          >
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {[
                { label: "Active enrollments", value: String(activeEnrollments.length) },
                { label: "Approved collections", value: money(totalCollections) },
                { label: "Paid commerce orders", value: String(paidOrders.length) },
                { label: "Commerce sales", value: money(totalSales) },
                { label: "Recorded expenses", value: money(totalExpenses) },
              ].map(({ label, value }) => (
                <div key={label} className="rounded-2xl border border-ink/10 bg-cream/50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">{label}</p>
                  <p className="mt-2 text-xl font-bold text-ink">{value}</p>
                </div>
              ))}
            </div>
            {orders.length ? (
              <div className="mt-5 space-y-2">
                {orders.map((order) => (
                  <div key={field(order, "id")} className="flex justify-between gap-3 border-t border-ink/10 pt-3 text-sm">
                    <span>{field(order, "order_number")} · {field(order, "order_status")} · {field(order, "payment_status")}</span>
                    <strong>{money(order.total_amount)}</strong>
                  </div>
                ))}
              </div>
            ) : <p className="mt-4 text-sm text-ink/55">No commerce orders have been recorded.</p>}
          </SectionPanel>}

          {activeSection === "fees" && <SectionPanel
            id="chitrakala-fees"
            title="Fee Structure"
            description="Active fee amounts currently configured for Bokakhat Chitrakala Bidyalay."
          >
            {chitrakalaFees.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead className="border-b border-ink/10 text-xs uppercase text-ink/50">
                    <tr>
                      <th className="px-3 py-3">Course / class</th>
                      <th className="px-3 py-3">Admission fee</th>
                      <th className="px-3 py-3">Monthly fee</th>
                    </tr>
                  </thead>
                  <tbody>
                    {feeSchedules.map(([className, schedule]) => (
                      <tr key={className || "all-classes"} className="border-b border-ink/5">
                        <td className="px-3 py-3">{className || "All classes"}</td>
                        <td className="px-3 py-3 font-semibold">{schedule.admission ? money(schedule.admission.amount) : "—"}</td>
                        <td className="px-3 py-3 font-semibold">{schedule.monthly ? money(schedule.monthly.amount) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-sm text-ink/55">No active Chitrakala admission or monthly fees have been configured.</p>}
          </SectionPanel>}

          {activeSection === "expenses" && <SectionPanel
            id="chitrakala-admin-expenses"
            title="Expenses"
            description="Record and review expenses for Bokakhat Chitrakala Bidyalay."
          >
            <form onSubmit={(event) => void onAddExpense(event)} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <label className="text-sm font-semibold text-ink">
                Expense description
                <input name="description" required maxLength={200} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" />
              </label>
              <label className="text-sm font-semibold text-ink">
                Category
                <input name="category" required maxLength={100} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" />
              </label>
              <label className="text-sm font-semibold text-ink">
                Amount (₹)
                <input name="amount" type="number" min="0.01" step="0.01" required className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" />
              </label>
              <label className="text-sm font-semibold text-ink">
                Paid from
                <select name="method" defaultValue="cash" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal">
                  {["cash", "bank", "upi", "card"].map((method) => <option key={method} value={method}>{method.toUpperCase()}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold text-ink">
                Date
                <input name="expense_date" type="date" required className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" />
              </label>
              <button type="submit" disabled={busy} className="w-fit self-end rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
                {busy ? "Saving…" : "Add expense"}
              </button>
            </form>

            <div className="mt-7 border-t border-ink/10 pt-5">
              <h3 className="font-bold text-ink">Recorded expenses</h3>
              {chitrakalaExpenses.length ? (
                <div className="mt-3 space-y-2">
                  {chitrakalaExpenses.map((expense) => (
                    <article key={field(expense, "id")} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/10 p-4">
                      <div>
                        <p className="font-semibold text-ink">{field(expense, "description")}</p>
                        <p className="mt-1 text-xs capitalize text-ink/55">
                          {field(expense, "category")} · {field(expense, "method")} · {dateLabel(field(expense, "expense_date"))}
                        </p>
                      </div>
                      <strong>{money(expense.amount)}</strong>
                    </article>
                  ))}
                </div>
              ) : <p className="mt-3 text-sm text-ink/55">No Chitrakala expenses have been recorded.</p>}
            </div>
          </SectionPanel>}
        </main>
      </div>
    </div>
  );
}
