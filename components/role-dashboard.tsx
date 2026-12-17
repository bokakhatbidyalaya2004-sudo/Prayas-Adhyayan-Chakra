"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Banknote,
  Building2,
  BookOpen,
  CalendarDays,
  Check,
  CircleDollarSign,
  ClipboardList,
  ClipboardCheck,
  Download,
  GraduationCap,
  LayoutDashboard,
  Landmark,
  LogOut,
  Network,
  Newspaper,
  ShieldCheck,
  Trash2,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import { matchesAdmissionClass } from "@/lib/admissions";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type Row = Record<string, unknown>;
type Profile = {
  id: string;
  role: string;
  school_id: string | null;
  wing_id: string | null;
  student_id: string | null;
  staff_id: string | null;
};
type Summary = {
  student_count?: number;
  pending_fees?: number;
  collections?: Record<string, unknown>;
  expenses?: Record<string, unknown>;
  net_cash?: Record<string, unknown>;
  net_bank?: Record<string, unknown>;
  school_breakdown?: Row[];
  wing_breakdown?: Row[];
  class_pending?: Row[];
};
type DashboardData = {
  schools: Row[];
  wings: Row[];
  sections: Row[];
  students: Row[];
  staff: Row[];
  compensation: Row[];
  admissions: Row[];
  admissionDocuments: Row[];
  admissionPayments: Row[];
  payments: Row[];
  invoices: Row[];
  timetable: Row[];
  subjects: Row[];
  expenses: Row[];
  notifications: Row[];
  documents: Row[];
  feeStructures: Row[];
  feeBreakdowns: Row[];
  orders: Row[];
  wingEnrollments: Row[];
  attendance: Row[];
};

const emptyData: DashboardData = {
  schools: [], wings: [], sections: [], students: [], staff: [], compensation: [],
  admissions: [], admissionDocuments: [], admissionPayments: [], payments: [], invoices: [], timetable: [], subjects: [],
  expenses: [], notifications: [], documents: [], feeStructures: [],
  feeBreakdowns: [], orders: [], wingEnrollments: [], attendance: [],
};

const roleTitles: Record<string, string> = {
  student: "Student account",
  teacher: "Teacher workspace",
  school_admin: "School administration",
  superadmin: "PACB superadmin",
  wing_admin: "Program workspace",
  commerce_admin: "E-commerce dashboard",
  customer: "Customer account",
};

const SCHOOL_CLASS_OPTIONS = [
  "Ankur", "Sopan", "Kuhi", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
  "XI-SCIENCE", "XI-COMMERCE", "XI-ARTS", "XII-SCIENCE", "XII-COMMERCE", "XII-ARTS",
];
const SCHOOL_SECTION_OPTIONS = ["A", "B", "C", "D", "E"];
const SCHOOL_ADMIN_SECTION_TITLES: Record<string, string> = {
  dashboard: "Dashboard",
  applications: "Applications",
  students: "Students",
  "fee-payments": "Fee Payments",
  "teachers-staff": "Teachers and Staff",
  classes: "Classes",
  subjects: "Subjects",
  timetable: "Time Table",
};

function value(row: Row, key: string): string {
  const item = row[key];
  if (typeof item === "string") return item;
  if (typeof item === "number") return String(item);
  if (typeof item === "boolean") return String(item);
  return "";
}

function amount(input: unknown): number {
  const parsed = Number(input);
  return Number.isFinite(parsed) ? parsed : 0;
}

function objectValue(input: unknown): Record<string, unknown> {
  return typeof input === "object" && input !== null ? input as Record<string, unknown> : {};
}

function money(input: unknown): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount(input));
}

function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

function textDate(input: string): string {
  if (!input) return "—";
  const date = new Date(input);
  return Number.isNaN(date.getTime())
    ? input
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function ActionMessage({ children, error = false }: { children: string; error?: boolean }) {
  if (!children) return null;
  return (
    <p role={error ? "alert" : "status"} className={`mt-4 rounded-xl px-4 py-3 text-sm ${error ? "bg-red-50 text-red-800" : "bg-[#eef3eb] text-ink"}`}>
      {children}
    </p>
  );
}

function Panel({ title, children, description }: { title: string; children: React.ReactNode; description?: string }) {
  return (
    <section className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-ink">{title}</h2>
        {description && <p className="mt-1 text-sm leading-6 text-ink/60">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value: stat, icon: Icon }: { label: string; value: string; icon: typeof Users }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-5">
      <Icon className="text-leaf" size={21} aria-hidden="true" />
      <p className="mt-4 text-2xl font-bold text-ink">{stat}</p>
      <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-ink/55">{label}</p>
    </div>
  );
}

function Empty({ children = "Nothing to show yet." }: { children?: string }) {
  return <p className="rounded-xl bg-[#f7f8f4] px-4 py-5 text-sm text-ink/55">{children}</p>;
}

function FormInput({
  label,
  name,
  type = "text",
  required = true,
  placeholder,
  min,
  defaultValue,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  min?: string;
  defaultValue?: string;
}) {
  return (
    <label className="block text-sm font-semibold text-ink">
      {label}
      <input name={name} type={type} required={required} min={min} placeholder={placeholder} defaultValue={defaultValue}
        className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 text-sm outline-none focus:border-leaf" />
    </label>
  );
}

function FormSelect({
  label,
  name,
  options,
  required = true,
  defaultValue = "",
}: {
  label: string;
  name: string;
  options: Array<{ value: string; label: string }>;
  required?: boolean;
  defaultValue?: string;
}) {
  return (
    <label className="block text-sm font-semibold text-ink">
      {label}
      <select name={name} required={required} defaultValue={defaultValue}
        className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-leaf">
        <option value="" disabled>Select…</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

export function RoleDashboard({ profile, email }: { profile: Profile; email: string }) {
  const supabase = createSupabaseBrowserClient();
  const [allData, setAllData] = useState<DashboardData>(emptyData);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [admins, setAdmins] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const [selectedSection, setSelectedSection] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("");
  const [selectedWing, setSelectedWing] = useState(profile.wing_id ?? "");
  const [selectedSchoolId, setSelectedSchoolId] = useState("");
  const [superadminSection, setSuperadminSection] = useState("overview");
  const [schoolAdminSection, setSchoolAdminSection] = useState("dashboard");
  const [adminTimetableSection, setAdminTimetableSection] = useState("");
  const [summaryPeriod, setSummaryPeriod] = useState<"day" | "week" | "month" | "year">("month");
  const [studentSearch, setStudentSearch] = useState("");
  const [studentSort, setStudentSort] = useState<"name" | "school" | "class">("name");
  const [studentPage, setStudentPage] = useState(0);
  const [wingStudentOptions, setWingStudentOptions] = useState<Row[]>([]);

  const data = useMemo(() => {
    if (profile.role !== "superadmin" || !selectedSchoolId) return allData;

    const schoolRows = <T extends Row>(rows: T[]) => rows.filter((row) => value(row, "school_id") === selectedSchoolId);
    const sections = schoolRows(allData.sections);
    const sectionIds = new Set(sections.map((section) => value(section, "id")));
    const students = schoolRows(allData.students);
    const studentIds = new Set(students.map((student) => value(student, "id")));
    const admissions = schoolRows(allData.admissions);
    const admissionIds = new Set(admissions.map((admission) => value(admission, "id")));
    const staff = schoolRows(allData.staff);
    const staffIds = new Set(staff.map((person) => value(person, "id")));
    const feeStructures = schoolRows(allData.feeStructures);
    const feeStructureIds = new Set(feeStructures.map((fee) => value(fee, "id")));

    return {
      ...allData,
      sections,
      students,
      staff,
      compensation: allData.compensation.filter((item) => staffIds.has(value(item, "staff_id"))),
      admissions,
      admissionDocuments: allData.admissionDocuments.filter((document) => admissionIds.has(value(document, "admission_id"))),
      admissionPayments: schoolRows(allData.admissionPayments),
      payments: schoolRows(allData.payments),
      invoices: allData.invoices.filter((invoice) => studentIds.has(value(invoice, "student_id"))),
      timetable: schoolRows(allData.timetable).filter((slot) => sectionIds.has(value(slot, "class_section_id"))),
      subjects: schoolRows(allData.subjects).filter((subject) => sectionIds.has(value(subject, "class_section_id"))),
      expenses: schoolRows(allData.expenses),
      notifications: schoolRows(allData.notifications),
      documents: allData.documents.filter((document) => studentIds.has(value(document, "student_id"))),
      feeStructures,
      feeBreakdowns: allData.feeBreakdowns.filter((line) => feeStructureIds.has(value(line, "fee_structure_id"))),
      attendance: schoolRows(allData.attendance),
    };
  }, [allData, profile.role, selectedSchoolId]);

  const refresh = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      setMessage("Supabase is not configured.");
      setMessageIsError(true);
      return;
    }
    setLoading(true);
    setSummary(null);

    const requests: Array<[keyof DashboardData, PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>]> = [
      ["schools", supabase.from("schools").select("id, name").eq("active", true).order("name")],
      ["wings", supabase.from("wings").select("id, name, kind").eq("active", true).order("name")],
      ["sections", supabase.from("class_sections").select("id, school_id, class_name, section_name, active").order("class_name").limit(300)],
      ["students", supabase.from("students").select("id, user_id, student_code, full_name, phone, guardian_name, guardian_phone, school_id, class_section_id, roll_number, admission_year, status, created_at").order("full_name").limit(500)],
      ["staff", supabase.from("staff").select("id, user_id, school_id, wing_id, full_name, phone, email, designation, employment_type, approval_status, active").order("full_name").limit(500)],
      ["compensation", supabase.from("staff_compensation").select("staff_id, monthly_salary, effective_from").order("effective_from", { ascending: false }).limit(500)],
      ["admissions", supabase.from("admissions").select("id, school_id, applicant_name, date_of_birth, phone, guardian_name, guardian_phone, requested_class, requested_stream, father_name, mother_name, gender, aadhaar_last4, caste_category, email, address, pin_code, father_guardian_income, mother_guardian_income, transport_required, hostel_required, class_x_details, stream_subjects, status, created_at").order("created_at", { ascending: false }).limit(500)],
      ["admissionDocuments", supabase.from("admission_documents").select("id, admission_id, document_type, storage_path, created_at").order("created_at", { ascending: false }).limit(1000)],
      ["admissionPayments", supabase.from("admission_payments").select("id, admission_id, school_id, amount, method, reference_number, proof_path, status, created_at").order("created_at", { ascending: false }).limit(500)],
      ["payments", supabase.from("payments").select("id, student_id, invoice_id, school_id, amount, payment_type, method, reference_number, status, payment_date, submitted_by, created_at").order("created_at", { ascending: false }).limit(500)],
      ["invoices", supabase.from("student_invoices").select("id, student_id, fee_structure_id, fee_type, description, amount_due, due_date, status, created_at").order("due_date").limit(500)],
      ["timetable", supabase.from("timetable_slots").select("id, school_id, class_section_id, subject_id, teacher_id, weekday, period_number, starts_at, ends_at, room").order("weekday").order("period_number").limit(500)],
      ["subjects", supabase.from("subjects").select("id, school_id, class_section_id, name").order("name").limit(500)],
      ["expenses", supabase.from("expenses").select("id, school_id, wing_id, description, category, amount, method, expense_date, created_at").order("expense_date", { ascending: false }).limit(500)],
      ["notifications", supabase.from("school_notifications").select("id, school_id, title, body, audience, published, created_at").order("created_at", { ascending: false }).limit(100)],
      ["documents", supabase.from("student_documents").select("id, student_id, document_type, title, storage_path, created_at").order("created_at", { ascending: false }).limit(200)],
      ["feeStructures", supabase.from("fee_structures").select("id, school_id, wing_id, class_name, fee_name, fee_type, amount, academic_year, active").order("academic_year", { ascending: false }).limit(300)],
      ["feeBreakdowns", supabase.from("fee_breakdowns").select("id, fee_structure_id, label, amount, due_month, due_day").order("due_month").limit(500)],
      ["orders", supabase.from("ecommerce_orders").select("id, wing_id, customer_id, order_number, total_amount, payment_status, order_status, created_at").order("created_at", { ascending: false }).limit(500)],
      ["wingEnrollments", supabase.from("wing_enrollments").select("id, wing_id, student_id, status").limit(1000)],
      ["attendance", supabase.from("attendance").select("id, school_id, student_id, timetable_slot_id, attendance_date, status, marked_by").order("attendance_date", { ascending: false }).limit(500)],
    ];

    const results = await Promise.all(requests.map(async ([key, query]) => {
      const { data: rows, error } = await query;
      return { key, rows: (rows ?? []) as Row[], error: error?.message ?? null };
    }));
    const nextData = { ...emptyData };
    const errors: string[] = [];
    for (const result of results) {
      nextData[result.key] = result.rows;
      if (result.error) errors.push(result.error);
    }
    setAllData(nextData);
    if (errors.length) {
      setMessage(`Some records could not be loaded: ${errors[0]}`);
      setMessageIsError(true);
    }

    if (["superadmin", "school_admin"].includes(profile.role)) {
      const { data: summaryData, error: summaryError } = await supabase.rpc(
        "get_management_summary",
        {
          p_school_id: profile.role === "school_admin"
            ? profile.school_id
            : profile.role === "superadmin"
              ? selectedSchoolId || null
              : null,
        },
      );
      if (summaryError) {
        setMessage(summaryError.message);
        setMessageIsError(true);
      } else {
        setSummary(summaryData as Summary);
      }
    }
    if (profile.role === "superadmin") {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) {
        setMessage(sessionError.message);
        setMessageIsError(true);
      } else if (sessionData.session) {
        const response = await fetch("/api/management/admins", {
          headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
        });
        const result = await response.json();
        if (response.ok) setAdmins(result.admins as Row[]);
        else {
          setMessage(result.error ?? "Could not load administrator accounts.");
          setMessageIsError(true);
        }
      }
    }
    setLoading(false);
  }, [profile.role, profile.school_id, selectedSchoolId, supabase]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const client = supabase;
    if (!client || !selectedWing || !["superadmin", "wing_admin"].includes(profile.role)) {
      setWingStudentOptions([]);
      return;
    }

    let cancelled = false;
    async function loadWingStudents(client: NonNullable<typeof supabase>) {
      const { data: students, error } = await client.rpc("get_wing_student_options", {
        p_wing_id: selectedWing,
      });
      if (cancelled) return;
      if (error) {
        setWingStudentOptions([]);
        setMessage(`Could not load eligible students: ${error.message}`);
        setMessageIsError(true);
      } else {
        setWingStudentOptions((students ?? []) as Row[]);
      }
    }
    void loadWingStudents(client);
    return () => {
      cancelled = true;
    };
  }, [profile.role, selectedWing, supabase]);

  const staffById = useMemo(
    () => new Map(data.staff.map((staff) => [value(staff, "id"), staff])),
    [data.staff],
  );
  const classById = useMemo(
    () => new Map(data.sections.map((section) => [value(section, "id"), section])),
    [data.sections],
  );
  const subjectById = useMemo(
    () => new Map(data.subjects.map((subject) => [value(subject, "id"), subject])),
    [data.subjects],
  );
  const studentById = useMemo(
    () => new Map(data.students.map((student) => [value(student, "id"), student])),
    [data.students],
  );

  async function submitInsert(event: FormEvent<HTMLFormElement>, table: string, payload: (form: FormData) => Row) {
    event.preventDefault();
    if (!supabase) return;
    const formElement = event.currentTarget;
    setBusy(true);
    setMessage("");
    const { error } = await supabase.from(table).insert(payload(new FormData(formElement)));
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
    } else {
      setMessage("Saved successfully.");
      setMessageIsError(false);
      formElement.reset();
      await refresh();
    }
    setBusy(false);
  }

  async function submitUpdate(event: FormEvent<HTMLFormElement>, table: string, id: string, payload: (form: FormData) => Row) {
    event.preventDefault();
    if (!supabase) return;
    const formElement = event.currentTarget;
    setBusy(true);
    setMessage("");
    const { error } = await supabase.from(table).update(payload(new FormData(formElement))).eq("id", id);
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
    } else {
      setMessage("Updated successfully.");
      setMessageIsError(false);
      await refresh();
    }
    setBusy(false);
  }

  async function deleteRow(table: string, id: string) {
    if (!supabase || !window.confirm("Delete this record? This may be blocked if it has related records.")) return;
    setBusy(true);
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
    } else {
      setMessage("Record deleted.");
      setMessageIsError(false);
      await refresh();
    }
    setBusy(false);
  }

  async function apiAction(path: string, method: "POST" | "PATCH" | "DELETE", body?: Row) {
    if (!supabase) return false;
    setBusy(true);
    setMessage("");
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session) {
      setMessage(sessionError?.message ?? "Sign in again to continue.");
      setMessageIsError(true);
      setBusy(false);
      return false;
    }
    const response = await fetch(path, {
      method,
      headers: {
        Authorization: `Bearer ${sessionData.session.access_token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.error ?? "The request could not be completed.");
      setMessageIsError(true);
      setBusy(false);
      return false;
    }
    setMessage(result.message ?? "Saved successfully.");
    setMessageIsError(false);
    await refresh();
    setBusy(false);
    return true;
  }

  async function decidePayment(payment: Row, decision: "approved" | "declined") {
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.rpc("review_student_payment", {
      p_payment_id: value(payment, "id"),
      p_decision: decision,
      p_review_note: null,
    });
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
    } else {
      setMessage(`Payment ${decision}.`);
      setMessageIsError(false);
      await refresh();
    }
    setBusy(false);
  }

  async function decideAdmissionPayment(payment: Row, decision: "approved" | "declined") {
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    const { error } = await supabase.rpc("review_admission_payment", {
      p_payment_id: value(payment, "id"),
      p_decision: decision,
      p_review_note: null,
    });
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
    } else {
      setMessage(`Admission payment ${decision}.`);
      setMessageIsError(false);
      await refresh();
    }
    setBusy(false);
  }

  async function openAdmissionDocument(document: Row) {
    if (!supabase) return;
    const documentWindow = window.open("about:blank", "_blank");
    if (!documentWindow) {
      setMessage("Allow pop-ups to open this private document.");
      setMessageIsError(true);
      return;
    }
    documentWindow.opener = null;
    const { data: signedFile, error } = await supabase.storage
      .from("admission-files")
      .createSignedUrl(value(document, "storage_path"), 120);
    if (error || !signedFile?.signedUrl) {
      documentWindow.close();
      setMessage(error?.message ?? "Could not create a secure document link.");
      setMessageIsError(true);
      return;
    }
    documentWindow.location.href = signedFile.signedUrl;
  }

  async function decideAdmission(admission: Row, decision: "approved" | "declined", form?: HTMLFormElement) {
    if (decision === "approved" && form) {
      const fields = new FormData(form);
      const ok = await apiAction("/api/management/admissions", "POST", {
        admissionId: value(admission, "id"),
        classSectionId: String(fields.get("class_section_id") ?? ""),
        rollNumber: String(fields.get("roll_number") ?? ""),
        studentCode: String(fields.get("student_code") ?? ""),
      });
      if (ok) form.reset();
      return;
    }
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.from("admissions").update({
      status: decision,
      decided_by: profile.id,
      decided_at: new Date().toISOString(),
    }).eq("id", value(admission, "id")).eq("status", "pending");
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
    } else {
      setMessage("Application declined.");
      setMessageIsError(false);
      await refresh();
    }
    setBusy(false);
  }

  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const studentId = String(form.get("student_id") ?? "");
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.type !== "application/pdf") {
      setMessage("Choose a PDF document.");
      setMessageIsError(true);
      return;
    }
    setBusy(true);
    const storagePath = `${studentId}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const { error: uploadError } = await supabase.storage.from("student-files").upload(storagePath, file, {
      contentType: "application/pdf",
      upsert: false,
    });
    if (uploadError) {
      setMessage(uploadError.message);
      setMessageIsError(true);
      setBusy(false);
      return;
    }
    const { error: documentError } = await supabase.from("student_documents").insert({
      student_id: studentId,
      document_type: String(form.get("document_type") ?? "other"),
      title: String(form.get("title") ?? "").trim(),
      storage_path: storagePath,
      created_by: profile.id,
    });
    if (documentError) {
      const cleanup = await supabase.storage.from("student-files").remove([storagePath]);
      setMessage(cleanup.error
        ? `${documentError.message} The uploaded file could not be removed; contact support.`
        : documentError.message);
      setMessageIsError(true);
      setBusy(false);
      return;
    }
    formElement.reset();
    setMessage("Private student document uploaded.");
    setMessageIsError(false);
    await refresh();
    setBusy(false);
  }

  async function downloadDocument(document: Row) {
    if (!supabase) return;
    const { data: signed, error } = await supabase.storage
      .from("student-files")
      .createSignedUrl(value(document, "storage_path"), 60);
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
      return;
    }
    window.open(signed.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function submitAttendance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !selectedSection || !selectedSlot) {
      setMessage("Choose the class, section, and period first.");
      setMessageIsError(true);
      return;
    }
    const form = new FormData(event.currentTarget);
    const studentId = String(form.get("student_id") ?? "");
    const attendanceStatus = String(form.get("status") ?? "");
    const { error: authError, data: userData } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      setMessage(authError?.message ?? "Sign in again to continue.");
      setMessageIsError(true);
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("attendance").upsert({
      student_id: studentId,
      school_id: profile.school_id,
      timetable_slot_id: selectedSlot,
      attendance_date: new Date().toISOString().slice(0, 10),
      status: attendanceStatus,
      marked_by: userData.user.id,
    }, { onConflict: "student_id,timetable_slot_id,attendance_date" });
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
    } else {
      setMessage("Attendance saved.");
      setMessageIsError(false);
      await refresh();
    }
    setBusy(false);
  }

  async function submitStudentPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !profile.student_id || !profile.school_id) return;
    const form = new FormData(event.currentTarget);
    const invoice = data.invoices.find((item) => value(item, "id") === String(form.get("invoice_id") ?? ""));
    if (!invoice) {
      setMessage("Choose a valid fee invoice.");
      setMessageIsError(true);
      return;
    }
    const feeStructure = data.feeStructures.find((fee) => value(fee, "id") === value(invoice, "fee_structure_id"));
    setBusy(true);
    const { error } = await supabase.from("payments").insert({
      student_id: profile.student_id,
      invoice_id: value(invoice, "id"),
      school_id: profile.school_id,
      amount: amount(form.get("amount")),
      payment_type: ["admission", "monthly", "yearly", "exam"].includes(value(invoice, "fee_type"))
        ? value(invoice, "fee_type")
        : ["admission", "monthly", "yearly", "exam"].includes(value(feeStructure ?? {}, "fee_type"))
          ? value(feeStructure ?? {}, "fee_type")
        : "other",
      method: String(form.get("method") ?? "cash"),
      reference_number: String(form.get("reference_number") ?? "").trim() || null,
      submitted_by: profile.id,
      status: "pending",
    });
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
    } else {
      setMessage("Payment submitted for school-admin review.");
      setMessageIsError(false);
      await refresh();
    }
    setBusy(false);
  }

  const isSchoolAdmin = profile.role === "school_admin";
  const isSuperadmin = profile.role === "superadmin";
  const isSchoolManager = isSchoolAdmin || isSuperadmin;
  const adminSectionVisible = (superadminPage: string, schoolAdminPage: string) => (
    isSuperadmin
      ? superadminSection === superadminPage
      : isSchoolAdmin
        ? schoolAdminSection === schoolAdminPage
        : true
  );
  const schoolsById = new Map(data.schools.map((school) => [value(school, "id"), value(school, "name")]));
  const sectionName = (id: string) => {
    const section = classById.get(id);
    return section ? `${value(section, "class_name")} · ${value(section, "section_name")}` : "Class";
  };
  const matchingStudents = data.students
    .filter((student) => {
      const schoolName = schoolsById.get(value(student, "school_id")) ?? "";
      const search = studentSearch.trim().toLowerCase();
      return !search || [
        value(student, "full_name"),
        value(student, "student_code"),
        value(student, "phone"),
        value(student, "guardian_name"),
        value(student, "roll_number"),
        schoolName,
        sectionName(value(student, "class_section_id")),
      ].some((field) => field.toLowerCase().includes(search));
    })
    .sort((left, right) => {
      const leftKey = studentSort === "school"
        ? schoolsById.get(value(left, "school_id")) ?? ""
        : studentSort === "class"
          ? sectionName(value(left, "class_section_id"))
          : value(left, "full_name");
      const rightKey = studentSort === "school"
        ? schoolsById.get(value(right, "school_id")) ?? ""
        : studentSort === "class"
          ? sectionName(value(right, "class_section_id"))
          : value(right, "full_name");
      return leftKey.localeCompare(rightKey);
    });
  const studentPageSize = 10;
  const studentPageCount = Math.max(1, Math.ceil(matchingStudents.length / studentPageSize));
  const pageStudents = matchingStudents.slice(studentPage * studentPageSize, (studentPage + 1) * studentPageSize);
  const visibleInvoices = isSchoolManager
    ? data.invoices
    : data.invoices.filter((invoice) => value(invoice, "student_id") === profile.student_id);
  const pendingPayments = data.payments.filter((payment) => value(payment, "status") === "pending");
  const reviewablePayments = pendingPayments.filter((payment) => isSuperadmin || value(payment, "method") === "cash");
  const visibleAdmissions = data.admissions;
  const admissionsById = new Map(data.admissions.map((admission) => [value(admission, "id"), admission]));
  const pendingAdmissionPayments = data.admissionPayments.filter((payment) => value(payment, "status") === "pending");
  const outstandingBalance = (invoice: Row) => Math.max(
    0,
    amount(invoice.amount_due) - data.payments
      .filter((payment) => value(payment, "invoice_id") === value(invoice, "id") && value(payment, "status") === "approved")
      .reduce((sum, payment) => sum + amount(payment.amount), 0),
  );
  const ownTeacherSlots = data.timetable.filter((slot) => value(slot, "teacher_id") === profile.staff_id);
  const classRoster = data.students.filter((student) => value(student, "class_section_id") === selectedSection);
  const currentPeriod = (
    name: "collections" | "expenses" | "net_cash" | "net_bank",
  ) => summary?.[name] ?? {};
  const downloadAdmissionForm = (admission: Row) => {
    const applicationFields: Array<[string, string]> = [
      ["Applicant name", value(admission, "applicant_name")],
      ["Requested class", value(admission, "requested_class")],
      ["Requested stream", value(admission, "requested_stream") || "—"],
      ["Date of birth", textDate(value(admission, "date_of_birth"))],
      ["Gender", value(admission, "gender")],
      ["Phone", value(admission, "phone")],
      ["Email", value(admission, "email") || "—"],
      ["Father", value(admission, "father_name")],
      ["Mother", value(admission, "mother_name")],
      ["Guardian", value(admission, "guardian_name")],
      ["Address", value(admission, "address")],
      ["PIN code", value(admission, "pin_code")],
      ["Caste category", value(admission, "caste_category")],
      ["Application status", value(admission, "status")],
      ["Submitted", textDate(value(admission, "created_at"))],
    ];
    const rows = applicationFields.map(([label, item]) =>
      `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(item || "—")}</td></tr>`,
    ).join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>PACB admission application</title><style>body{font:14px Arial,sans-serif;color:#17231b;margin:36px}h1{font-size:22px}p{color:#5f6e63}table{border-collapse:collapse;width:100%;margin-top:24px}th,td{border:1px solid #d6ded7;padding:10px;text-align:left;vertical-align:top}th{width:30%;background:#f3f6f3}@media print{body{margin:18mm}}</style></head><body><h1>Prayas Adhyayan Chakra</h1><p>Admission application record · ${escapeHtml(value(admission, "school_id"))}</p><table>${rows}</table><p>Private school record. Handle in accordance with PACB privacy procedures.</p></body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `PACB-application-${value(admission, "id").replace(/[^a-zA-Z0-9_-]/g, "") || "record"}.html`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const schoolAdminSections = data.sections.filter((section) => isSuperadmin || value(section, "school_id") === profile.school_id);
  const selectedTimetableSection = schoolAdminSections.find((section) => value(section, "id") === adminTimetableSection) ?? schoolAdminSections[0];
  const timetableDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const timetablePeriods = Array.from(new Set(data.timetable
    .filter((slot) => !selectedTimetableSection || value(slot, "class_section_id") === value(selectedTimetableSection, "id"))
    .map((slot) => Number(slot.period_number))))
    .sort((left, right) => left - right);
  const schoolFinanceRows = (summary?.school_breakdown ?? []).map((school) => ({
    id: value(school, "school_id"),
    name: value(school, "school_name"),
    collections: amount(objectValue(school.collections)[summaryPeriod]),
    expenses: amount(objectValue(school.expenses)[summaryPeriod]),
  }));
  const maxSchoolFinanceAmount = Math.max(
    1,
    ...schoolFinanceRows.flatMap((school) => [school.collections, school.expenses]),
  );
  const programWings = data.wings.filter((wing) => value(wing, "kind") === "program");
  const selectedWingEnrollments = data.wingEnrollments.filter(
    (enrollment) => value(enrollment, "wing_id") === selectedWing,
  );
  const enrolledStudentIds = new Set(selectedWingEnrollments.map((enrollment) => value(enrollment, "student_id")));
  const availableWingStudents = wingStudentOptions.filter(
    (student) => !enrolledStudentIds.has(value(student, "student_id")),
  );
  const wingStudentById = new Map(
    wingStudentOptions.map((student) => [value(student, "student_id"), student]),
  );

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
      return;
    }
    window.location.assign("/");
  }

  return (
    <main className="min-h-screen bg-[#f1f3eb]">
      {!isSuperadmin && !isSchoolAdmin && <header className="border-b border-ink/10 bg-white">
        <div className={`mx-auto flex items-center justify-between gap-4 px-5 py-4 lg:px-8 ${isSuperadmin ? "max-w-none" : "max-w-7xl"}`}>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#e9eee5] p-2 text-leaf"><ShieldCheck size={23} aria-hidden="true" /></div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[.15em] text-leaf">{roleTitles[profile.role] ?? "PACB account"}</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">{email}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {profile.role === "superadmin" || profile.role === "school_admin" || profile.role === "wing_admin" || profile.role === "commerce_admin" ? (
              <Link href="/admin" className="hidden text-sm font-bold text-leaf hover:underline sm:block">News administration</Link>
            ) : null}
            <Link href="/" className="hidden text-sm font-bold text-ink/60 hover:text-ink sm:block">Public site</Link>
            <button onClick={signOut} className="inline-flex items-center gap-2 text-sm font-bold text-ink/65 hover:text-ink">
              <LogOut size={16} aria-hidden="true" /><span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>}

      <div className={isSuperadmin || isSchoolAdmin ? "w-full" : "mx-auto max-w-7xl px-5 py-8 sm:py-10 lg:px-8"}>
        {!isSuperadmin && !isSchoolAdmin && (
          <>
            <Link href="/" className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-leaf hover:underline">
              <ArrowLeft size={15} aria-hidden="true" /> PACB public website
            </Link>
            <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{roleTitles[profile.role] ?? "PACB portal"}</h1>
            <p className="mt-2 text-sm leading-6 text-ink/60">
              {profile.school_id ? schoolsById.get(profile.school_id) ?? profile.school_id : profile.wing_id ? profile.wing_id : "Prayas Adhyayan Chakra"}
            </p>
          </>
        )}
        <div className={isSuperadmin ? "min-h-screen lg:grid lg:grid-cols-[280px_minmax(0,1fr)]" : isSchoolAdmin ? "min-h-screen lg:grid lg:grid-cols-[264px_minmax(0,1fr)]" : ""}>
          {isSuperadmin && (
            <aside className="border-b border-white/10 bg-[#102d26] text-white lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r lg:border-[#dbe5dd]">
              <div className="flex h-full flex-col px-4 py-5 sm:px-5 lg:px-6 lg:py-7">
                <div className="mb-7 hidden items-center gap-3 lg:flex">
                  <span className="rounded-2xl bg-[#d9eee0] p-3 text-[#17382f] shadow-lg shadow-black/10"><ShieldCheck size={21} /></span>
                  <div><p className="text-sm font-bold tracking-[.08em]">PACB CONTROL</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[.2em] text-white/45">Superadmin workspace</p></div>
                </div>
                <p className="mb-3 hidden px-3 text-[10px] font-bold uppercase tracking-[.2em] text-white/40 lg:block">Workspace</p>
                <nav aria-label="Superadmin sections" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
                  {[
                    { id: "overview", label: "Overview & finance", icon: LayoutDashboard },
                    { id: "students", label: "Students", icon: GraduationCap },
                    { id: "admissions", label: "Admissions & payments", icon: ClipboardList },
                    { id: "schools", label: "School operations", icon: Building2 },
                    { id: "accounts", label: "Admins & fee setup", icon: Users },
                    { id: "programs", label: "Wings & commerce", icon: Network },
                  ].map(({ id, label, icon: Icon }) => (
                    <button key={id} type="button" onClick={() => setSuperadminSection(id)} aria-current={superadminSection === id ? "page" : undefined}
                      className={`group flex shrink-0 items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm font-semibold transition ${superadminSection === id ? "border-white/20 bg-[#d9eee0] text-[#17382f] shadow-lg shadow-black/10" : "border-transparent text-white/65 hover:border-white/10 hover:bg-white/[.07] hover:text-white"}`}>
                      <Icon size={18} aria-hidden="true" /><span>{label}</span>
                    </button>
                  ))}
                </nav>
                <div className="mt-auto hidden border-t border-white/10 pt-5 lg:block">
                  <div className="mb-3 rounded-2xl border border-white/10 bg-white/[.04] px-3.5 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-[.16em] text-white/40">Signed in as</p>
                    <p className="mt-1 truncate text-xs font-medium text-white/80">{email}</p>
                  </div>
                  <Link href="/" className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium text-white/60 transition hover:bg-white/10 hover:text-white">
                    <ArrowLeft size={16} /> Return to public site
                  </Link>
                </div>
              </div>
            </aside>
          )}
          {isSchoolAdmin && (
            <aside className="border-b border-black/10 bg-[#151515] text-white lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r lg:border-black/10">
              <div className="flex h-full flex-col px-4 py-5 sm:px-5 lg:px-6 lg:py-7">
                <div className="mb-7 hidden items-center gap-3 lg:flex">
                  <span className="rounded-2xl bg-red-600 p-3 text-white shadow-lg shadow-red-950/30"><Building2 size={21} /></span>
                  <div>
                    <p className="text-sm font-bold tracking-[.08em]">PACB SCHOOL</p>
                    <p className="mt-1 text-[10px] font-semibold uppercase tracking-[.2em] text-white/45">Admin workspace</p>
                  </div>
                </div>
                <p className="mb-3 hidden px-3 text-[10px] font-bold uppercase tracking-[.2em] text-white/40 lg:block">School management</p>
                <nav aria-label="School admin sections" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
                  {[
                    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
                    { id: "applications", label: "Applications", icon: ClipboardList },
                    { id: "students", label: "Students", icon: GraduationCap },
                    { id: "fee-payments", label: "Fee Payments", icon: Banknote },
                    { id: "teachers-staff", label: "Teachers and Staff", icon: Users },
                    { id: "classes", label: "Classes", icon: BookOpen },
                    { id: "subjects", label: "Subjects", icon: ClipboardCheck },
                    { id: "timetable", label: "Time Table", icon: CalendarDays },
                  ].map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSchoolAdminSection(id)}
                      aria-current={schoolAdminSection === id ? "page" : undefined}
                      className={`flex shrink-0 items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm font-semibold transition ${schoolAdminSection === id ? "border-red-500 bg-red-600 text-white shadow-lg shadow-red-950/25" : "border-transparent text-white/65 hover:border-white/10 hover:bg-white/[.07] hover:text-white"}`}
                    >
                      <Icon size={18} aria-hidden="true" /><span>{label}</span>
                    </button>
                  ))}
                </nav>
                <div className="mt-auto hidden border-t border-white/10 pt-5 lg:block">
                  <div className="mb-3 rounded-2xl border border-white/10 bg-white/[.04] px-3.5 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-[.16em] text-white/40">Assigned school</p>
                    <p className="mt-1 text-xs font-medium text-white/80">{profile.school_id ? schoolsById.get(profile.school_id) ?? profile.school_id : "No school assigned"}</p>
                    <p className="mt-2 truncate text-[11px] text-white/50">{email}</p>
                  </div>
                  <Link href="/" className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium text-white/60 transition hover:bg-white/10 hover:text-white">
                    <ArrowLeft size={16} aria-hidden="true" /> Return to public site
                  </Link>
                </div>
              </div>
            </aside>
          )}
          <section className={isSuperadmin || isSchoolAdmin ? "min-w-0 bg-[#f4f6f3] px-4 py-6 sm:px-7 lg:px-9 lg:py-8 xl:px-12" : ""}>
            {isSchoolAdmin && (
              <>
                <div className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e1e8e2] bg-white px-4 py-3.5 shadow-sm sm:px-5">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-red-50 p-2.5 text-red-600"><Building2 size={19} aria-hidden="true" /></div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[.12em] text-[#414141]">School operations</p>
                      <p className="mt-0.5 text-xs text-[#829087]">{profile.school_id ? schoolsById.get(profile.school_id) ?? profile.school_id : "School not assigned"} · {email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link href="/admin" className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#52645a] transition hover:bg-[#f1f6f2]">
                      <Newspaper size={16} aria-hidden="true" /><span className="hidden sm:inline">News</span>
                    </Link>
                    <button onClick={signOut} className="inline-flex items-center gap-2 rounded-xl border border-[#e5e9e5] px-3 py-2 text-sm font-semibold text-[#52645a] transition hover:border-[#cbd8ce] hover:bg-[#f8faf8]">
                      <LogOut size={16} aria-hidden="true" /><span className="hidden sm:inline">Sign out</span>
                    </button>
                  </div>
                </div>
                <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[#dfe5df] pb-5">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[.18em] text-red-600">School management</p>
                    <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl">
                      {SCHOOL_ADMIN_SECTION_TITLES[schoolAdminSection] ?? "School management"}
                    </h1>
                    <p className="mt-2 text-sm text-[#6c7e73]">Records and actions are limited to your assigned school.</p>
                  </div>
                  <span className="rounded-full border border-red-100 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
                    {profile.school_id ? schoolsById.get(profile.school_id) ?? profile.school_id : "School access required"}
                  </span>
                </div>
              </>
            )}
            {isSuperadmin && (
              <>
              <div className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e1e8e2] bg-white px-4 py-3.5 shadow-sm sm:px-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-[#edf5ef] p-2.5 text-[#287252]"><ShieldCheck size={19} aria-hidden="true" /></div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[.12em] text-[#426650]">PACB management console</p>
                    <p className="mt-0.5 text-xs text-[#829087]">Organization-wide administrator access</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2">
                    <span className="sr-only">Filter by school</span>
                    <select
                      aria-label="Filter dashboard by school"
                      value={selectedSchoolId}
                      onChange={(event) => {
                        setSelectedSchoolId(event.target.value);
                        setStudentPage(0);
                      }}
                      className="max-w-[190px] rounded-xl border border-[#dbe5dd] bg-white px-3 py-2 text-sm font-semibold text-[#29483a] outline-none transition focus:border-[#56836b] focus:ring-2 focus:ring-[#56836b]/15"
                    >
                      <option value="">All Schools</option>
                      {data.schools.map((school) => (
                        <option key={value(school, "id")} value={value(school, "id")}>{value(school, "name")}</option>
                      ))}
                    </select>
                  </label>
                  <Link href="/" aria-label="Return to public site" className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#52645a] transition hover:bg-[#f1f6f2]">
                    <ArrowLeft size={16} aria-hidden="true" /><span className="hidden sm:inline">Public site</span>
                  </Link>
                  <Link href="/admin" className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#426650] transition hover:bg-[#f1f6f2]">
                    <Newspaper size={16} aria-hidden="true" /><span className="hidden sm:inline">News</span>
                  </Link>
                  <button onClick={signOut} className="inline-flex items-center gap-2 rounded-xl border border-[#e5e9e5] px-3 py-2 text-sm font-semibold text-[#52645a] transition hover:border-[#cbd8ce] hover:bg-[#f8faf8]">
                    <LogOut size={16} aria-hidden="true" /><span className="hidden sm:inline">Sign out</span>
                  </button>
                </div>
              </div>
              <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[#dfe5df] pb-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.18em] text-[#56836b]">Organization management</p>
                  <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#17382f] sm:text-4xl">
                    {{ overview: "Overview & finance", students: "Students", admissions: "Admissions & payments", schools: "School operations", accounts: "Admins & fee setup", programs: "Wings & commerce" }[superadminSection]}
                  </h1>
                  <p className="mt-2 text-sm text-[#6c7e73]">
                    {selectedSchoolId ? schoolsById.get(selectedSchoolId) ?? "Selected school" : "All schools"}
                    {" · "}wing and commerce activity remains separately scoped
                  </p>
                </div>
                <div className="flex items-center gap-2 rounded-full border border-[#dbe5dd] bg-white px-3.5 py-2 text-xs font-semibold text-[#426650] shadow-sm">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" /> Secure administrator session
                </div>
              </div>
              </>
            )}
        <ActionMessage error={messageIsError}>{message}</ActionMessage>
        {loading ? (
          <p className="mt-10 text-sm text-ink/60">Loading your authorized records…</p>
        ) : (
          <div className="mt-7 space-y-6">
            {profile.role === "student" && (
              <>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <Stat label="Student ID" value={value(data.students[0] ?? {}, "student_code") || "—"} icon={GraduationCap} />
                  <Stat label="Class / section" value={sectionName(value(data.students[0] ?? {}, "class_section_id"))} icon={BookOpen} />
                  <Stat label="Pending fees" value={money(visibleInvoices.filter((invoice) => ["pending", "partial"].includes(value(invoice, "status"))).reduce((sum, invoice) => sum + outstandingBalance(invoice), 0))} icon={CircleDollarSign} />
                  <Stat label="Payments" value={String(data.payments.length)} icon={Banknote} />
                </div>
                <div className="grid gap-6 lg:grid-cols-2">
                  <Panel title="Student details">
                    {data.students[0] ? (
                      <dl className="grid grid-cols-2 gap-4 text-sm">
                        <div><dt className="text-ink/50">Name</dt><dd className="mt-1 font-semibold text-ink">{value(data.students[0], "full_name")}</dd></div>
                        <div><dt className="text-ink/50">Roll number</dt><dd className="mt-1 font-semibold text-ink">{value(data.students[0], "roll_number")}</dd></div>
                        <div><dt className="text-ink/50">Guardian</dt><dd className="mt-1 font-semibold text-ink">{value(data.students[0], "guardian_name")}</dd></div>
                        <div><dt className="text-ink/50">Contact</dt><dd className="mt-1 font-semibold text-ink">{value(data.students[0], "guardian_phone")}</dd></div>
                      </dl>
                    ) : <Empty>Student profile has not been linked yet.</Empty>}
                  </Panel>
                  <Panel title="Request a fee payment review" description="Cash, bank, UPI, and card payments are recorded as pending until the school reviews them.">
                    <form onSubmit={submitStudentPayment} className="grid gap-3 sm:grid-cols-2">
                      <FormSelect label="Fee invoice" name="invoice_id" options={visibleInvoices.filter((invoice) => ["pending", "partial"].includes(value(invoice, "status")) && outstandingBalance(invoice) > 0).map((invoice) => ({ value: value(invoice, "id"), label: `${value(invoice, "description")} · ${money(outstandingBalance(invoice))}` }))} />
                      <FormInput label="Amount (₹)" name="amount" type="number" min="1" />
                      <FormSelect label="Payment method" name="method" options={["cash", "bank", "upi", "card"].map((item) => ({ value: item, label: item.toUpperCase() }))} />
                      <FormInput label="Reference / receipt number" name="reference_number" required={false} />
                      <button disabled={busy} className="rounded-full bg-ink px-5 py-3 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2">Submit for review</button>
                    </form>
                  </Panel>
                  <Panel title="Previous payments">
                    {data.payments.length ? <div className="space-y-3">{data.payments.map((payment) => (
                      <div key={value(payment, "id")} className="flex items-center justify-between gap-3 border-b border-ink/10 pb-3 text-sm">
                        <div><p className="font-semibold text-ink">{value(payment, "payment_type")} · {value(payment, "method")}</p><p className="mt-1 text-xs text-ink/50">{textDate(value(payment, "payment_date"))} · {value(payment, "status")}</p></div>
                        <strong>{money(payment.amount)}</strong>
                      </div>
                    ))}</div> : <Empty>No payment records yet.</Empty>}
                  </Panel>
                  <Panel title="Upcoming payments">
                    {visibleInvoices.filter((invoice) => ["pending", "partial"].includes(value(invoice, "status"))).length ? (
                      <div className="space-y-3">{visibleInvoices.filter((invoice) => ["pending", "partial"].includes(value(invoice, "status"))).map((invoice) => (
                        <div key={value(invoice, "id")} className="flex items-center justify-between gap-3 border-b border-ink/10 pb-3 text-sm">
                          <div><p className="font-semibold text-ink">{value(invoice, "description")}</p><p className="mt-1 text-xs text-ink/50">Due {textDate(value(invoice, "due_date"))}</p></div>
                          <strong>{money(outstandingBalance(invoice))}</strong>
                        </div>
                      ))}</div>
                    ) : <Empty>No upcoming fee invoices.</Empty>}
                  </Panel>
                </div>
                <div className="grid gap-6 lg:grid-cols-2">
                  <Panel title="Weekly timetable">
                    {data.timetable.length ? <div className="space-y-3">{data.timetable.map((slot) => (
                      <div key={value(slot, "id")} className="rounded-xl bg-[#f7f8f4] p-3 text-sm">
                        <strong className="text-leaf">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][Number(slot.weekday) - 1] ?? "Day"} · Period {value(slot, "period_number")}</strong>
                        <p className="mt-1 text-ink">{value(subjectById.get(value(slot, "subject_id")) ?? {}, "name")} · {value(slot, "starts_at")}–{value(slot, "ends_at")}</p>
                        <p className="text-xs text-ink/55">{value(staffById.get(value(slot, "teacher_id")) ?? {}, "full_name")} {value(slot, "room") ? `· ${value(slot, "room")}` : ""}</p>
                      </div>
                    ))}</div> : <Empty>Timetable has not been published yet.</Empty>}
                  </Panel>
                  <Panel title="Admit cards & marksheets" description="Documents are private and available only to your signed-in account.">
                    {data.documents.length ? <div className="space-y-3">{data.documents.map((document) => (
                      <div key={value(document, "id")} className="flex items-center justify-between gap-3 rounded-xl bg-[#f7f8f4] p-3">
                        <div><p className="font-semibold text-ink">{value(document, "title")}</p><p className="text-xs text-ink/55">{value(document, "document_type").replace("_", " ")}</p></div>
                        <button onClick={() => void downloadDocument(document)} className="inline-flex items-center gap-2 text-sm font-bold text-leaf"><Download size={16} /> Download</button>
                      </div>
                    ))}</div> : <Empty>No documents have been added to your account.</Empty>}
                  </Panel>
                </div>
                <Panel title="School notifications">
                  {data.notifications.length ? <div className="space-y-3">{data.notifications.map((notice) => (
                    <article key={value(notice, "id")} className="border-b border-ink/10 pb-3">
                      <h3 className="font-bold text-ink">{value(notice, "title")}</h3>
                      <p className="mt-1 text-sm leading-6 text-ink/65">{value(notice, "body")}</p>
                    </article>
                  ))}</div> : <Empty>No school notifications have been posted.</Empty>}
                </Panel>
              </>
            )}

            {profile.role === "teacher" && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Stat label="Assigned periods this week" value={String(ownTeacherSlots.length)} icon={CalendarDays} />
                  <Stat label="Class sections" value={String(new Set(ownTeacherSlots.map((slot) => value(slot, "class_section_id"))).size)} icon={Users} />
                </div>
                <Panel title="Weekly, period-wise timetable">
                  {data.timetable.length ? (
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{ownTeacherSlots.map((slot) => (
                      <button type="button" key={value(slot, "id")} onClick={() => {
                        setSelectedSlot(value(slot, "id"));
                        setSelectedSection(value(slot, "class_section_id"));
                      }} className={`rounded-2xl border p-4 text-left ${selectedSlot === value(slot, "id") ? "border-leaf bg-[#eef3eb]" : "border-ink/10 bg-[#f7f8f4]"}`}>
                        <p className="text-xs font-bold uppercase tracking-wide text-leaf">{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][Number(slot.weekday) - 1] ?? "Day"} · Period {value(slot, "period_number")}</p>
                        <p className="mt-2 font-bold text-ink">{value(subjectById.get(value(slot, "subject_id")) ?? {}, "name")}</p>
                        <p className="mt-1 text-sm text-ink/65">{sectionName(value(slot, "class_section_id"))}</p>
                        <p className="mt-1 text-xs text-ink/50">{value(slot, "starts_at")}–{value(slot, "ends_at")} {value(slot, "room") ? `· ${value(slot, "room")}` : ""}</p>
                      </button>
                    ))}</div>
                  ) : <Empty>Your weekly timetable has not been assigned.</Empty>}
                </Panel>
                <Panel title="Take attendance" description="Choose one of your timetable periods, load its class roster, then mark the attendance status.">
                  <div className="mt-4 flex flex-wrap gap-3">
                    <select value={selectedSection} onChange={(event) => setSelectedSection(event.target.value)} className="rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm">
                      <option value="">Select class section</option>
                      {data.sections.filter((section) => value(section, "school_id") === profile.school_id).map((section) => <option key={value(section, "id")} value={value(section, "id")}>{sectionName(value(section, "id"))}</option>)}
                    </select>
                    <select value={selectedSlot} onChange={(event) => setSelectedSlot(event.target.value)} className="rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm">
                      <option value="">Select period</option>
                      {data.timetable.filter((slot) => !selectedSection || value(slot, "class_section_id") === selectedSection).map((slot) => <option key={value(slot, "id")} value={value(slot, "id")}>P{value(slot, "period_number")} · {value(subjectById.get(value(slot, "subject_id")) ?? {}, "name")}</option>)}
                    </select>
                  </div>
                  {selectedSection && classRoster.length ? (
                    <div className="mt-5 divide-y divide-ink/10">{classRoster.map((student) => (
                      <form key={value(student, "id")} onSubmit={submitAttendance} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div><p className="font-semibold text-ink">{value(student, "full_name")}</p><p className="text-xs text-ink/50">Roll {value(student, "roll_number")}</p></div>
                        <input type="hidden" name="student_id" value={value(student, "id")} />
                        <div className="flex items-center gap-2">
                          <select name="status" className="rounded-lg border border-ink/15 bg-white px-2 py-2 text-sm">
                            {["present", "absent", "late", "excused"].map((status) => <option key={status} value={status}>{status}</option>)}
                          </select>
                          <button disabled={busy} className="rounded-full bg-ink px-4 py-2 text-xs font-bold text-white">Save</button>
                        </div>
                      </form>
                    ))}</div>
                  ) : <Empty>Select a class section to load its roster.</Empty>}
                </Panel>
              </>
            )}

            {isSchoolManager && (
              <>
                {adminSectionVisible("overview", "dashboard") && (
                  <>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <Stat label="Active students" value={String(summary?.student_count ?? data.students.length)} icon={GraduationCap} />
                  <Stat label="Pending fees" value={money(summary?.pending_fees)} icon={CircleDollarSign} />
                  <Stat label="Cash collected today" value={money((currentPeriod("collections").cash_by_period as Record<string, unknown> | undefined)?.day)} icon={Banknote} />
                  <Stat label="Bank / digital today" value={money((currentPeriod("collections").bank_by_period as Record<string, unknown> | undefined)?.day)} icon={Landmark} />
                </div>
                {isSuperadmin && (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <Stat label="Fees collected this year" value={money(currentPeriod("collections").year)} icon={Banknote} />
                    <Stat label="Expenses this year" value={money(currentPeriod("expenses").year)} icon={CircleDollarSign} />
                    <Stat label="Net cash this year" value={money(currentPeriod("net_cash").year)} icon={WalletCards} />
                    <Stat label="Net bank this year" value={money(currentPeriod("net_bank").year)} icon={Landmark} />
                  </div>
                )}
                {isSuperadmin && (
                  <Panel title="School collections vs expenses" description="Verified student payments compared with recorded expenses for the selected period.">
                    <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Finance chart period">
                      {([
                        ["day", "Today"],
                        ["week", "This week"],
                        ["month", "This month"],
                        ["year", "This year"],
                      ] as const).map(([period, label]) => (
                        <button
                          key={period}
                          type="button"
                          aria-pressed={summaryPeriod === period}
                          onClick={() => setSummaryPeriod(period)}
                          className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${summaryPeriod === period ? "bg-[#17382f] text-white" : "bg-[#f1f5f1] text-[#52645a] hover:bg-[#e6eee8]"}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    {schoolFinanceRows.length ? (
                      <div className="space-y-5">
                        {schoolFinanceRows.map((school) => (
                          <div key={school.id}>
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                              <span className="font-bold text-ink">{school.name}</span>
                              <span className="text-xs text-ink/60">Collected {money(school.collections)} · Expenses {money(school.expenses)}</span>
                            </div>
                            <div className="space-y-2" aria-label={`${school.name} finance comparison`}>
                              <div className="h-2.5 overflow-hidden rounded-full bg-[#edf1ed]" title={`Collections: ${money(school.collections)}`}>
                                <div className="h-full rounded-full bg-[#287252] transition-[width]" style={{ width: `${(school.collections / maxSchoolFinanceAmount) * 100}%` }} />
                              </div>
                              <div className="h-2.5 overflow-hidden rounded-full bg-[#edf1ed]" title={`Expenses: ${money(school.expenses)}`}>
                                <div className="h-full rounded-full bg-[#cf5a52] transition-[width]" style={{ width: `${(school.expenses / maxSchoolFinanceAmount) * 100}%` }} />
                              </div>
                            </div>
                          </div>
                        ))}
                        <div className="flex flex-wrap gap-4 border-t border-ink/10 pt-4 text-xs font-semibold text-ink/65">
                          <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#287252]" /> Collections</span>
                          <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#cf5a52]" /> Expenses</span>
                        </div>
                      </div>
                    ) : <Empty>School comparison will appear when finance records are available.</Empty>}
                  </Panel>
                )}
                {isSuperadmin && (
                  <Panel title="School-wise overview" description="Year-to-date counts and finance summaries across the PACB school network.">
                    {summary?.school_breakdown?.length ? (
                      <div className="grid gap-3 md:grid-cols-3">                      {summary.school_breakdown.map((school) => {
                        const collections = objectValue(school.collections);
                        const expenses = objectValue(school.expenses);
                        const cashNet = objectValue(school.net_cash);
                        const bankNet = objectValue(school.net_bank);
                        return (
                          <div key={value(school, "school_id")} className="rounded-2xl bg-[#f7f8f4] p-4">
                            <h3 className="font-bold text-ink">{value(school, "school_name")}</h3>
                            <p className="mt-2 text-sm text-ink/65">Students: <strong>{value(school, "students")}</strong> · Pending fees: <strong>{money(school.pending_fees)}</strong></p>
                            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                              {(["day", "week", "month", "year"] as const).map((period) => (
                                <div key={period} className="rounded-lg bg-white p-2">
                                  <p className="font-bold capitalize text-ink">{period}</p>
                                  <p className="mt-1 text-ink/55">Collected {money(collections[period])}</p>
                                  <p className="text-ink/55">Expenses {money(expenses[period])}</p>
                                  <p className="text-ink/55">Net cash {money(cashNet[period])}</p>
                                  <p className="text-ink/55">Net bank {money(bankNet[period])}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}</div>
                    ) : <Empty>School analytics will appear when records are entered.</Empty>}
                  </Panel>
                )}
                {isSuperadmin && (
                  <Panel title="Wing-wise overview" description="Paid order sales and recorded expenses for each active wing or initiative.">
                    {summary?.wing_breakdown?.length ? (
                      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {summary.wing_breakdown.map((wing) => (
                          <div key={value(wing, "wing_id")} className="rounded-2xl bg-[#f7f8f4] p-4">
                            <h3 className="font-bold text-ink">{value(wing, "wing_name")}</h3>
                            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                              <p className="text-ink/60">Active enrollments <strong className="block text-ink">{value(wing, "students")}</strong></p>
                              <p className="text-ink/60">Orders <strong className="block text-ink">{value(wing, "orders")}</strong></p>
                              <p className="text-ink/60">Paid sales <strong className="block text-ink">{money(wing.sales)}</strong></p>
                              <p className="text-ink/60">Recorded expenses <strong className="block text-ink">{money(wing.expenses)}</strong></p>
                            </div>
                            <p className="mt-3 border-t border-ink/10 pt-3 text-sm text-ink/60">Net sales after recorded expenses <strong className="text-ink">{money(wing.net_profit)}</strong></p>
                          </div>
                        ))}
                      </div>
                    ) : <Empty>Wing analytics will appear when records are entered.</Empty>}
                  </Panel>
                )}
                <div className="grid gap-6 lg:grid-cols-2">
                  <Panel title="Collections & expenses by period">
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      {(["day", "week", "month", "year"] as const).map((period) => (
                        <div key={period} className="rounded-xl bg-[#f7f8f4] p-3">
                          <p className="font-bold capitalize text-ink">{period}</p>
                          <p className="mt-2 text-ink/60">Collection: <strong>{money(currentPeriod("collections")[period])}</strong></p>
                          <p className="mt-1 text-ink/60">Expense: <strong>{money(currentPeriod("expenses")[period])}</strong></p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-ink/10 p-4 text-sm">
                      <p className="text-ink/60">Cash collected (all time) <strong className="block text-lg text-ink">{money(currentPeriod("collections").cash)}</strong></p>
                      <p className="text-ink/60">Bank / digital (all time) <strong className="block text-lg text-ink">{money(currentPeriod("collections").bank)}</strong></p>
                    </div>
                  </Panel>
                  <Panel title="Net cash and bank by period">
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      {(["day", "week", "month", "year"] as const).map((period) => (
                        <div key={period} className="rounded-xl bg-[#f7f8f4] p-3">
                          <p className="font-bold capitalize text-ink">{period}</p>
                          <p className="mt-2 text-ink/60">Cash on hand <strong>{money(currentPeriod("net_cash")[period])}</strong></p>
                          <p className="mt-1 text-ink/60">Net bank <strong>{money(currentPeriod("net_bank")[period])}</strong></p>
                        </div>
                      ))}
                    </div>
                  </Panel>
                  <Panel title="Pending fee by class">
                    {summary?.class_pending?.length ? <div className="space-y-2">{summary.class_pending.map((item) => (
                      <div key={`${value(item, "school_id")}-${value(item, "class_name")}`} className="flex justify-between gap-4 border-b border-ink/10 py-2 text-sm">
                        <span className="text-ink">{value(item, "school_name")} · {value(item, "class_name")}</span>
                        <strong>{money(item.pending_amount)}</strong>
                      </div>
                    ))}</div> : <Empty>No outstanding fee balances.</Empty>}
                  </Panel>
                </div>
                  </>
                )}
                {(isSuperadmin
                  ? superadminSection === "admissions"
                  : isSchoolAdmin
                    ? ["applications", "fee-payments"].includes(schoolAdminSection)
                    : true) && (
                  <>
                <div className="grid gap-6 xl:grid-cols-2">
                  {adminSectionVisible("admissions", "applications") && <Panel title="Admission applications" description="Review each application and its private documents, then assign a class/section and roll number.">
                    {visibleAdmissions.length ? <div className="space-y-4">{visibleAdmissions.map((admission) => {
                      const classXDetails = objectValue(admission.class_x_details);
                      const classXMarks = objectValue(classXDetails.marks);
                      const documents = data.admissionDocuments.filter((document) => value(document, "admission_id") === value(admission, "id"));
                      const admissionPayment = data.admissionPayments.find((payment) => value(payment, "admission_id") === value(admission, "id"));
                      const subjects = Array.isArray(admission.stream_subjects)
                        ? admission.stream_subjects.filter((subject): subject is string => typeof subject === "string")
                        : [];
                      return (
                      <div key={value(admission, "id")} className="rounded-2xl border border-ink/10 p-4">
                        <div className="flex flex-wrap justify-between gap-3">
                          <div>
                            <h3 className="font-bold text-ink">{value(admission, "applicant_name")}</h3>
                            <p className="mt-1 text-xs text-ink/55">
                              {schoolsById.get(value(admission, "school_id")) ?? value(admission, "school_id")} · {value(admission, "requested_class")} · {value(admission, "phone")}
                            </p>
                            <p className="mt-1 text-xs text-ink/55">Payment: {value(admissionPayment ?? {}, "method") || "Not recorded"} · {value(admissionPayment ?? {}, "status") || "Not submitted"}</p>
                          </div>
                          <div className="flex items-start gap-2">
                            <span className="rounded-full bg-[#f1f5f1] px-2.5 py-1 text-xs font-semibold capitalize text-[#426650]">{value(admission, "status")}</span>
                            <button type="button" onClick={() => downloadAdmissionForm(admission)} className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-3 py-1.5 text-xs font-bold text-ink">
                              <Download size={14} aria-hidden="true" /> Download
                            </button>
                          </div>
                        </div>
                        <p className="mt-2 text-xs text-ink/55">Submitted {textDate(value(admission, "created_at"))}</p>
                        <details className="mt-3 rounded-xl bg-[#f7f8f4] p-3">
                          <summary className="cursor-pointer text-sm font-bold text-leaf">Application details and documents</summary>
                          <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                            <div><dt className="text-ink/50">Date of birth · gender</dt><dd className="mt-1 font-semibold text-ink">{textDate(value(admission, "date_of_birth"))} · {value(admission, "gender")}</dd></div>
                            <div><dt className="text-ink/50">Aadhaar</dt><dd className="mt-1 font-semibold text-ink">•••• {value(admission, "aadhaar_last4")}</dd></div>
                            <div><dt className="text-ink/50">Father</dt><dd className="mt-1 font-semibold text-ink">{value(admission, "father_name")}</dd></div>
                            <div><dt className="text-ink/50">Mother</dt><dd className="mt-1 font-semibold text-ink">{value(admission, "mother_name")}</dd></div>
                            <div><dt className="text-ink/50">Caste category</dt><dd className="mt-1 font-semibold text-ink">{value(admission, "caste_category")}</dd></div>
                            <div><dt className="text-ink/50">Email</dt><dd className="mt-1 font-semibold text-ink">{value(admission, "email") || "—"}</dd></div>
                            <div className="sm:col-span-2"><dt className="text-ink/50">Address</dt><dd className="mt-1 font-semibold text-ink">{value(admission, "address")} · PIN {value(admission, "pin_code")}</dd></div>
                            <div><dt className="text-ink/50">Father/guardian annual income</dt><dd className="mt-1 font-semibold text-ink">{money(admission.father_guardian_income)}</dd></div>
                            <div><dt className="text-ink/50">Mother/guardian annual income</dt><dd className="mt-1 font-semibold text-ink">{money(admission.mother_guardian_income)}</dd></div>
                            <div><dt className="text-ink/50">Transport</dt><dd className="mt-1 font-semibold text-ink">{value(admission, "transport_required") === "true" ? "Required" : "Not required"}</dd></div>
                            <div><dt className="text-ink/50">Hostel</dt><dd className="mt-1 font-semibold text-ink">{value(admission, "hostel_required") === "true" ? "Required" : "Not required"}</dd></div>
                            {subjects.length > 0 && <div className="sm:col-span-2"><dt className="text-ink/50">Selected subjects</dt><dd className="mt-1 font-semibold text-ink">{subjects.join(", ")}</dd></div>}
                            {value(admission, "requested_stream") && (
                              <div className="sm:col-span-2">
                                <dt className="text-ink/50">Class X details</dt>
                                <dd className="mt-1 font-semibold text-ink">
                                  {value(classXDetails, "institute")} · {value(classXDetails, "examination")} · {value(classXDetails, "board")} · {value(classXDetails, "year")} · Roll {value(classXDetails, "rollNumber")}
                                </dd>
                                <p className="mt-1 text-ink/70">
                                  {Object.entries(classXMarks).map(([key, mark]) => `${key.replaceAll("_", " ")}: ${String(mark)}`).join(" · ")}
                                  {value(classXDetails, "electiveName") ? ` · Elective: ${value(classXDetails, "electiveName")}` : ""}
                                </p>
                              </div>
                            )}
                          </dl>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {documents.map((document) => (
                              <button
                                key={value(document, "id")}
                                type="button"
                                disabled={busy}
                                onClick={() => void openAdmissionDocument(document)}
                                className="rounded-full border border-leaf/30 px-3 py-1.5 text-xs font-bold text-leaf disabled:opacity-50"
                              >
                                View {value(document, "document_type").replaceAll("_", " ")}
                              </button>
                            ))}
                            {!documents.length && <span className="text-xs text-ink/50">No documents found.</span>}
                          </div>
                        </details>
                        {value(admission, "status") === "pending" && <form onSubmit={(event) => {
                          event.preventDefault();
                          void decideAdmission(admission, "approved", event.currentTarget);
                        }} className="mt-4 grid gap-2 sm:grid-cols-3">
                          <select name="class_section_id" required defaultValue="" className="rounded-lg border border-ink/15 bg-white px-2 py-2 text-sm">
                            <option value="" disabled>Class / section</option>
                            {data.sections.filter((section) => value(section, "school_id") === value(admission, "school_id") && matchesAdmissionClass(value(section, "class_name"), value(admission, "requested_class"))).map((section) => <option key={value(section, "id")} value={value(section, "id")}>{sectionName(value(section, "id"))}</option>)}
                          </select>
                          <input name="roll_number" required placeholder="Roll number" className="rounded-lg border border-ink/15 px-3 py-2 text-sm" />
                          <input name="student_code" placeholder="Student ID (optional)" className="rounded-lg border border-ink/15 px-3 py-2 text-sm" />
                          <div className="flex gap-2 sm:col-span-3">
                            <button disabled={busy} className="inline-flex items-center gap-1 rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white"><Check size={14} /> Approve</button>
                            <button type="button" disabled={busy} onClick={() => void decideAdmission(admission, "declined")} className="inline-flex items-center gap-1 rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-800"><X size={14} /> Decline</button>
                          </div>
                        </form>}
                      </div>
                    );})}</div> : <Empty>No admission applications have been submitted.</Empty>}
                  </Panel>}
                  {adminSectionVisible("admissions", "fee-payments") && <Panel title="Payment approvals" description={isSchoolAdmin ? "Approve cash payments after checking the receipt. Online payments await payment-provider integration." : "Review pending cash, bank, UPI, and card payment claims."}>
                    {reviewablePayments.length ? <div className="space-y-3">{reviewablePayments.map((payment) => {
                      const student = studentById.get(value(payment, "student_id"));
                      return <div key={value(payment, "id")} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f7f8f4] p-3">
                        <div>
                          <p className="font-semibold text-ink">{value(student ?? {}, "full_name") || "Student"} · {money(payment.amount)}</p>
                          <p className="mt-1 text-xs text-ink/55">{sectionName(value(student ?? {}, "class_section_id"))} · Roll {value(student ?? {}, "roll_number") || "—"}</p>
                          <p className="mt-1 text-xs text-ink/55">{value(payment, "payment_type")} · {value(payment, "method").toUpperCase()} · {value(data.invoices.find((invoice) => value(invoice, "id") === value(payment, "invoice_id")) ?? {}, "description") || "Fee"} · {textDate(value(payment, "payment_date"))}</p>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => void decidePayment(payment, "approved")} disabled={busy} className="rounded-full bg-leaf px-3 py-2 text-xs font-bold text-white">Approve</button>
                          <button onClick={() => void decidePayment(payment, "declined")} disabled={busy} className="rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-800">Decline</button>
                        </div>
                      </div>;
                    })}</div> : <Empty>No pending payment claims.</Empty>}
                  </Panel>}
                  {adminSectionVisible("admissions", "fee-payments") && <Panel title="Payment history" description="Review fee type, student class, payment method, and current approval status.">
                    {data.payments.length ? (
                      <div className="max-h-[34rem] space-y-3 overflow-auto">
                        {data.payments.map((payment) => {
                          const student = studentById.get(value(payment, "student_id"));
                          const invoice = data.invoices.find((item) => value(item, "id") === value(payment, "invoice_id"));
                          return (
                            <div key={value(payment, "id")} className="rounded-xl border border-ink/10 bg-white p-3 text-sm">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <p className="font-bold text-ink">{value(student ?? {}, "full_name") || "Student"} · {money(payment.amount)}</p>
                                  <p className="mt-1 text-xs text-ink/60">{sectionName(value(student ?? {}, "class_section_id"))} · Roll {value(student ?? {}, "roll_number") || "—"}</p>
                                </div>
                                <span className="rounded-full bg-[#f1f5f1] px-2.5 py-1 text-xs font-semibold capitalize text-[#426650]">{value(payment, "status")}</span>
                              </div>
                              <p className="mt-2 text-xs text-ink/60">{value(payment, "payment_type")} · {value(payment, "method").toUpperCase()} · {value(invoice ?? {}, "description") || "Fee"} · {textDate(value(payment, "payment_date"))}</p>
                            </div>
                          );
                        })}
                      </div>
                    ) : <Empty>No student fee payments have been recorded.</Empty>}
                  </Panel>}
                  {adminSectionVisible("admissions", "applications") && <Panel title="Admission payment approvals" description="Admission fees are recorded in the school collection totals after approval. Approve the application first.">
                    {pendingAdmissionPayments.length ? <div className="space-y-3">{pendingAdmissionPayments.map((payment) => {
                      const admission = admissionsById.get(value(payment, "admission_id"));
                      const proof = data.admissionDocuments.find((document) => value(document, "storage_path") === value(payment, "proof_path"));
                      return <div key={value(payment, "id")} className="rounded-xl bg-[#f7f8f4] p-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-ink">{value(admission ?? {}, "applicant_name") || "Applicant"} · {money(payment.amount)}</p>
                            <p className="mt-1 text-xs text-ink/55">{value(payment, "method").toUpperCase()} · {value(payment, "reference_number") || "Cash"} · {textDate(value(payment, "created_at"))}</p>
                            <p className="mt-1 text-xs text-ink/55">Application: {value(admission ?? {}, "status") || "not loaded"}</p>
                          </div>
                          <div className="flex gap-2">
                            {proof && <button type="button" onClick={() => void openAdmissionDocument(proof)} disabled={busy} className="rounded-full border border-ink/15 px-3 py-2 text-xs font-bold text-ink">Proof</button>}
                            <button onClick={() => void decideAdmissionPayment(payment, "approved")} disabled={busy || value(admission ?? {}, "status") !== "approved"} className="rounded-full bg-leaf px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Approve</button>
                            <button onClick={() => void decideAdmissionPayment(payment, "declined")} disabled={busy} className="rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-800">Decline</button>
                          </div>
                        </div>
                      </div>;
                    })}</div> : <Empty>No pending admission payments.</Empty>}
                  </Panel>}
                </div>
                  </>
                )}
                {(isSuperadmin
                  ? superadminSection === "schools"
                  : isSchoolAdmin
                    ? ["teachers-staff", "classes", "subjects", "timetable", "fee-payments", "dashboard", "students"].includes(schoolAdminSection)
                    : true) && (
                  <>
                <div className="grid gap-6 xl:grid-cols-2">
                  {adminSectionVisible("schools", "teachers-staff") && <Panel title="Teacher accounts" description="Create teacher accounts here. New teachers remain inactive until a superadmin approves them.">
                    <form onSubmit={(event) => {
                      const form = new FormData(event.currentTarget);
                      event.preventDefault();
                      void apiAction("/api/management/teachers", "POST", {
                        fullName: form.get("full_name"),
                        phone: form.get("phone"),
                        email: form.get("email"),
                        password: form.get("password"),
                        designation: form.get("designation"),
                        schoolId: profile.school_id ?? form.get("school_id"),
                        salary: Number(form.get("salary") ?? 0),
                      });
                      event.currentTarget.reset();
                    }} className="grid gap-3 sm:grid-cols-2">
                      {isSuperadmin && <FormSelect label="School" name="school_id" options={data.schools.map((school) => ({ value: value(school, "id"), label: value(school, "name") }))} />}
                      <FormInput label="Teacher name" name="full_name" />
                      <FormInput label="Phone number" name="phone" type="tel" />
                      <FormInput label="Email (optional)" name="email" type="email" required={false} />
                      <FormInput label="Initial password" name="password" type="password" min="10" />
                      <FormInput label="Designation / subject" name="designation" />
                      <FormInput label="Monthly salary (₹)" name="salary" type="number" min="0" required={false} />
                      <button disabled={busy} className="rounded-full bg-red-600 px-4 py-3 text-sm font-bold text-white sm:col-span-2">Create for approval</button>
                    </form>
                    <div className="mt-6 space-y-3">
                      {data.staff.filter((staff) => value(staff, "employment_type") === "teacher").map((staff) => {
                        const salary = data.compensation.find((row) => value(row, "staff_id") === value(staff, "id"));
                        return <div key={value(staff, "id")} className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-3 text-sm">
                          <div><p className="font-semibold text-ink">{value(staff, "full_name")} · {value(staff, "designation")}</p><p className="text-xs text-ink/50">{value(staff, "phone")} · {value(staff, "approval_status")} · {money(salary?.monthly_salary)}</p></div>
                          <div className="flex gap-2">
                            {isSuperadmin && value(staff, "approval_status") === "pending" && <button onClick={() => void apiAction("/api/management/teachers", "PATCH", { staffId: value(staff, "id"), decision: "approved" })} className="rounded-full bg-leaf px-3 py-2 text-xs font-bold text-white">Approve</button>}
                            {isSuperadmin && value(staff, "approval_status") === "pending" && <button onClick={() => void apiAction("/api/management/teachers", "PATCH", { staffId: value(staff, "id"), decision: "declined" })} className="rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-800">Decline</button>}
                            {value(staff, "active") === "true" && <button onClick={() => void apiAction(`/api/management/teachers?staffId=${encodeURIComponent(value(staff, "id"))}`, "DELETE")} className="rounded-full border border-ink/15 px-3 py-2 text-xs font-bold">Deactivate</button>}
                          </div>
                          <details className="w-full">
                            <summary className="cursor-pointer text-xs font-bold text-leaf">Edit teacher account</summary>
                            <form onSubmit={(event) => {
                              const form = new FormData(event.currentTarget);
                              event.preventDefault();
                              void apiAction("/api/management/teachers", "PATCH", {
                                action: "update",
                                staffId: value(staff, "id"),
                                fullName: form.get("full_name"),
                                phone: form.get("phone"),
                                email: form.get("email"),
                                designation: form.get("designation"),
                                salary: Number(form.get("salary")),
                                password: form.get("password"),
                              });
                              event.currentTarget.reset();
                            }} className="mt-3 grid gap-3 rounded-xl bg-[#f7f8f4] p-3 sm:grid-cols-2">
                              <FormInput label="Name" name="full_name" defaultValue={value(staff, "full_name")} />
                              <FormInput label="Phone" name="phone" type="tel" defaultValue={value(staff, "phone")} />
                              <FormInput label="Email" name="email" type="email" required={false} defaultValue={value(staff, "email")} />
                              <FormInput label="Designation" name="designation" defaultValue={value(staff, "designation")} />
                              <FormInput label="Monthly salary (₹)" name="salary" type="number" min="0" defaultValue={String(salary?.monthly_salary ?? 0)} />
                              <FormInput label="Reset password (optional)" name="password" type="password" required={false} min="10" />
                              <button disabled={busy} className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white sm:col-span-2">Save teacher changes</button>
                            </form>
                          </details>
                        </div>;
                      })}
                    </div>
                  </Panel>}
                  {adminSectionVisible("schools", "teachers-staff") && <Panel title="Add staff member" description="Add non-teaching staff and record their current monthly salary. This does not create a login account.">
                    <form onSubmit={(event) => {
                      const form = new FormData(event.currentTarget);
                      event.preventDefault();
                      void apiAction("/api/management/teachers", "POST", {
                        employmentType: "staff",
                        fullName: form.get("full_name"),
                        phone: form.get("phone"),
                        email: form.get("email"),
                        designation: form.get("designation"),
                        schoolId: profile.school_id ?? form.get("school_id"),
                        salary: Number(form.get("salary") ?? 0),
                      });
                      event.currentTarget.reset();
                    }} className="grid gap-3 sm:grid-cols-2">
                      <FormInput label="Staff name" name="full_name" />
                      <FormInput label="Phone number" name="phone" type="tel" />
                      <FormInput label="Email (optional)" name="email" type="email" required={false} />
                      <FormInput label="Designation" name="designation" />
                      <FormInput label="Monthly salary (₹)" name="salary" type="number" min="0" required={false} />
                      <button disabled={busy} className="rounded-full bg-red-600 px-4 py-3 text-sm font-bold text-white">Add staff member</button>
                    </form>
                    {data.staff.filter((person) => value(person, "employment_type") === "staff").length ? (
                      <div className="mt-5 space-y-3">
                        {data.staff.filter((person) => value(person, "employment_type") === "staff").map((person) => {
                          const salary = data.compensation.find((row) => value(row, "staff_id") === value(person, "id"));
                          return (
                            <div key={value(person, "id")} className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-3 text-sm">
                              <div>
                                <p className="font-semibold text-ink">{value(person, "full_name")} · {value(person, "designation")}</p>
                                <p className="text-xs text-ink/55">{value(person, "phone")} · {value(person, "active") === "true" ? "Active" : "Inactive"} · {money(salary?.monthly_salary)}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : <Empty>No staff members have been added.</Empty>}
                  </Panel>}
                  {adminSectionVisible("schools", "classes") && <Panel title="Classes & sections">
                    <form onSubmit={(event) => void submitInsert(event, "class_sections", (form) => ({
                      school_id: profile.school_id ?? String(form.get("school_id") ?? ""),
                      class_name: String(form.get("class_name") ?? "").trim(),
                      section_name: String(form.get("section_name") ?? "").trim(),
                    }))} className="grid gap-3 sm:grid-cols-2">
                      {isSuperadmin && <FormSelect label="School" name="school_id" options={data.schools.map((school) => ({ value: value(school, "id"), label: value(school, "name") }))} />}
                      <FormSelect label="Class" name="class_name" options={SCHOOL_CLASS_OPTIONS.map((item) => ({ value: item, label: item }))} />
                      <FormSelect label="Section" name="section_name" options={SCHOOL_SECTION_OPTIONS.map((item) => ({ value: item, label: item }))} />
                      <button disabled={busy} className="rounded-full bg-ink px-4 py-3 text-sm font-bold text-white">Add section</button>
                    </form>
                    <div className="mt-5 space-y-2 text-sm">{data.sections.filter((section) => isSuperadmin || value(section, "school_id") === profile.school_id).map((section) => (
                      <div key={value(section, "id")} className="flex items-center justify-between rounded-lg bg-[#f7f8f4] px-3 py-2">
                        <span>{schoolsById.get(value(section, "school_id"))} · {sectionName(value(section, "id"))}</span>
                        <button onClick={() => void deleteRow("class_sections", value(section, "id"))} aria-label={`Delete ${sectionName(value(section, "id"))}`} className="text-red-700"><Trash2 size={15} /></button>
                      </div>
                    ))}</div>
                  </Panel>}
                  {adminSectionVisible("schools", "subjects") && <Panel title="Subjects">
                    <form onSubmit={(event) => void submitInsert(event, "subjects", (form) => {
                      const section = data.sections.find((row) => value(row, "id") === String(form.get("class_section_id") ?? ""));
                      return {
                        school_id: profile.school_id ?? value(section ?? {}, "school_id"),
                        class_section_id: String(form.get("class_section_id") ?? ""),
                        name: String(form.get("name") ?? "").trim(),
                      };
                    })} className="grid gap-3 sm:grid-cols-2">
                      <FormSelect label="Class / section" name="class_section_id" options={data.sections.filter((section) => isSuperadmin || value(section, "school_id") === profile.school_id).map((section) => ({ value: value(section, "id"), label: sectionName(value(section, "id")) }))} />
                      <FormInput label="Subject" name="name" placeholder="e.g. English, Science, Maths" />
                      <button disabled={busy} className="rounded-full bg-red-600 px-4 py-3 text-sm font-bold text-white">Add subject</button>
                    </form>
                    {data.subjects.length ? (
                      <div className="mt-5 space-y-2 text-sm">
                        {data.subjects.map((subject) => (
                          <div key={value(subject, "id")} className="flex items-center justify-between gap-3 rounded-lg bg-[#f7f8f4] px-3 py-2">
                            <span>{sectionName(value(subject, "class_section_id"))} · {value(subject, "name")}</span>
                            <button onClick={() => void deleteRow("subjects", value(subject, "id"))} aria-label={`Delete ${value(subject, "name")}`} className="text-red-700"><Trash2 size={15} /></button>
                          </div>
                        ))}
                      </div>
                    ) : <Empty>No subjects have been created for this school yet.</Empty>}
                  </Panel>}
                </div>
                <div className="grid gap-6 xl:grid-cols-2">
                  {adminSectionVisible("schools", "timetable") && <Panel title="Weekly timetable" description="Assign a teacher, subject, class, weekday, and period.">
                    <label className="mb-4 block max-w-sm text-sm font-semibold text-ink">
                      Show class timetable
                      <select value={selectedTimetableSection ? value(selectedTimetableSection, "id") : ""} onChange={(event) => setAdminTimetableSection(event.target.value)} className="mt-2 block w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-sm">
                        <option value="">Select class / section</option>
                        {schoolAdminSections.map((section) => <option key={value(section, "id")} value={value(section, "id")}>{sectionName(value(section, "id"))}</option>)}
                      </select>
                    </label>
                    <form onSubmit={(event) => void submitInsert(event, "timetable_slots", (form) => {
                      const section = data.sections.find((row) => value(row, "id") === String(form.get("class_section_id") ?? ""));
                      return {
                        school_id: profile.school_id ?? value(section ?? {}, "school_id"),
                        class_section_id: String(form.get("class_section_id") ?? ""),
                        subject_id: String(form.get("subject_id") ?? ""),
                        teacher_id: String(form.get("teacher_id") ?? ""),
                        weekday: Number(form.get("weekday")),
                        period_number: Number(form.get("period_number")),
                        starts_at: form.get("starts_at"),
                        ends_at: form.get("ends_at"),
                        room: form.get("room") || null,
                      };
                    })} className="grid gap-3 sm:grid-cols-2">
                      <FormSelect label="Class / section" name="class_section_id" options={data.sections.filter((section) => isSuperadmin || value(section, "school_id") === profile.school_id).map((section) => ({ value: value(section, "id"), label: sectionName(value(section, "id")) }))} />
                      <FormSelect label="Subject" name="subject_id" options={data.subjects.map((subject) => ({ value: value(subject, "id"), label: value(subject, "name") }))} />
                      <FormSelect label="Teacher" name="teacher_id" options={data.staff.filter((staff) => value(staff, "employment_type") === "teacher" && value(staff, "approval_status") === "approved" && value(staff, "active") === "true").map((staff) => ({ value: value(staff, "id"), label: value(staff, "full_name") }))} />
                      <FormSelect label="Weekday" name="weekday" options={["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day, index) => ({ value: String(index + 1), label: day }))} />
                      <FormInput label="Period number" name="period_number" type="number" min="1" />
                      <FormInput label="Start time" name="starts_at" type="time" />
                      <FormInput label="End time" name="ends_at" type="time" />
                      <FormInput label="Room" name="room" required={false} />
                      <button disabled={busy} className="rounded-full bg-ink px-4 py-3 text-sm font-bold text-white sm:col-span-2">Add period</button>
                    </form>
                    {selectedTimetableSection && timetablePeriods.length ? (
                      <div className="mt-5 overflow-x-auto rounded-xl border border-ink/10">
                        <table className="w-full min-w-[720px] border-collapse text-left text-xs" aria-label={`${sectionName(value(selectedTimetableSection, "id"))} weekly timetable`}>
                          <thead className="bg-[#f5f7f3] text-ink/60">
                            <tr><th className="px-3 py-3">Weekday</th>{timetablePeriods.map((period) => <th key={period} className="px-3 py-3">Period {period}</th>)}</tr>
                          </thead>
                          <tbody className="divide-y divide-ink/10">
                            {timetableDays.map((day, dayIndex) => (
                              <tr key={day}>
                                <th className="whitespace-nowrap px-3 py-3 font-semibold text-ink">{day}</th>
                                {timetablePeriods.map((period) => {
                                  const slot = data.timetable.find((item) =>
                                    value(item, "class_section_id") === value(selectedTimetableSection, "id")
                                    && Number(item.weekday) === dayIndex + 1
                                    && Number(item.period_number) === period,
                                  );
                                  return (
                                    <td key={period} className="min-w-36 border-l border-ink/10 px-3 py-2 align-top">
                                      {slot ? (
                                        <div className="space-y-1">
                                          <p className="font-bold text-ink">{value(subjectById.get(value(slot, "subject_id")) ?? {}, "name")}</p>
                                          <p className="text-ink/60">{value(staffById.get(value(slot, "teacher_id")) ?? {}, "full_name")}</p>
                                          <p className="text-ink/50">{value(slot, "starts_at")}–{value(slot, "ends_at")}</p>
                                          <button type="button" onClick={() => void deleteRow("timetable_slots", value(slot, "id"))} className="text-red-700 underline">Remove</button>
                                        </div>
                                      ) : <span className="text-ink/30">—</span>}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : <Empty>{selectedTimetableSection ? "No periods are assigned to this class yet." : "Create a class section to start the timetable."}</Empty>}
                  </Panel>}
                  {adminSectionVisible("schools", "fee-payments") && <Panel title="Create student fee invoice">
                    <form onSubmit={(event) => void submitInsert(event, "student_invoices", (form) => ({
                      student_id: String(form.get("student_id") ?? ""),
                      fee_type: String(form.get("fee_type") ?? "monthly"),
                      description: String(form.get("description") ?? "").trim(),
                      amount_due: Number(form.get("amount_due")),
                      due_date: String(form.get("due_date") ?? ""),
                      status: "pending",
                      created_by: profile.id,
                    }))} className="grid gap-3 sm:grid-cols-2">
                      <FormSelect label="Student" name="student_id" options={data.students.map((student) => ({ value: value(student, "id"), label: `${value(student, "student_code")} · ${value(student, "full_name")} · ${sectionName(value(student, "class_section_id"))}` }))} />
                      <FormSelect label="Fee type" name="fee_type" options={["monthly", "yearly", "exam"].map((item) => ({ value: item, label: item === "exam" ? "Exam fee" : `${item[0].toUpperCase()}${item.slice(1)} fee` }))} />
                      <FormInput label="Fee description" name="description" placeholder="Monthly fee - July" />
                      <FormInput label="Amount (₹)" name="amount_due" type="number" min="0" />
                      <FormInput label="Due date" name="due_date" type="date" />
                      <button disabled={busy} className="rounded-full bg-ink px-4 py-3 text-sm font-bold text-white">Create invoice</button>
                    </form>
                    <h3 className="mt-6 font-bold text-ink">Outstanding balances</h3>
                    <div className="mt-3 max-h-52 space-y-2 overflow-auto text-sm">{visibleInvoices.filter((invoice) => ["pending", "partial"].includes(value(invoice, "status"))).map((invoice) => (
                      <div key={value(invoice, "id")} className="flex justify-between gap-3 rounded-lg bg-[#f7f8f4] px-3 py-2">
                        <span>{value(studentById.get(value(invoice, "student_id")) ?? {}, "full_name")} · {value(invoice, "description")}</span><strong>{money(outstandingBalance(invoice))}</strong>
                      </div>
                    ))}</div>
                  </Panel>}
                </div>
                <div className="grid gap-6 xl:grid-cols-2">
                  {adminSectionVisible("schools", "dashboard") && <Panel title="School notifications">
                    <form onSubmit={(event) => void submitInsert(event, "school_notifications", (form) => ({
                      school_id: profile.school_id ?? String(form.get("school_id") ?? ""),
                      title: String(form.get("title") ?? "").trim(),
                      body: String(form.get("body") ?? "").trim(),
                      audience: String(form.get("audience") ?? "all"),
                      published: true,
                      created_by: profile.id,
                    }))} className="space-y-3">
                      {isSuperadmin && <FormSelect label="School" name="school_id" options={data.schools.map((school) => ({ value: value(school, "id"), label: value(school, "name") }))} />}
                      <FormInput label="Notification title" name="title" />
                      <label className="block text-sm font-semibold text-ink">Message<textarea required name="body" rows={3} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 text-sm" /></label>
                      <FormSelect label="Audience" name="audience" options={["all", "students", "teachers", "parents"].map((item) => ({ value: item, label: item }))} />
                      <button disabled={busy} className="rounded-full bg-ink px-4 py-3 text-sm font-bold text-white">Publish notification</button>
                    </form>
                    <div className="mt-5 space-y-2">{data.notifications.map((notice) => (
                      <details key={value(notice, "id")} className="rounded-lg bg-[#f7f8f4] px-3 py-3 text-sm">
                        <summary className="flex cursor-pointer items-center justify-between gap-3">
                          <span><strong>{value(notice, "title")}</strong> · {value(notice, "audience")}</span>
                          <span className="text-xs font-bold text-leaf">Edit</span>
                        </summary>
                        <form onSubmit={(event) => void submitUpdate(event, "school_notifications", value(notice, "id"), (form) => ({
                          title: String(form.get("title") ?? "").trim(),
                          body: String(form.get("body") ?? "").trim(),
                          audience: String(form.get("audience") ?? "all"),
                          published: form.get("published") === "on",
                        }))} className="mt-3 space-y-2">
                          <FormInput label="Title" name="title" defaultValue={value(notice, "title")} />
                          <label className="block text-xs font-semibold text-ink">Message<textarea required name="body" rows={3} defaultValue={value(notice, "body")} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 text-sm" /></label>
                          <FormSelect label="Audience" name="audience" defaultValue={value(notice, "audience")} options={["all", "students", "teachers", "parents"].map((item) => ({ value: item, label: item }))} />
                          <label className="flex items-center gap-2 text-xs font-semibold"><input name="published" type="checkbox" defaultChecked={value(notice, "published") === "true"} /> Published</label>
                          <div className="flex gap-2">
                            <button disabled={busy} className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white">Save</button>
                            <button type="button" onClick={() => void deleteRow("school_notifications", value(notice, "id"))} className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-800">Delete</button>
                          </div>
                        </form>
                      </details>
                    ))}</div>
                  </Panel>}
                  {adminSectionVisible("schools", "fee-payments") && <Panel title="Record an expense">
                    <form onSubmit={(event) => void submitInsert(event, "expenses", (form) => ({
                      school_id: profile.role === "wing_admin" || profile.role === "commerce_admin" ? null : profile.school_id ?? String(form.get("school_id") ?? ""),
                      wing_id: profile.role === "wing_admin" || profile.role === "commerce_admin" ? profile.wing_id : null,
                      description: String(form.get("description") ?? "").trim(),
                      category: String(form.get("category") ?? "").trim(),
                      amount: Number(form.get("amount")),
                      method: String(form.get("method") ?? "cash"),
                      expense_date: String(form.get("expense_date") ?? ""),
                      created_by: profile.id,
                    }))} className="grid gap-3 sm:grid-cols-2">
                      {isSuperadmin && <FormSelect label="School" name="school_id" options={data.schools.map((school) => ({ value: value(school, "id"), label: value(school, "name") }))} />}
                      <FormInput label="Expense description" name="description" />
                      <FormInput label="Category" name="category" />
                      <FormInput label="Amount (₹)" name="amount" type="number" min="1" />
                      <FormSelect label="Paid from" name="method" options={["cash", "bank", "upi", "card"].map((item) => ({ value: item, label: item.toUpperCase() }))} />
                      <FormInput label="Date" name="expense_date" type="date" />
                      <button disabled={busy} className="rounded-full bg-ink px-4 py-3 text-sm font-bold text-white">Add expense</button>
                    </form>
                    <div className="mt-5 max-h-48 space-y-2 overflow-auto text-sm">{data.expenses.map((expense) => (
                      <div key={value(expense, "id")} className="flex justify-between gap-3 border-t border-ink/10 pt-2">
                        <span>{value(expense, "description")} · {textDate(value(expense, "expense_date"))}</span><strong>{money(expense.amount)}</strong>
                      </div>
                    ))}</div>
                  </Panel>}
                </div>
                {adminSectionVisible("schools", "students") && <Panel title="Upload private student documents" description="PDF files are stored in the private student-files bucket and signed for download.">
                  <form onSubmit={uploadDocument} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <FormSelect label="Student" name="student_id" options={data.students.map((student) => ({ value: value(student, "id"), label: `${value(student, "student_code")} · ${value(student, "full_name")}` }))} />
                    <FormSelect label="Document type" name="document_type" options={["admit_card", "marksheet", "other"].map((item) => ({ value: item, label: item.replace("_", " ") }))} />
                    <FormInput label="Document title" name="title" />
                    <label className="block text-sm font-semibold text-ink">PDF<input name="file" type="file" accept="application/pdf" required className="mt-2 w-full text-sm" /></label>
                    <button disabled={busy} className="rounded-full bg-ink px-4 py-3 text-sm font-bold text-white">Upload PDF</button>
                  </form>
                </Panel>}
                  </>
                )}
              </>
            )}

            {((isSuperadmin && superadminSection === "students") || (isSchoolAdmin && schoolAdminSection === "students")) && (
              <Panel title="Student records" description={isSchoolAdmin ? "Search and review current students at your assigned school." : "Search and review student records within the selected school scope."}>
                <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                  <label className="min-w-[220px] flex-1 text-sm font-semibold text-ink">
                    Search students
                    <input
                      type="search"
                      value={studentSearch}
                      onChange={(event) => {
                        setStudentSearch(event.target.value);
                        setStudentPage(0);
                      }}
                      placeholder="Name, student ID, class, school, or phone"
                      className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-leaf"
                    />
                  </label>
                  <label className="text-sm font-semibold text-ink">
                    Sort by
                    <select
                      value={studentSort}
                      onChange={(event) => {
                        const nextSort = event.target.value;
                        if (nextSort === "name" || nextSort === "school" || nextSort === "class") {
                          setStudentSort(nextSort);
                        }
                        setStudentPage(0);
                      }}
                      className="mt-2 block rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-leaf"
                    >
                      <option value="name">Student name</option>
                      <option value="school">School</option>
                      <option value="class">Class</option>
                    </select>
                  </label>
                </div>
                {pageStudents.length ? (
                  <>
                    <div className="overflow-x-auto rounded-xl border border-ink/10">
                      <table className="w-full min-w-[860px] text-left text-sm">
                        <thead className="bg-[#f5f7f3] text-xs uppercase tracking-wide text-ink/55">
                          <tr>
                            <th className="px-4 py-3">Student</th>
                            <th className="px-4 py-3">School</th>
                            <th className="px-4 py-3">Class / section</th>
                            <th className="px-4 py-3">Roll</th>
                            <th className="px-4 py-3">Guardian / contact</th>
                            <th className="px-4 py-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-ink/5">
                          {pageStudents.map((student) => (
                            <tr key={value(student, "id")} className="bg-white">
                              <td className="px-4 py-3">
                                <p className="font-semibold text-ink">{value(student, "full_name")}</p>
                                <p className="mt-0.5 text-xs text-ink/50">{value(student, "student_code")}</p>
                              </td>
                              <td className="px-4 py-3 text-ink/75">{schoolsById.get(value(student, "school_id")) ?? "—"}</td>
                              <td className="px-4 py-3 text-ink/75">{sectionName(value(student, "class_section_id"))}</td>
                              <td className="px-4 py-3 text-ink/75">{value(student, "roll_number") || "—"}</td>
                              <td className="px-4 py-3">
                                <p className="font-medium text-ink/75">{value(student, "guardian_name") || "—"}</p>
                                <p className="mt-0.5 text-xs text-ink/50">{value(student, "phone")}</p>
                              </td>
                              <td className="px-4 py-3">
                                <span className="rounded-full bg-[#eef3eb] px-2.5 py-1 text-xs font-semibold capitalize text-[#426650]">{value(student, "status")}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-ink/55">
                        {matchingStudents.length} matching loaded record{matchingStudents.length === 1 ? "" : "s"} · Page {studentPage + 1} of {studentPageCount}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={studentPage === 0}
                          onClick={() => setStudentPage((page) => Math.max(0, page - 1))}
                          className="rounded-lg border border-ink/15 px-3 py-2 text-xs font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          disabled={studentPage + 1 >= studentPageCount}
                          onClick={() => setStudentPage((page) => Math.min(studentPageCount - 1, page + 1))}
                          className="rounded-lg border border-ink/15 px-3 py-2 text-xs font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  </>
                ) : <Empty>No student records match this search and school selection.</Empty>}
              </Panel>
            )}

            {isSuperadmin && superadminSection === "accounts" && (
              <>
                <div className="grid gap-6 xl:grid-cols-2">
                  <Panel title="Administrator accounts">
                    <form onSubmit={(event) => {
                      const form = new FormData(event.currentTarget);
                      event.preventDefault();
                      void apiAction("/api/management/admins", "POST", {
                        email: form.get("email"),
                        phone: form.get("phone"),
                        password: form.get("password"),
                        role: form.get("role"),
                        schoolId: form.get("school_id"),
                        wingId: form.get("wing_id"),
                      });
                      event.currentTarget.reset();
                    }} className="grid gap-3 sm:grid-cols-2">
                      <FormSelect label="Role" name="role" options={[
                        { value: "school_admin", label: "School admin" },
                        { value: "wing_admin", label: "Wing admin" },
                        { value: "commerce_admin", label: "E-commerce admin" },
                      ]} />
                      <FormInput label="Email (or use phone)" name="email" type="email" required={false} />
                      <FormInput label="Phone (or use email)" name="phone" type="tel" required={false} />
                      <FormInput label="Initial password" name="password" type="password" min="10" />
                      <FormSelect label="School (school admins)" name="school_id" required={false} options={data.schools.map((school) => ({ value: value(school, "id"), label: value(school, "name") }))} />
                      <FormSelect label="Wing (wing / commerce admins)" name="wing_id" required={false} options={data.wings.map((wing) => ({ value: value(wing, "id"), label: value(wing, "name") }))} />
                      <button disabled={busy} className="rounded-full bg-ink px-4 py-3 text-sm font-bold text-white sm:col-span-2">Create administrator</button>
                    </form>
                    <div className="mt-5 space-y-2">                    {admins.map((admin) => (
                      <div key={value(admin, "id")} className="rounded-lg bg-[#f7f8f4] px-3 py-3 text-sm">
                        <div className="flex items-center justify-between gap-3">
                          <span>{value(admin, "role").replace("_", " ")} · {schoolsById.get(value(admin, "school_id")) ?? value(data.wings.find((wing) => value(wing, "id") === value(admin, "wing_id")) ?? {}, "name") ?? "PACB"} · {value(admin, "active") === "true" ? "Active" : "Inactive"}</span>
                          <button onClick={() => void apiAction(`/api/management/admins?userId=${encodeURIComponent(value(admin, "id"))}`, "DELETE")} className="text-xs font-bold text-red-700">Deactivate</button>
                        </div>
                        <details className="mt-2">
                          <summary className="cursor-pointer text-xs font-bold text-leaf">Update role / scope</summary>
                          <form onSubmit={(event) => {
                            const form = new FormData(event.currentTarget);
                            event.preventDefault();
                            void apiAction("/api/management/admins", "PATCH", {
                              userId: value(admin, "id"),
                              role: form.get("role"),
                              schoolId: form.get("school_id"),
                              wingId: form.get("wing_id"),
                              active: form.get("active") === "on",
                              ...(String(form.get("password") ?? "").length ? { password: form.get("password") } : {}),
                            });
                          }} className="mt-3 grid gap-3 sm:grid-cols-2">
                            <FormSelect label="Role" name="role" defaultValue={value(admin, "role")} options={[
                              { value: "school_admin", label: "School admin" },
                              { value: "wing_admin", label: "Wing admin" },
                              { value: "commerce_admin", label: "E-commerce admin" },
                            ]} />
                            <FormSelect label="School" name="school_id" required={false} defaultValue={value(admin, "school_id")} options={data.schools.map((school) => ({ value: value(school, "id"), label: value(school, "name") }))} />
                            <FormSelect label="Wing" name="wing_id" required={false} defaultValue={value(admin, "wing_id")} options={data.wings.map((wing) => ({ value: value(wing, "id"), label: value(wing, "name") }))} />
                            <FormInput label="Set new password (optional, 10+ characters)" name="password" type="password" required={false} min="10" />
                            <label className="flex items-center gap-2 text-xs font-semibold"><input name="active" type="checkbox" defaultChecked={value(admin, "active") === "true"} /> Account active</label>
                            <button disabled={busy} className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white sm:col-span-2">Save admin changes / reset password</button>
                          </form>
                        </details>
                      </div>
                    ))}</div>
                  </Panel>
                  <Panel title="Fee structures & breakdowns" description="Superadmins manage school and wing fee structures.">
                    <form onSubmit={(event) => void submitInsert(event, "fee_structures", (form) => {
                      const scope = String(form.get("scope") ?? "");
                      return {
                        school_id: scope === "school" ? String(form.get("school_id") ?? "") : null,
                        wing_id: scope === "wing" ? String(form.get("wing_id") ?? "") : null,
                        class_name: String(form.get("class_name") ?? "").trim() || null,
                        fee_name: String(form.get("fee_name") ?? "").trim(),
                        fee_type: String(form.get("fee_type") ?? "other"),
                        amount: Number(form.get("amount")),
                        academic_year: String(form.get("academic_year") ?? "").trim(),
                        created_by: profile.id,
                      };
                    })} className="grid gap-3 sm:grid-cols-2">
                      <FormSelect label="Fee applies to" name="scope" options={[{ value: "school", label: "School" }, { value: "wing", label: "Wing / initiative" }]} />
                      <FormSelect label="School" name="school_id" required={false} options={data.schools.map((school) => ({ value: value(school, "id"), label: value(school, "name") }))} />
                      <FormSelect label="Wing" name="wing_id" required={false} options={data.wings.map((wing) => ({ value: value(wing, "id"), label: value(wing, "name") }))} />
                      <FormInput label="Class (optional)" name="class_name" required={false} />
                      <FormInput label="Fee name" name="fee_name" />
                      <FormSelect label="Fee type" name="fee_type" options={["admission", "monthly", "yearly", "exam", "other"].map((item) => ({ value: item, label: item }))} />
                      <FormInput label="Amount (₹)" name="amount" type="number" min="0" />
                      <FormInput label="Academic year" name="academic_year" placeholder="2026-27" />
                      <button disabled={busy} className="rounded-full bg-ink px-4 py-3 text-sm font-bold text-white">Add fee structure</button>
                    </form>
                    <form onSubmit={(event) => void submitInsert(event, "fee_breakdowns", (form) => ({
                      fee_structure_id: String(form.get("fee_structure_id") ?? ""),
                      label: String(form.get("label") ?? "").trim(),
                      amount: Number(form.get("amount")),
                      due_month: Number(form.get("due_month")),
                      due_day: Number(form.get("due_day")),
                    }))} className="mt-5 grid gap-3 sm:grid-cols-2">
                      <FormSelect label="Fee structure" name="fee_structure_id" options={data.feeStructures.map((fee) => ({ value: value(fee, "id"), label: `${value(fee, "fee_name")} · ${money(fee.amount)}` }))} />
                      <FormInput label="Breakdown label" name="label" placeholder="Tuition" />
                      <FormInput label="Amount (₹)" name="amount" type="number" min="0" />
                      <FormInput label="Due month (1-12)" name="due_month" type="number" min="1" />
                      <FormInput label="Due day" name="due_day" type="number" min="1" />
                      <button disabled={busy} className="rounded-full bg-leaf px-4 py-3 text-sm font-bold text-white">Add breakdown</button>
                    </form>
                    <div className="mt-5 max-h-60 space-y-3 overflow-auto">{data.feeStructures.map((fee) => (
                      <details key={value(fee, "id")} className="border-t border-ink/10 pt-2 text-sm">
                        <summary className="flex cursor-pointer items-center justify-between gap-3">
                          <span>{value(fee, "fee_name")} · {value(fee, "academic_year")} · {money(fee.amount)}</span>
                          <span className="text-xs font-bold text-leaf">Edit</span>
                        </summary>
                        <form onSubmit={(event) => void submitUpdate(event, "fee_structures", value(fee, "id"), (form) => ({
                          fee_name: String(form.get("fee_name") ?? "").trim(),
                          fee_type: String(form.get("fee_type") ?? "other"),
                          amount: Number(form.get("amount")),
                          academic_year: String(form.get("academic_year") ?? "").trim(),
                          active: form.get("active") === "on",
                        }))} className="mt-3 grid gap-2 sm:grid-cols-2">
                          <FormInput label="Fee name" name="fee_name" defaultValue={value(fee, "fee_name")} />
                          <FormInput label="Academic year" name="academic_year" defaultValue={value(fee, "academic_year")} />
                          <FormSelect label="Fee type" name="fee_type" defaultValue={value(fee, "fee_type")} options={["admission", "monthly", "yearly", "exam", "other"].map((item) => ({ value: item, label: item }))} />
                          <FormInput label="Amount (₹)" name="amount" type="number" min="0" defaultValue={value(fee, "amount")} />
                          <label className="flex items-center gap-2 text-xs font-semibold"><input name="active" type="checkbox" defaultChecked={value(fee, "active") === "true"} /> Active fee</label>
                          <div className="flex gap-2">
                            <button disabled={busy} className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white">Save</button>
                            <button type="button" onClick={() => void deleteRow("fee_structures", value(fee, "id"))} className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-800">Delete</button>
                          </div>
                        </form>
                      </details>
                    ))}</div>
                    <h3 className="mt-5 font-bold text-ink">Fee breakdown lines</h3>
                    <div className="mt-3 max-h-56 space-y-3 overflow-auto">{data.feeBreakdowns.map((line) => (
                      <details key={value(line, "id")} className="border-t border-ink/10 pt-2 text-sm">
                        <summary className="flex cursor-pointer items-center justify-between gap-3">
                          <span>{value(line, "label")} · {money(line.amount)} · due {value(line, "due_month")}/{value(line, "due_day")}</span>
                          <span className="text-xs font-bold text-leaf">Edit</span>
                        </summary>
                        <form onSubmit={(event) => void submitUpdate(event, "fee_breakdowns", value(line, "id"), (form) => ({
                          label: String(form.get("label") ?? "").trim(),
                          amount: Number(form.get("amount")),
                          due_month: Number(form.get("due_month")),
                          due_day: Number(form.get("due_day")),
                        }))} className="mt-3 grid gap-2 sm:grid-cols-2">
                          <FormInput label="Label" name="label" defaultValue={value(line, "label")} />
                          <FormInput label="Amount (₹)" name="amount" type="number" min="0" defaultValue={value(line, "amount")} />
                          <FormInput label="Due month" name="due_month" type="number" min="1" defaultValue={value(line, "due_month")} />
                          <FormInput label="Due day" name="due_day" type="number" min="1" defaultValue={value(line, "due_day")} />
                          <div className="flex gap-2">
                            <button disabled={busy} className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white">Save</button>
                            <button type="button" onClick={() => void deleteRow("fee_breakdowns", value(line, "id"))} className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-800">Delete</button>
                          </div>
                        </form>
                      </details>
                    ))}</div>
                  </Panel>
                </div>
                <Panel title="Staff, schools, and salary overview">
                  {data.staff.length ? <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm">
                    <thead><tr className="border-b border-ink/10 text-xs uppercase text-ink/50"><th className="py-2">Name</th><th>School / wing</th><th>Role</th><th>Status</th><th>Monthly salary</th></tr></thead>
                    <tbody>{data.staff.map((staff) => {
                      const salary = data.compensation.find((item) => value(item, "staff_id") === value(staff, "id"));
                      return <tr key={value(staff, "id")} className="border-b border-ink/5">
                        <td className="py-3 font-semibold">{value(staff, "full_name")}<span className="block text-xs font-normal text-ink/50">{value(staff, "phone")}</span></td>
                        <td>{schoolsById.get(value(staff, "school_id")) ?? value(data.wings.find((wing) => value(wing, "id") === value(staff, "wing_id")) ?? {}, "name")}</td>
                        <td>{value(staff, "designation")}</td><td>{value(staff, "approval_status")}</td><td>{money(salary?.monthly_salary)}</td>
                      </tr>;
                    })}</tbody>
                  </table></div> : <Empty>No staff accounts have been added.</Empty>}
                </Panel>
              </>
            )}

            {["wing_admin", "commerce_admin", "superadmin"].includes(profile.role) && (!isSuperadmin || superadminSection === "programs") && (
              <div className="grid gap-6 xl:grid-cols-2">
                <Panel title="Wing programs and commerce overview">
                  <div className="grid grid-cols-2 gap-3">
                    <Stat label="Orders" value={String(data.orders.length)} icon={CircleDollarSign} />
                    <Stat label="Wing enrollments" value={String(data.wingEnrollments.length)} icon={Users} />
                  </div>
                  {data.orders.length ? <div className="mt-5 space-y-2 text-sm">{data.orders.map((order) => (
                    <div key={value(order, "id")} className="flex justify-between gap-3 border-t border-ink/10 pt-2">
                      <span>{value(order, "order_number")} · {value(order, "order_status")} · {value(order, "payment_status")}</span>
                      <strong>{money(order.total_amount)}</strong>
                    </div>
                  ))}</div> : <Empty>No e-commerce orders have been recorded.</Empty>}
                  {["superadmin", "wing_admin"].includes(profile.role) && (
                    <div className="mt-6 border-t border-ink/10 pt-5">
                      <h3 className="font-bold text-ink">Program student enrollment</h3>
                      {profile.role === "superadmin" ? (
                        <label className="mt-3 block text-sm font-semibold text-ink">
                          Program
                          <select
                            value={selectedWing}
                            onChange={(event) => setSelectedWing(event.target.value)}
                            className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-sm"
                          >
                            <option value="">Select…</option>
                            {programWings.map((wing) => (
                              <option key={value(wing, "id")} value={value(wing, "id")}>{value(wing, "name")}</option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <p className="mt-2 text-sm text-ink/60">
                          {value(data.wings.find((wing) => value(wing, "id") === selectedWing) ?? {}, "name")}
                        </p>
                      )}
                      <form onSubmit={(event) => void submitInsert(event, "wing_enrollments", (form) => ({
                        wing_id: profile.wing_id ?? String(form.get("wing_id") ?? ""),
                        student_id: String(form.get("student_id") ?? ""),
                        status: "active",
                      }))} className="mt-4 grid gap-3 sm:grid-cols-2">
                        {profile.role === "superadmin" && (
                          <input type="hidden" name="wing_id" value={selectedWing} />
                        )}
                        <FormSelect
                          label="Active student"
                          name="student_id"
                          options={availableWingStudents.map((student) => ({
                            value: value(student, "student_id"),
                            label: `${value(student, "student_code")} · ${value(student, "full_name")}`,
                          }))}
                        />
                        <button
                          disabled={busy || !selectedWing || !availableWingStudents.length}
                          className="self-end rounded-full bg-leaf px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
                        >
                          Enroll student
                        </button>
                      </form>
                      <h4 className="mt-5 text-sm font-bold text-ink">Enrollment list</h4>
                      {selectedWingEnrollments.length ? (
                        <div className="mt-2 max-h-60 space-y-2 overflow-auto text-sm">
                          {selectedWingEnrollments.map((enrollment) => {
                            const student = wingStudentById.get(value(enrollment, "student_id"));
                            const nextStatus = value(enrollment, "status") === "active" ? "inactive" : "active";
                            return (
                              <form
                                key={value(enrollment, "id")}
                                onSubmit={(event) => void submitUpdate(event, "wing_enrollments", value(enrollment, "id"), () => ({ status: nextStatus }))}
                                className="flex items-center justify-between gap-3 rounded-lg bg-[#f7f8f4] px-3 py-2"
                              >
                                <span>
                                  {value(student ?? {}, "full_name") || value(enrollment, "student_id")}
                                  <span className="ml-2 text-xs text-ink/55">{value(enrollment, "status")}</span>
                                </span>
                                <button disabled={busy} className="text-xs font-bold text-leaf">
                                  {nextStatus === "active" ? "Reactivate" : "Deactivate"}
                                </button>
                              </form>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="mt-2 text-sm text-ink/55">No students are enrolled in this program yet.</p>
                      )}
                    </div>
                  )}
                </Panel>
                <Panel title="Recent school attendance">
                  {data.attendance.length ? <div className="max-h-72 space-y-2 overflow-auto text-sm">{data.attendance.map((item) => (
                    <div key={value(item, "id")} className="flex justify-between gap-3 border-t border-ink/10 pt-2">
                      <span>{value(studentById.get(value(item, "student_id")) ?? {}, "full_name")} · {sectionName(value(studentById.get(value(item, "student_id")) ?? {}, "class_section_id"))}</span>
                      <span>{textDate(value(item, "attendance_date"))} · {value(item, "status")}</span>
                    </div>
                  ))}</div> : <Empty>No attendance entries yet.</Empty>}
                </Panel>
              </div>
            )}

            {profile.role === "customer" && (
              <Panel title="My orders" description="Orders linked to your customer account.">
                {data.orders.length ? <div className="space-y-3">{data.orders.map((order) => (
                  <div key={value(order, "id")} className="flex items-center justify-between gap-3 rounded-xl bg-[#f7f8f4] p-4 text-sm">
                    <div><p className="font-bold text-ink">{value(order, "order_number")}</p><p className="mt-1 text-ink/55">{value(order, "order_status")} · {value(order, "payment_status")}</p></div>
                    <strong>{money(order.total_amount)}</strong>
                  </div>
                ))}</div> : <Empty>No orders have been linked to your account yet.</Empty>}
              </Panel>
            )}

            {profile.role === "commerce_admin" && (
              <Panel title="E-commerce financial snapshot">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Stat label="Gross orders" value={money(data.orders.filter((order) => value(order, "payment_status") === "paid").reduce((sum, order) => sum + amount(order.total_amount), 0))} icon={CircleDollarSign} />
                  <Stat label="Paid orders" value={String(data.orders.filter((order) => value(order, "payment_status") === "paid").length)} icon={Check} />
                  <Stat label="Pending orders" value={String(data.orders.filter((order) => value(order, "payment_status") === "pending").length)} icon={CalendarDays} />
                </div>
              </Panel>
            )}

            {profile.role === "superadmin" && superadminSection === "programs" && (
              <Panel title="Platform actions" description="Use the school and wing selectors above for scoped administration.">
                <div className="flex flex-wrap gap-3">
                  <Link href="/admin" className="rounded-full bg-ink px-5 py-3 text-sm font-bold text-white">Manage organization news</Link>
                  <a href="#admin" onClick={(event) => event.preventDefault()} className="rounded-full border border-ink/15 px-5 py-3 text-sm font-bold text-ink">All school dashboards are included above</a>
                </div>
              </Panel>
            )}

            <ActionMessage error={messageIsError}>{message}</ActionMessage>
            <div className="border-t border-ink/10 pt-4 text-xs text-ink/45">
              <span className="inline-flex items-center gap-2"><ClipboardCheck size={14} /> Private records are filtered by your PACB role and school scope.</span>
            </div>
          </div>
        )}
          </section>
        </div>
      </div>
    </main>
  );
}
