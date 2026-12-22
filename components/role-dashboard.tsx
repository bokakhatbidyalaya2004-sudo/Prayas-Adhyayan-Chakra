"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Bell,
  Building2,
  BookOpen,
  CalendarDays,
  Check,
  CircleDollarSign,
  ClipboardList,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Filter,
  GraduationCap,
  LayoutDashboard,
  Landmark,
  LogOut,
  Network,
  Newspaper,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Trophy,
  UserRound,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import { matchesAdmissionClass } from "@/lib/admissions";
import type { AdmissionPdfAttachment } from "@/lib/admission-pdf";
import { CHITRAKALA_CLASS_OPTIONS, chitrakalaClassProgression } from "@/lib/chitrakala-classes";
import { SANGEET_CLASS_OPTIONS, SANGEET_INSTRUMENT_OPTIONS, sangeetClassProgression } from "@/lib/sangeet-classes";
import { KABYA_KANON_CLASS_OPTIONS, kabyaKanonClassProgression } from "@/lib/kabya-kanon-classes";
import { ChitrakalaAdminDashboard } from "@/components/chitrakala-admin-dashboard";
import { ChitrakalaStudentTimetable } from "@/components/chitrakala-student-timetable";
import { SangeetKalaAdminDashboard } from "@/components/sangeet-kala-admin-dashboard";
import { SangeetKalaStudentTimetable } from "@/components/sangeet-timetable";
import { KabyaKanonAdminDashboard } from "@/components/kabya-kanon-admin-dashboard";
import { KabyaKanonStudentTimetable } from "@/components/kabya-kanon-timetable";
import { AmarPatherAdmin } from "@/components/amar-pather-admin";
import { AMAR_PATHER_WING_ID } from "@/lib/amar-pather";
import { PrayasBookRallyAdmin } from "@/components/prayas-book-rally-admin";
import { PRAYAS_BOOK_RALLY_WING_ID } from "@/lib/prayas-book-rally";
import { PrayasBookRallyCustomerAccount } from "@/components/prayas-book-rally-customer-account";
import { PRAYAS_PUBLICATION_WING_ID } from "@/lib/prayas-publication";
import { PrayasPublicationCustomerAccount } from "@/components/prayas-publication-customer-account";
import {
  academicStartYearForDate,
  marchAnnualFeeDueDate,
  monthlyFeeDueDate,
  monthlyLateFine,
  schoolMonthlyFeeWindowStartYear,
  schoolCalendarDate,
} from "@/lib/fees";
import { SCHOOL_FEE_CLASS_OPTIONS, schoolFeeClassForAcademicOffset } from "@/lib/school-fees";
import NewsAdministration from "@/components/news-administration";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { AdmitCardManager } from "@/components/admit-card-manager";
import { SchoolAdmitCard } from "@/components/school-admit-card";
import { SchoolMarksheetBuilder } from "@/components/school-marksheet-builder";
import { SchoolClassFeeBreakdownManager } from "@/components/school-class-fee-breakdown-manager";
import { DepartmentFundManagement } from "@/components/department-fund-management";
import { safeHttpUrl } from "@/lib/news";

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
  withdrawalRequests: Row[];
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
  admissions: [], admissionDocuments: [], admissionPayments: [], withdrawalRequests: [], payments: [], invoices: [], timetable: [], subjects: [],
  expenses: [], notifications: [], documents: [], feeStructures: [],
  feeBreakdowns: [], orders: [], wingEnrollments: [], attendance: [],
};

const CHITRAKALA_WING_ID = "bokakhat-chitrakala-bidyalay";
const SANGEET_WING_ID = "sangeet-kala-academy";
const KABYA_KANON_WING_ID = "prayas-kabya-kanon";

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
const SENIOR_SCHOOL_FEE_CLASS_OPTIONS = [
  "XI-SCIENCE", "XI-ARTS", "XI-COMMERCE",
  "XII-SCIENCE", "XII-ARTS", "XII-COMMERCE",
];
const COMPUTER_EDUCATION_COURSE_OPTIONS = [
  "WEB DEVELOPMENT",
  "DATA SCIENCE",
  "ARTIFICIAL INTELLIGENCE (AI)",
  "MACHINE LEARNING",
  "APP DEVELOPMENT",
  "GAME DEVELOPMENT",
];
const SANGEET_FEE_COLUMNS = [
  { value: "admission", label: "Admission fee" },
  { value: "monthly", label: "Monthly fee" },
];
const SCHOOL_SECTION_OPTIONS = ["A", "B", "C", "D", "E"];
const SCHOOL_FEE_COLUMNS = [
  { value: "monthly", label: "Monthly fee" },
  { value: "admission", label: "Admission fee" },
  { value: "yearly", label: "Yearly fee" },
  { value: "exam", label: "Exam fee" },
];
const SENIOR_INSTALLMENT_COLUMNS = [
  { value: "installment-1", label: "Installment 1" },
  { value: "installment-2", label: "Installment 2" },
  { value: "installment-3", label: "Installment 3" },
];

function schoolFeeClassLabel(className: string): string {
  const [grade, stream] = className.split("-");
  return stream ? `${grade} ${stream[0]}${stream.slice(1).toLowerCase()}` : className;
}

function sangeetFeeKey(className: string, instrument: string, feeType: string): string {
  return `${className}|${instrument}|${feeType}`;
}

function currentAcademicYear(): string {
  const now = new Date();
  const startYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return academicYearFromStart(startYear);
}

function academicYearFromStart(startYear: number): string {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}
const SCHOOL_ADMIN_SECTION_TITLES: Record<string, string> = {
  dashboard: "Dashboard",
  applications: "Applications",
  students: "Students",
  "fee-payments": "Fee Payments",
  "fee-breakdown": "Fee Breakdown",
  "admit-cards": "Admit Cards",
  marksheets: "Marksheets",
  "teachers-staff": "Teachers and Staff",
  classes: "Classes",
  subjects: "Subjects",
  timetable: "Time Table",
  notifications: "Notification",
  rankers: "Rankers",
  news: "News",
};
const SCHOOL_LOGOS_BY_ID: Record<string, string> = {
  "bokakhat-jatiya-bidyalay": "/images/SCHOOLS/s1l.png",
  "mohuramukh-jatiya-bidyalay": "/images/SCHOOLS/s2l.jpg",
  "brahmaputra-jatiya-bidyalay": "/images/SCHOOLS/s2l.jpg",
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

function textDate(input: string): string {
  if (!input) return "—";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(input);
  return Number.isNaN(date.getTime())
    ? input
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

type ScheduledFee = {
  id: string;
  description: string;
  period: string;
  dueDate: string;
  amount: number;
  feeType: string;
  lateFeeAmount?: number;
  lateDays?: number;
  invoiceId?: string;
  paymentStatus?: string;
  notConfigured?: boolean;
  payable?: boolean;
  availableIn?: string;
  academicStartYear?: number;
  sequenceOrder?: number;
};

function isSeniorSchoolClass(className: string): boolean {
  return /^(XI|XII)-(SCIENCE|ARTS|COMMERCE)$/i.test(className);
}

function schoolClassProgression(className: string): string[] {
  const seniorClass = /^(XI|XII)-(SCIENCE|ARTS|COMMERCE)$/i.exec(className.trim());
  if (seniorClass) {
    const stream = seniorClass[2].toUpperCase();
    return seniorClass[1].toUpperCase() === "XI"
      ? [`XI-${stream}`, `XII-${stream}`]
      : [`XII-${stream}`];
  }

  const gradeIndex = SCHOOL_FEE_CLASS_OPTIONS.findIndex(
    (grade) => grade.toLowerCase() === className.trim().toLowerCase(),
  );
  return gradeIndex >= 0 ? SCHOOL_FEE_CLASS_OPTIONS.slice(gradeIndex) : [className];
}

function studentClassProgression(className: string, scopeId: string, scopeColumn: "school_id" | "wing_id"): string[] {
  if (scopeColumn === "wing_id" && scopeId === CHITRAKALA_WING_ID) {
    return chitrakalaClassProgression(className);
  }
  if (scopeColumn === "wing_id" && scopeId === "sangeet-kala-academy") {
    return sangeetClassProgression(className);
  }
  if (scopeColumn === "wing_id" && scopeId === KABYA_KANON_WING_ID) {
    return kabyaKanonClassProgression(className);
  }
  return schoolClassProgression(className);
}

function feeScheduleReference(id: string): string {
  return `fee-schedule|${id}`;
}

function scheduledPaymentLabel(payment: Row): string {
  const [prefix, scheduleId] = value(payment, "reference_number").split("|");
  if (prefix !== "fee-schedule" || !scheduleId) return "";
  const [feeKey, period] = scheduleId.split(":");
  if (feeKey === "monthly") {
    const [year, month] = period.split("-").map(Number);
    if (year && month) {
      return `Monthly fee · ${new Date(year, month - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}`;
    }
  }
  if (feeKey === "yearly") {
    const dueYear = Number(period.slice(0, 4));
    const startYear = period.slice(5, 7) === "04" ? dueYear : dueYear - 1;
    if (dueYear) return `Yearly fee · Academic year ${academicYearFromStart(startYear)}`;
  }
  const installment = feeKey.match(/^installment-(\d+)$/);
  if (installment && period) {
    return `Installment ${installment[1]} · Academic year ${period}`;
  }
  return "";
}

function paymentReferenceDetails(payment: Row): string {
  const reference = value(payment, "reference_number");
  return reference.startsWith("fee-schedule|")
    ? reference.split("|").slice(2).join("|")
    : reference;
}

function scheduledFeesForStudent(
  scopeId: string,
  scopeColumn: "school_id" | "wing_id",
  className: string,
  feeStructures: Row[],
  feeBreakdowns: Row[],
  invoices: Row[],
  payments: Row[],
  now: Date,
  enrollmentDate: string,
  feeName?: string,
): ScheduledFee[] {
  const schoolToday = schoolCalendarDate(now);
  const currentAcademicStartYear = schoolToday.month >= 4 ? schoolToday.year : schoolToday.year - 1;
  const nextMarchYear = schoolMonthlyFeeWindowStartYear(
    schoolToday.year,
    schoolToday.month,
    schoolToday.day,
  );
  const programScheduleStart = scopeColumn === "wing_id" && [SANGEET_WING_ID, KABYA_KANON_WING_ID].includes(scopeId)
    ? new Date(nextMarchYear, 2, 1)
    : null;
  const programScheduleEnd = programScheduleStart
    ? new Date(nextMarchYear + 1, 3, 1)
    : null;
  const hasInvoiceForPeriod = (feeType: string, year: number, month: number, excludeInstallments = false) =>
    invoices.some((invoice) => {
      const dueDate = value(invoice, "due_date");
      return value(invoice, "fee_type") === feeType
        && dueDate.startsWith(`${year}-${String(month + 1).padStart(2, "0")}-`)
        && (!excludeInstallments || !/installment/i.test(value(invoice, "description")));
    });
  const relatedPayments = (id: string) => payments.filter((payment) => {
    const reference = value(payment, "reference_number");
    const marker = feeScheduleReference(id);
    return reference === marker || reference.startsWith(`${marker}|`);
  });
  const paymentStatusFor = (id: string) => {
    const related = relatedPayments(id);
    if (related.some((payment) => value(payment, "status") === "approved")) return "approved";
    return related.some((payment) => value(payment, "status") === "pending")
      ? "pending"
      : related.some((payment) => value(payment, "status") === "declined")
        ? "declined"
        : "";
  };
  const result: ScheduledFee[] = [];
  const enrollmentCalendarDate = schoolCalendarDate(new Date(enrollmentDate));
  const enrollmentAcademicStartYear = academicStartYearForDate(enrollmentCalendarDate.date);

  if (scopeColumn === "school_id") {
    const cycleStartYear = schoolMonthlyFeeWindowStartYear(
      schoolToday.year,
      schoolToday.month,
      schoolToday.day,
    );
    const cycleStart = new Date(cycleStartYear, 2, 1);
    const cycleEnd = new Date(cycleStartYear + 1, 2, 1);
    const enrollmentMonthStart = new Date(
      enrollmentCalendarDate.year,
      enrollmentCalendarDate.month - 1,
      1,
    );
    const monthCursor = enrollmentMonthStart > cycleStart ? enrollmentMonthStart : cycleStart;
    while (monthCursor < cycleEnd) {
      const year = monthCursor.getFullYear();
      const month = monthCursor.getMonth();
      const startOfMonth = `${year}-${String(month + 1).padStart(2, "0")}-01`;
      const feeAcademicStartYear = academicStartYearForDate(startOfMonth);
      const feeClassName = feeAcademicStartYear === null
        ? null
        : schoolFeeClassForAcademicOffset(className, feeAcademicStartYear - currentAcademicStartYear);
      const monthlyFee = feeClassName && !isSeniorSchoolClass(feeClassName)
        ? feeStructures
          .filter((fee) =>
            value(fee, "school_id") === scopeId
            && value(fee, "class_name") === feeClassName
            && value(fee, "fee_type") === "monthly"
            && value(fee, "active") === "true",
          )
          .sort((left, right) => value(right, "academic_year").localeCompare(value(left, "academic_year")))[0]
        : undefined;
      const monthlyAmount = amount(monthlyFee?.amount);
      if (monthlyFee && monthlyAmount > 0 && feeAcademicStartYear !== null) {
        const dueDate = monthlyFeeDueDate(year, month + 1);
        const id = `monthly:${dueDate}`;
        const paymentStatus = paymentStatusFor(id);
        if (!hasInvoiceForPeriod("monthly", year, month) && paymentStatus !== "approved") {
          const lateFine = monthlyLateFine(dueDate, schoolToday.date, enrollmentCalendarDate.date);
          result.push({
            id,
            description: value(monthlyFee, "fee_name") || "Monthly fee",
            period: `${monthCursor.toLocaleDateString("en-IN", { month: "long", year: "numeric" })} · Due ${textDate(dueDate)}`,
            dueDate,
            amount: monthlyAmount + lateFine.amount,
            feeType: "monthly",
            paymentStatus,
            lateFeeAmount: lateFine.amount,
            lateDays: lateFine.days,
            payable: true,
            availableIn: academicYearFromStart(feeAcademicStartYear),
          });
        }
      }
      monthCursor.setMonth(monthCursor.getMonth() + 1);
    }
  }

  for (const [gradeIndex, scheduledClassName] of studentClassProgression(className, scopeId, scopeColumn).entries()) {
    const academicStartYear = currentAcademicStartYear + gradeIndex;
    const academicYear = academicYearFromStart(academicStartYear);
    const payable = academicStartYear === currentAcademicStartYear;
    const activeFees = feeStructures
      .filter((fee) =>
        value(fee, scopeColumn) === scopeId
        && value(fee, "class_name") === scheduledClassName
        && (!feeName || value(fee, "fee_name") === feeName)
        && value(fee, "active") === "true",
      )
      .sort((left, right) => value(right, "academic_year").localeCompare(value(left, "academic_year")));
    const monthlyFee = scopeColumn === "school_id" || isSeniorSchoolClass(scheduledClassName)
      ? undefined
      : activeFees.find((fee) => value(fee, "fee_type") === "monthly");
    const yearlyFee = activeFees.find((fee) => value(fee, "fee_type") === "yearly");
    const nextAcademicYear = new Date(academicStartYear + 1, 3, 1);
    const academicYearStart = new Date(academicStartYear, 3, 1);

    if (scopeColumn === "wing_id" && ((monthlyFee && amount(monthlyFee.amount) > 0) || programScheduleStart)) {
      const enrollmentMonthStart = new Date(
        enrollmentCalendarDate.year,
        enrollmentCalendarDate.month - 1,
        1,
      );
      let monthCursor = enrollmentMonthStart > academicYearStart
        ? enrollmentMonthStart
        : academicYearStart;
      if (programScheduleStart && programScheduleStart > monthCursor) {
        monthCursor = new Date(programScheduleStart);
      }
      const monthlyScheduleEnd = programScheduleEnd && programScheduleEnd < nextAcademicYear
        ? programScheduleEnd
        : nextAcademicYear;
      while (monthCursor < monthlyScheduleEnd) {
        const year = monthCursor.getFullYear();
        const month = monthCursor.getMonth();
        const dueDate = monthlyFeeDueDate(year, month + 1);
        const id = `monthly:${dueDate}`;
        const paymentStatus = paymentStatusFor(id);
        const enrolledAfterDueDate = scopeColumn === "wing_id" && dueDate < enrollmentCalendarDate.date;
        if (!enrolledAfterDueDate && !hasInvoiceForPeriod("monthly", year, month) && paymentStatus !== "approved") {
          const monthlyAmount = amount(monthlyFee?.amount);
          const isConfigured = monthlyAmount > 0;
          const lateFine = isConfigured
            ? monthlyLateFine(dueDate, schoolToday.date, enrollmentCalendarDate.date)
            : { days: 0, amount: 0 };
          const description = scopeColumn === "wing_id" && scopeId === SANGEET_WING_ID
            ? `Monthly fee · ${feeName || value(monthlyFee ?? {}, "fee_name")}`
            : value(monthlyFee ?? {}, "fee_name") || "Monthly fee";
          result.push({
            id,
            description,
            period: `${monthCursor.toLocaleDateString("en-IN", { month: "long", year: "numeric" })} · Due ${textDate(dueDate)}`,
            dueDate,
            amount: isConfigured ? monthlyAmount + lateFine.amount : 0,
            feeType: "monthly",
            notConfigured: !isConfigured,
            paymentStatus,
            lateFeeAmount: lateFine.amount,
            lateDays: lateFine.days,
            payable: isConfigured && (payable || (
              scopeColumn === "wing_id"
              && [CHITRAKALA_WING_ID, SANGEET_WING_ID, KABYA_KANON_WING_ID].includes(scopeId)
              && academicStartYear === currentAcademicStartYear + 1
            )),
            availableIn: academicYear,
          });
        }
        monthCursor.setMonth(monthCursor.getMonth() + 1);
      }
    }

    if (!yearlyFee || (scopeColumn === "school_id" && academicStartYear !== currentAcademicStartYear)) {
      continue;
    }

    const dueYear = academicStartYear + 1;
    const dueDate = marchAnnualFeeDueDate(dueYear);
    if (isSeniorSchoolClass(scheduledClassName)) {
      const separateYearlyAmount = amount(yearlyFee.annual_fee_amount);
      const yearlyId = `yearly:${dueDate}`;
      const yearlyPaymentStatus = paymentStatusFor(yearlyId);
      if (
        academicStartYear !== enrollmentAcademicStartYear
        && !hasInvoiceForPeriod("yearly", dueYear, 2, true)
        && yearlyPaymentStatus !== "approved"
      ) {
        result.push({
          id: yearlyId,
          description: "Yearly fee",
          period: `March ${dueYear} · Academic year ${academicYear}`,
          dueDate,
          amount: separateYearlyAmount,
          feeType: "yearly",
          paymentStatus: yearlyPaymentStatus,
          notConfigured: separateYearlyAmount <= 0,
          payable,
          availableIn: academicYear,
          academicStartYear,
          sequenceOrder: 0,
        });
      }

      const breakdowns = feeBreakdowns
        .filter((line) => value(line, "fee_structure_id") === value(yearlyFee, "id"))
        .sort((left, right) => value(left, "label").localeCompare(value(right, "label"), undefined, { numeric: true }));
      for (const [index, breakdown] of breakdowns.entries()) {
        const installmentLabel = value(breakdown, "label") || `Installment ${index + 1}`;
        const installmentNumber = installmentLabel.match(/\d+/)?.[0] ?? String(index + 1);
        const id = `installment-${installmentNumber}:${academicYear}`;
        const dueMonth = Number(value(breakdown, "due_month"));
        let installmentDueDate = `${academicStartYear}-04-01`;
        if (dueMonth >= 1 && dueMonth <= 12) {
          const installmentYear = dueMonth >= 4 ? academicStartYear : academicStartYear + 1;
          const dueDay = Math.max(1, Number(value(breakdown, "due_day")) || 1);
          installmentDueDate = `${installmentYear}-${String(dueMonth).padStart(2, "0")}-${String(dueDay).padStart(2, "0")}`;
        }
        const paymentStatus = paymentStatusFor(id);
        const hasMatchingInvoice = invoices.some((invoice) => {
          const description = value(invoice, "description").toLowerCase();
          return value(invoice, "fee_type") === "yearly"
            && description.includes(installmentLabel.toLowerCase())
            && description.includes(academicYear.toLowerCase());
        });
        if (
          amount(breakdown.amount) > 0
          && !hasMatchingInvoice
          && paymentStatus !== "approved"
        ) {
          result.push({
            id,
            description: installmentLabel,
            period: `Academic year ${academicYear} · Due ${textDate(installmentDueDate)}`,
            dueDate: installmentDueDate,
            amount: amount(breakdown.amount),
            feeType: "yearly",
            paymentStatus,
            payable,
            availableIn: academicYear,
            academicStartYear,
            sequenceOrder: Number(installmentNumber),
          });
        }
      }
    } else if (
      academicStartYear !== enrollmentAcademicStartYear
      && amount(yearlyFee.amount) > 0
    ) {
      const id = `yearly:${dueDate}`;
      const paymentStatus = paymentStatusFor(id);
      if (!hasInvoiceForPeriod("yearly", dueYear, 2) && paymentStatus !== "approved") {
        result.push({
          id,
          description: value(yearlyFee, "fee_name") || "Yearly fee",
          period: `March ${dueYear} · Academic year ${academicYear}`,
          dueDate,
          amount: amount(yearlyFee.amount),
          feeType: "yearly",
          paymentStatus,
          payable,
          availableIn: academicYear,
        });
      }
    }
  }

  return result.sort((left, right) =>
    left.dueDate.localeCompare(right.dueDate) || left.id.localeCompare(right.id, undefined, { numeric: true }),
  );
}

function ActionMessage({ children, error = false }: { children: string; error?: boolean }) {
  if (!children) return null;
  return (
    <p role={error ? "alert" : "status"} className={`mt-4 rounded-xl px-4 py-3 text-sm ${error ? "bg-red-50 text-red-800" : "bg-[#fff5f6] text-ink"}`}>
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
  return <p className="rounded-xl bg-[#ffffff] px-4 py-5 text-sm text-ink/55">{children}</p>;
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

export function RoleDashboard({
  profile,
  email,
  customerStore,
}: {
  profile: Profile;
  email: string;
  customerStore?: "amar-pather" | "prayas-book-rally" | "prayas-publication";
}) {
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
  const [attendanceStatuses, setAttendanceStatuses] = useState<Record<string, "present" | "absent">>({});
  const [selectedWing, setSelectedWing] = useState(profile.wing_id ?? "");
  const [selectedSchoolId, setSelectedSchoolId] = useState("");
  const [superadminSection, setSuperadminSection] = useState("overview");
  const [schoolAdminSection, setSchoolAdminSection] = useState("dashboard");
  const [adminTimetableSection, setAdminTimetableSection] = useState("");
  const [timetableEntrySectionId, setTimetableEntrySectionId] = useState("");
  const [timetableEntrySubjectId, setTimetableEntrySubjectId] = useState("");
  const [summaryPeriod, setSummaryPeriod] = useState<"day" | "week" | "month" | "year">("month");
  const [feeSetupTarget, setFeeSetupTarget] = useState("all-schools");
  const [sharedSchoolFees, setSharedSchoolFees] = useState<Record<string, Record<string, string>>>({});
  const [sharedSeniorSchoolFees, setSharedSeniorSchoolFees] = useState<Record<string, Record<string, string>>>({});
  const [sangeetFees, setSangeetFees] = useState<Record<string, string>>({});
  const [kabyaKanonFees, setKabyaKanonFees] = useState<Record<string, string>>({});
  const [chitrakalaFees, setChitrakalaFees] = useState<Record<string, Record<string, string>>>({});
  const [computerEducationFees, setComputerEducationFees] = useState<Record<string, Record<string, string>>>({});
  const [studentColumnFilters, setStudentColumnFilters] = useState<Record<string, string>>({});
  const [openStudentColumnFilters, setOpenStudentColumnFilters] = useState<Record<string, boolean>>({});
  const [paymentColumnFilters, setPaymentColumnFilters] = useState<Record<string, string>>({});
  const [openPaymentColumnFilters, setOpenPaymentColumnFilters] = useState<Record<string, boolean>>({});
  const [selectedFeePaymentId, setSelectedFeePaymentId] = useState("");
  const [feePaymentReference, setFeePaymentReference] = useState("");
  const [withdrawalReason, setWithdrawalReason] = useState("");
  const [applicationNameFilter, setApplicationNameFilter] = useState("");
  const [applicationClassFilter, setApplicationClassFilter] = useState("");
  const [showApplicationNameFilter, setShowApplicationNameFilter] = useState(false);
  const [showApplicationClassFilter, setShowApplicationClassFilter] = useState(false);
  const [wingStudentOptions, setWingStudentOptions] = useState<Row[]>([]);

  const data = useMemo(() => {
    if (profile.role === "wing_admin" && profile.wing_id === CHITRAKALA_WING_ID) {
      const admissions = allData.admissions.filter((admission) => value(admission, "wing_id") === CHITRAKALA_WING_ID);
      const admissionIds = new Set(admissions.map((admission) => value(admission, "id")));
      const students = allData.students.filter((student) =>
        value(student, "wing_id") === CHITRAKALA_WING_ID
        && admissionIds.has(value(student, "admission_id")),
      );
      const studentIds = new Set(students.map((student) => value(student, "id")));

      return {
        ...allData,
        admissions,
        admissionDocuments: allData.admissionDocuments.filter((document) => admissionIds.has(value(document, "admission_id"))),
        admissionPayments: allData.admissionPayments.filter((payment) => admissionIds.has(value(payment, "admission_id"))),
        students,
        withdrawalRequests: allData.withdrawalRequests.filter((request) => studentIds.has(value(request, "student_id"))),
        payments: allData.payments.filter((payment) =>
          value(payment, "wing_id") === CHITRAKALA_WING_ID
          && studentIds.has(value(payment, "student_id")),
        ),
        invoices: allData.invoices.filter((invoice) => studentIds.has(value(invoice, "student_id"))),
        documents: allData.documents.filter((document) => studentIds.has(value(document, "student_id"))),
        wingEnrollments: allData.wingEnrollments.filter((enrollment) =>
          value(enrollment, "wing_id") === CHITRAKALA_WING_ID
          && studentIds.has(value(enrollment, "student_id")),
        ),
        attendance: allData.attendance.filter((record) => studentIds.has(value(record, "student_id"))),
      };
    }

    if (profile.role === "wing_admin" && profile.wing_id === SANGEET_WING_ID) {
      const admissions = allData.admissions.filter((admission) => value(admission, "wing_id") === SANGEET_WING_ID);
      const admissionIds = new Set(admissions.map((admission) => value(admission, "id")));
      const students = allData.students.filter((student) => value(student, "wing_id") === SANGEET_WING_ID);
      const studentIds = new Set(students.map((student) => value(student, "id")));
      const feeStructures = allData.feeStructures.filter((fee) => value(fee, "wing_id") === SANGEET_WING_ID);
      const feeStructureIds = new Set(feeStructures.map((fee) => value(fee, "id")));

      return {
        ...allData,
        admissions,
        admissionDocuments: allData.admissionDocuments.filter((document) => admissionIds.has(value(document, "admission_id"))),
        admissionPayments: allData.admissionPayments.filter((payment) => admissionIds.has(value(payment, "admission_id"))),
        students,
        withdrawalRequests: allData.withdrawalRequests.filter((request) => studentIds.has(value(request, "student_id"))),
        payments: allData.payments.filter((payment) =>
          value(payment, "wing_id") === SANGEET_WING_ID
          && studentIds.has(value(payment, "student_id")),
        ),
        invoices: allData.invoices.filter((invoice) => studentIds.has(value(invoice, "student_id"))),
        documents: allData.documents.filter((document) => studentIds.has(value(document, "student_id"))),
        feeStructures,
        feeBreakdowns: allData.feeBreakdowns.filter((line) => feeStructureIds.has(value(line, "fee_structure_id"))),
        orders: allData.orders.filter((order) => value(order, "wing_id") === SANGEET_WING_ID),
        wingEnrollments: allData.wingEnrollments.filter((enrollment) =>
          value(enrollment, "wing_id") === SANGEET_WING_ID
          && studentIds.has(value(enrollment, "student_id")),
        ),
        expenses: allData.expenses.filter((expense) => value(expense, "wing_id") === SANGEET_WING_ID),
        attendance: allData.attendance.filter((record) => studentIds.has(value(record, "student_id"))),
      };
    }

    if (profile.role === "wing_admin" && profile.wing_id === KABYA_KANON_WING_ID) {
      const admissions = allData.admissions.filter((admission) => value(admission, "wing_id") === KABYA_KANON_WING_ID);
      const students = allData.students.filter((student) => value(student, "wing_id") === KABYA_KANON_WING_ID);
      const studentIds = new Set(students.map((student) => value(student, "id")));
      const feeStructures = allData.feeStructures.filter((fee) => value(fee, "wing_id") === KABYA_KANON_WING_ID);
      const feeStructureIds = new Set(feeStructures.map((fee) => value(fee, "id")));
      return {
        ...allData,
        admissions,
        students,
        admissionPayments: [],
        payments: allData.payments.filter((payment) =>
          value(payment, "wing_id") === KABYA_KANON_WING_ID
          && studentIds.has(value(payment, "student_id")),
        ),
        invoices: allData.invoices.filter((invoice) => studentIds.has(value(invoice, "student_id"))),
        feeStructures,
        feeBreakdowns: allData.feeBreakdowns.filter((line) => feeStructureIds.has(value(line, "fee_structure_id"))),
        expenses: allData.expenses.filter((expense) => value(expense, "wing_id") === KABYA_KANON_WING_ID),
        wingEnrollments: allData.wingEnrollments.filter((enrollment) =>
          value(enrollment, "wing_id") === KABYA_KANON_WING_ID
          && studentIds.has(value(enrollment, "student_id")),
        ),
      };
    }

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
      withdrawalRequests: allData.withdrawalRequests.filter((request) => studentIds.has(value(request, "student_id"))),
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
  }, [allData, profile.role, profile.wing_id, selectedSchoolId]);

  const refresh = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      setMessage("Supabase is not configured.");
      setMessageIsError(true);
      return;
    }
    setLoading(true);
    setSummary(null);

    const fetchAllPages = async (
      queryForPage: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>,
    ) => {
      const pageSize = 500;
      const rows: unknown[] = [];
      for (let from = 0; ; from += pageSize) {
        const { data: page, error } = await queryForPage(from, from + pageSize - 1);
        if (error) return { data: null, error };
        const fetchedRows = page ?? [];
        rows.push(...fetchedRows);
        if (fetchedRows.length < pageSize) return { data: rows, error: null };
      }
    };

    const requests: Array<[keyof DashboardData, PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>]> = [
      ["schools", profile.role === "school_admin"
        ? Promise.resolve({ data: [], error: null })
        : supabase.from("schools").select("id, name").eq("active", true).order("name")],
      ["wings", supabase.from("wings").select("id, name, kind").eq("active", true).order("name")],
      ["sections", supabase.from("class_sections").select("id, school_id, class_name, section_name, active").order("class_name").limit(300)],
      ["students", profile.role === "wing_admin" && [SANGEET_WING_ID, KABYA_KANON_WING_ID].includes(profile.wing_id ?? "")
        ? Promise.resolve({ data: [], error: null })
        : fetchAllPages((from, to) => supabase.from("students").select("id, user_id, admission_id, student_code, full_name, phone, date_of_birth, guardian_name, guardian_phone, school_id, wing_id, class_section_id, class_name, instrument, roll_number, admission_year, status, created_at").order("full_name").order("id").range(from, to))],
      ["staff", supabase.from("staff").select("id, user_id, school_id, wing_id, full_name, phone, email, designation, employment_type, approval_status, active").order("full_name").limit(500)],
      ["compensation", supabase.from("staff_compensation").select("staff_id, monthly_salary, effective_from").order("effective_from", { ascending: false }).limit(500)],
      ["admissions", profile.role === "wing_admin" && [SANGEET_WING_ID, KABYA_KANON_WING_ID].includes(profile.wing_id ?? "")
        ? Promise.resolve({ data: [], error: null })
        : fetchAllPages((from, to) => supabase.from("admissions").select("id, school_id, wing_id, applicant_name, date_of_birth, phone, guardian_name, guardian_phone, requested_class, requested_instrument, requested_stream, father_name, mother_name, gender, aadhaar_last4, caste_category, email, address, pin_code, father_guardian_income, mother_guardian_income, transport_required, hostel_required, class_x_details, stream_subjects, status, created_at").order("created_at", { ascending: false }).order("id").range(from, to))],
      ["admissionDocuments", supabase.from("admission_documents").select("id, admission_id, document_type, storage_path, created_at").order("created_at", { ascending: false }).limit(1000)],
      ["admissionPayments", profile.role === "wing_admin" && [SANGEET_WING_ID, KABYA_KANON_WING_ID].includes(profile.wing_id ?? "")
        ? Promise.resolve({ data: [], error: null })
        : supabase.from("admission_payments").select("id, admission_id, school_id, wing_id, amount, method, reference_number, proof_path, status, created_at").order("created_at", { ascending: false }).limit(500)],
      ["withdrawalRequests", supabase.from("student_withdrawal_requests").select("id, student_id, school_id, reason, status, reviewed_by, reviewed_at, created_at").order("created_at", { ascending: false }).limit(500)],
      ["payments", profile.role === "wing_admin" && [SANGEET_WING_ID, KABYA_KANON_WING_ID].includes(profile.wing_id ?? "")
        ? Promise.resolve({ data: [], error: null })
        : profile.role === "wing_admin"
          ? fetchAllPages((from, to) => supabase.from("payments").select("id, student_id, invoice_id, school_id, wing_id, amount, payment_type, method, reference_number, status, payment_date, submitted_by, created_at").order("created_at", { ascending: false }).order("id").range(from, to))
        : supabase.from("payments").select("id, student_id, invoice_id, school_id, wing_id, amount, payment_type, method, reference_number, status, payment_date, submitted_by, created_at").order("created_at", { ascending: false }).limit(500)],
      ["invoices", supabase.from("student_invoices").select("id, student_id, fee_structure_id, fee_type, description, amount_due, late_fee_amount, due_date, status, created_at").order("due_date").limit(500)],
      ["timetable", supabase.from("timetable_slots").select("id, school_id, class_section_id, subject_id, teacher_id, weekday, period_number, starts_at, ends_at, room").order("weekday").order("period_number").limit(500)],
      ["subjects", fetchAllPages((from, to) => supabase
        .from("subjects")
        .select("id, school_id, class_section_id, name")
        .order("name")
        .order("id")
        .range(from, to))],
      ["expenses", supabase.from("expenses").select("id, school_id, wing_id, description, category, amount, method, expense_date, created_at").order("expense_date", { ascending: false }).limit(500)],
      ["notifications", supabase.from("school_notifications").select("id, school_id, title, link_url, audience, published, created_at").order("created_at", { ascending: false }).limit(100)],
      ["documents", supabase.from("student_documents").select("id, student_id, document_type, title, storage_path, created_at").order("created_at", { ascending: false }).limit(200)],
      ["feeStructures", profile.role === "student" && [SANGEET_WING_ID, KABYA_KANON_WING_ID].includes(profile.wing_id ?? "")
        ? Promise.resolve({ data: [], error: null })
        : fetchAllPages((from, to) => supabase.from("fee_structures").select("id, school_id, wing_id, class_name, fee_name, fee_type, amount, annual_fee_amount, academic_year, active").order("academic_year", { ascending: false }).order("id").range(from, to))],
      ["feeBreakdowns", fetchAllPages((from, to) => supabase.from("fee_breakdowns").select("id, fee_structure_id, label, amount, due_month, due_day").order("due_month").order("id").range(from, to))],
      ["orders", profile.role === "customer"
        ? supabase.from("ecommerce_orders")
          .select(customerStore === "prayas-book-rally"
            ? "id, wing_id, customer_id, order_number, total_amount, payment_status, order_status, created_at"
            : customerStore === "prayas-publication"
              ? "id, wing_id, customer_id, order_number, total_amount, payment_status, order_status, created_at, items:prayas_publication_order_items(id, book_name, author_name, quantity, unit_price, line_total)"
              : "id, wing_id, customer_id, order_number, total_amount, payment_status, order_status, created_at, ecommerce_order_items(id, product_name, quantity, unit_price, line_total, product:amar_pather_products(image_url))")
          .eq("customer_id", profile.id)
          .eq("wing_id", customerStore === "prayas-book-rally"
            ? PRAYAS_BOOK_RALLY_WING_ID
            : customerStore === "prayas-publication"
              ? PRAYAS_PUBLICATION_WING_ID
              : AMAR_PATHER_WING_ID)
          .order("created_at", { ascending: false })
          .limit(500)
        : supabase.from("ecommerce_orders")
          .select("id, wing_id, customer_id, order_number, total_amount, payment_status, order_status, created_at")
          .order("created_at", { ascending: false })
          .limit(500)],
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
    if (profile.role === "wing_admin" && profile.wing_id === SANGEET_WING_ID) {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        errors.push(sessionError?.message ?? "Sign in again to load Sangeet applications.");
      } else {
        try {
          const response = await fetch("/api/management/sangeet/admissions", {
            headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
            cache: "no-store",
          });
          const result = await response.json() as { admissions?: Row[]; students?: Row[]; payments?: Row[]; error?: string };
          if (!response.ok) {
            errors.push(result.error ?? "Sangeet applications could not be loaded.");
          } else {
            const applications = result.admissions ?? [];
            nextData.admissions = applications;
            nextData.students = result.students ?? [];
            nextData.payments = result.payments ?? [];
            nextData.admissionPayments = applications.flatMap((admission) => {
              const payment = objectValue(admission.payment);
              return Object.keys(payment).length
                ? [{ ...payment, admission_id: value(admission, "id"), wing_id: SANGEET_WING_ID }]
                : [];
            });
          }
        } catch (requestError) {
          errors.push(requestError instanceof Error ? requestError.message : "Sangeet applications could not be loaded.");
        }
      }
    }
    if (profile.role === "wing_admin" && profile.wing_id === KABYA_KANON_WING_ID) {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        errors.push(sessionError?.message ?? "Sign in again to load Kabya Kanon records.");
      } else {
        try {
          const response = await fetch("/api/management/kabya-kanon/admissions", {
            headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
            cache: "no-store",
          });
          const result = await response.json() as {
            admissions?: Row[];
            students?: Row[];
            payments?: Row[];
            feeStructures?: Row[];
            expenses?: Row[];
            wingEnrollments?: Row[];
            warnings?: string[];
            error?: string;
          };
          if (!response.ok) {
            errors.push(result.error ?? "Kabya Kanon records could not be loaded.");
          } else {
            nextData.admissions = result.admissions ?? [];
            nextData.students = result.students ?? [];
            nextData.payments = result.payments ?? [];
            nextData.feeStructures = result.feeStructures ?? [];
            nextData.expenses = result.expenses ?? [];
            nextData.wingEnrollments = result.wingEnrollments ?? [];
            errors.push(...(result.warnings ?? []));
          }
        } catch (requestError) {
          errors.push(requestError instanceof Error ? requestError.message : "Kabya Kanon records could not be loaded.");
        }
      }
    }
    if (profile.role === "student" && profile.wing_id === SANGEET_WING_ID) {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        errors.push(sessionError?.message ?? "Sign in again to load Sangeet fees.");
      } else {
        try {
          const response = await fetch("/api/sangeet/fees", {
            headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
            cache: "no-store",
          });
          const result = await response.json() as { feeStructures?: Row[]; error?: string };
          if (!response.ok) {
            errors.push(result.error ?? "Sangeet fees could not be loaded.");
          } else {
            nextData.feeStructures = result.feeStructures ?? [];
          }
        } catch (requestError) {
          errors.push(requestError instanceof Error ? requestError.message : "Sangeet fees could not be loaded.");
        }
      }
    }
    if (profile.role === "student" && profile.wing_id === KABYA_KANON_WING_ID) {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        errors.push(sessionError?.message ?? "Sign in again to load Kabya Kanon fees.");
      } else {
        try {
          const response = await fetch("/api/kabya-kanon/student-fees", {
            headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
            cache: "no-store",
          });
          const result = await response.json() as { feeStructures?: Row[]; error?: string };
          if (!response.ok) errors.push(result.error ?? "Kabya Kanon fees could not be loaded.");
          else nextData.feeStructures = result.feeStructures ?? [];
        } catch (requestError) {
          errors.push(requestError instanceof Error ? requestError.message : "Kabya Kanon fees could not be loaded.");
        }
      }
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
  }, [customerStore, profile.id, profile.role, profile.school_id, profile.wing_id, selectedSchoolId, supabase]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const targetSchoolIds = feeSetupTarget === "all-schools"
      ? allData.schools.map((school) => value(school, "id")).filter(Boolean)
      : feeSetupTarget.startsWith("school:")
        ? [feeSetupTarget.slice("school:".length)]
        : [];
    const targetSchoolFees = allData.feeStructures.filter((fee) =>
      targetSchoolIds.includes(value(fee, "school_id")),
    );
    const nextFees: Record<string, Record<string, string>> = {};
    for (const className of SCHOOL_FEE_CLASS_OPTIONS) {
      nextFees[className] = {};
      for (const feeColumn of SCHOOL_FEE_COLUMNS) {
        const existingFee = targetSchoolFees.find((fee) =>
          value(fee, "class_name") === className
          && value(fee, "fee_type") === feeColumn.value
          && value(fee, "active") === "true",
        );
        nextFees[className][feeColumn.value] = existingFee ? value(existingFee, "amount") : "";
      }
    }
    setSharedSchoolFees(nextFees);

    const nextSeniorFees: Record<string, Record<string, string>> = {};
    for (const className of SENIOR_SCHOOL_FEE_CLASS_OPTIONS) {
      const admissionFee = targetSchoolFees.find((fee) =>
        value(fee, "class_name") === className
        && value(fee, "fee_type") === "admission"
        && value(fee, "active") === "true",
      );
      const yearlyFee = targetSchoolFees.find((fee) =>
        value(fee, "class_name") === className
        && value(fee, "fee_type") === "yearly"
        && value(fee, "active") === "true",
      );
      const breakdowns = allData.feeBreakdowns.filter((line) =>
        value(line, "fee_structure_id") === value(yearlyFee ?? {}, "id"),
      );
      nextSeniorFees[className] = {
        admission: admissionFee ? value(admissionFee, "amount") : "",
        yearly: yearlyFee ? value(yearlyFee, "annual_fee_amount") : "",
      };
      for (let index = 0; index < SENIOR_INSTALLMENT_COLUMNS.length; index += 1) {
        const installment = SENIOR_INSTALLMENT_COLUMNS[index];
        const breakdown = breakdowns.find((line) => value(line, "label") === `Installment ${index + 1}`);
        nextSeniorFees[className][installment.value] = breakdown ? value(breakdown, "amount") : "";
      }
    }
    setSharedSeniorSchoolFees(nextSeniorFees);

    const selectedWingId = feeSetupTarget.startsWith("wing:")
      ? feeSetupTarget.slice("wing:".length)
      : "";
    const nextSangeetFees: Record<string, string> = {};
    for (const className of SANGEET_CLASS_OPTIONS) {
      for (const instrument of SANGEET_INSTRUMENT_OPTIONS) {
        for (const feeColumn of SANGEET_FEE_COLUMNS) {
          const existingFee = allData.feeStructures.find((fee) =>
            value(fee, "wing_id") === selectedWingId
            && value(fee, "class_name") === className
            && value(fee, "fee_name") === instrument
            && value(fee, "fee_type") === feeColumn.value
            && value(fee, "active") === "true",
          );
          nextSangeetFees[sangeetFeeKey(className, instrument, feeColumn.value)] = existingFee
            ? value(existingFee, "amount")
            : "";
        }
      }
    }
    setSangeetFees(nextSangeetFees);

    const nextKabyaKanonFees: Record<string, string> = {};
    for (const className of KABYA_KANON_CLASS_OPTIONS) {
      const monthlyFee = allData.feeStructures.find((fee) =>
        value(fee, "wing_id") === selectedWingId
        && value(fee, "class_name") === className
        && value(fee, "fee_name") === "Monthly fee"
        && value(fee, "fee_type") === "monthly"
        && value(fee, "active") === "true",
      );
      nextKabyaKanonFees[className] = monthlyFee ? value(monthlyFee, "amount") : "";
    }
    setKabyaKanonFees(nextKabyaKanonFees);

    const nextChitrakalaFees: Record<string, Record<string, string>> = {};
    for (const className of CHITRAKALA_CLASS_OPTIONS) {
      nextChitrakalaFees[className] = {};
      for (const feeColumn of SANGEET_FEE_COLUMNS) {
        const existingFee = allData.feeStructures.find((fee) =>
          value(fee, "wing_id") === selectedWingId
          && value(fee, "class_name") === className
          && value(fee, "fee_name") === feeColumn.label
          && value(fee, "fee_type") === feeColumn.value
          && value(fee, "active") === "true",
        );
        nextChitrakalaFees[className][feeColumn.value] = existingFee ? value(existingFee, "amount") : "";
      }
    }
    setChitrakalaFees(nextChitrakalaFees);

    const nextComputerEducationFees: Record<string, Record<string, string>> = {};
    for (const courseName of COMPUTER_EDUCATION_COURSE_OPTIONS) {
      nextComputerEducationFees[courseName] = {};
      for (const feeColumn of SANGEET_FEE_COLUMNS) {
        const existingFee = allData.feeStructures.find((fee) =>
          value(fee, "wing_id") === selectedWingId
          && value(fee, "class_name") === courseName
          && value(fee, "fee_name") === feeColumn.label
          && value(fee, "fee_type") === feeColumn.value
          && value(fee, "active") === "true",
        );
        nextComputerEducationFees[courseName][feeColumn.value] = existingFee ? value(existingFee, "amount") : "";
      }
    }
    setComputerEducationFees(nextComputerEducationFees);
  }, [allData.feeBreakdowns, allData.feeStructures, allData.schools, feeSetupTarget]);

  useEffect(() => {
    const client = supabase;
    if (!client || !selectedWing || !["superadmin", "wing_admin"].includes(profile.role)) {
      setWingStudentOptions([]);
      return;
    }
    if (profile.role === "wing_admin" && profile.wing_id === CHITRAKALA_WING_ID) {
      setWingStudentOptions(selectedWing === CHITRAKALA_WING_ID
        ? data.students.map((student) => ({
          student_id: value(student, "id"),
          student_code: value(student, "student_code"),
          full_name: value(student, "full_name"),
        }))
        : []);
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
  }, [data.students, profile.role, profile.wing_id, selectedWing, supabase]);

  const staffById = useMemo(
    () => new Map(data.staff.map((staff) => [value(staff, "id"), staff])),
    [data.staff],
  );
  const classById = useMemo(
    () => new Map(data.sections.map((section) => [value(section, "id"), section])),
    [data.sections],
  );
  const allSectionsById = useMemo(
    () => new Map(allData.sections.map((section) => [value(section, "id"), section])),
    [allData.sections],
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

  async function saveSharedSchoolFees() {
    if (!supabase) {
      setMessage("Supabase is not configured.");
      setMessageIsError(true);
      return;
    }
    const targetSchoolIds = feeSetupTarget === "all-schools"
      ? allData.schools.map((school) => value(school, "id")).filter(Boolean)
      : feeSetupTarget.startsWith("school:")
        ? [feeSetupTarget.slice("school:".length)]
        : [];
    const schools = allData.schools.filter((school) => targetSchoolIds.includes(value(school, "id")));
    if (!schools.length) {
      setMessage("Select an active school or All Schools before saving school fees.");
      setMessageIsError(true);
      return;
    }

    const schoolFeeStructures = allData.feeStructures.filter((fee) =>
      targetSchoolIds.includes(value(fee, "school_id")),
    );
    const latestAcademicYear = schoolFeeStructures
      .map((fee) => value(fee, "academic_year"))
      .filter(Boolean)
      .sort((left, right) => right.localeCompare(left))[0] ?? currentAcademicYear();
    const inserts: Row[] = [];
    const operations: Array<() => Promise<string | null>> = [];
    let hasFeeAmount = false;

    const academicYearFor = (className: string, feeType: string) => {
      const classFeeStructures = schoolFeeStructures.filter((fee) =>
        value(fee, "class_name") === className && value(fee, "fee_type") === feeType,
      );
      return classFeeStructures
        .map((fee) => value(fee, "academic_year"))
        .filter(Boolean)
        .sort((left, right) => right.localeCompare(left))[0] ?? latestAcademicYear;
    };

    const saveFeeStructure = async (
      schoolId: string,
      className: string,
      feeType: string,
      feeName: string,
      feeAmount: number,
      annualFeeAmount?: number,
    ): Promise<{ ids: string[]; error: string | null }> => {
      const academicYear = academicYearFor(className, feeType);
      const matching = schoolFeeStructures.some((fee) =>
        value(fee, "school_id") === schoolId
        && value(fee, "class_name") === className
        && value(fee, "fee_type") === feeType
        && value(fee, "academic_year") === academicYear,
      );

      if (matching) {
        const { data: updated, error } = await supabase
          .from("fee_structures")
          .update({
            fee_name: feeName,
            amount: feeAmount,
            active: true,
            ...(annualFeeAmount === undefined ? {} : { annual_fee_amount: annualFeeAmount }),
          })
          .eq("school_id", schoolId)
          .eq("class_name", className)
          .eq("fee_type", feeType)
          .eq("academic_year", academicYear)
          .select("id");
        if (error) return { ids: [], error: error.message };
        const ids = (updated ?? []).map((row) => value(row, "id")).filter(Boolean);
        return ids.length
          ? { ids, error: null }
          : { ids: [], error: `No ${className} ${feeName.toLowerCase()} record was updated for one school.` };
      }

      const { data: inserted, error } = await supabase
        .from("fee_structures")
        .insert({
          school_id: schoolId,
          wing_id: null,
          class_name: className,
          fee_name: feeName,
          fee_type: feeType,
          amount: feeAmount,
          ...(annualFeeAmount === undefined ? {} : { annual_fee_amount: annualFeeAmount }),
          academic_year: academicYear,
          active: true,
          created_by: profile.id,
        })
        .select("id");
      if (error) return { ids: [], error: error.message };
      const ids = (inserted ?? []).map((row) => value(row, "id")).filter(Boolean);
      return ids.length
        ? { ids, error: null }
        : { ids: [], error: `No ${className} ${feeName.toLowerCase()} record was created for one school.` };
    };

    const saveInstallments = async (feeStructureId: string, amounts: number[]) => {
      const { data: currentRows, error: loadError } = await supabase
        .from("fee_breakdowns")
        .select("id, label")
        .eq("fee_structure_id", feeStructureId);
      if (loadError) return loadError.message;

      const existingRows = currentRows ?? [];
      const usedIds = new Set<string>();
      const writes: Array<() => Promise<string | null>> = [];
      const newRows: Row[] = [];
      for (let index = 0; index < SENIOR_INSTALLMENT_COLUMNS.length; index += 1) {
        const label = `Installment ${index + 1}`;
        const existing = existingRows.find((row) =>
          value(row, "label") === label && !usedIds.has(value(row, "id")),
        );
        if (existing) {
          const id = value(existing, "id");
          usedIds.add(id);
          writes.push(async () => {
            const { error } = await supabase
              .from("fee_breakdowns")
              .update({ amount: amounts[index] })
              .eq("id", id);
            return error?.message ?? null;
          });
        } else {
          newRows.push({
            fee_structure_id: feeStructureId,
            label,
            amount: amounts[index],
            due_month: null,
            due_day: null,
          });
        }
      }

      if (newRows.length) {
        writes.push(async () => {
          const { error } = await supabase.from("fee_breakdowns").insert(newRows);
          return error?.message ?? null;
        });
      }
      const writeErrors = await Promise.all(writes.map((write) => write()));
      const writeError = writeErrors.find((error) => error !== null);
      if (writeError) return writeError;

      const obsoleteIds = existingRows
        .map((row) => value(row, "id"))
        .filter((id) => id && !usedIds.has(id));
      if (obsoleteIds.length) {
        const { error } = await supabase.from("fee_breakdowns").delete().in("id", obsoleteIds);
        if (error) return error.message;
      }
      return null;
    };

    for (const className of SCHOOL_FEE_CLASS_OPTIONS) {
      for (const feeColumn of SCHOOL_FEE_COLUMNS) {
        const rawAmount = sharedSchoolFees[className]?.[feeColumn.value]?.trim() ?? "";
        if (!rawAmount) continue;
        const feeAmount = Number(rawAmount);
        if (!Number.isFinite(feeAmount) || feeAmount < 0) {
          setMessage(`Enter a valid non-negative amount for ${className} ${feeColumn.label.toLowerCase()}.`);
          setMessageIsError(true);
          return;
        }
        hasFeeAmount = true;

        const academicYear = academicYearFor(className, feeColumn.value);
        const classFeeStructures = schoolFeeStructures.filter((fee) =>
          value(fee, "class_name") === className && value(fee, "fee_type") === feeColumn.value,
        );

        for (const school of schools) {
          const schoolId = value(school, "id");
          const existingForYear = classFeeStructures.some((fee) =>
            value(fee, "school_id") === schoolId && value(fee, "academic_year") === academicYear,
          );
          if (existingForYear) {
            operations.push(async () => {
              const { error } = await supabase
                .from("fee_structures")
                .update({ fee_name: feeColumn.label, amount: feeAmount, active: true })
                .eq("school_id", schoolId)
                .eq("class_name", className)
                .eq("fee_type", feeColumn.value)
                .eq("academic_year", academicYear);
              return error?.message ?? null;
            });
          } else {
            inserts.push({
              school_id: schoolId,
              wing_id: null,
              class_name: className,
              fee_name: feeColumn.label,
              fee_type: feeColumn.value,
              amount: feeAmount,
              academic_year: academicYear,
              active: true,
              created_by: profile.id,
            });
          }
        }
      }
    }

    for (const className of SENIOR_SCHOOL_FEE_CLASS_OPTIONS) {
      const admissionAmount = sharedSeniorSchoolFees[className]?.admission?.trim() ?? "";
      if (admissionAmount) {
        const parsedAmount = Number(admissionAmount);
        if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
          setMessage(`Enter a valid non-negative admission fee for ${className}.`);
          setMessageIsError(true);
          return;
        }
        hasFeeAmount = true;
        for (const school of schools) {
          operations.push(async () => {
            const result = await saveFeeStructure(
              value(school, "id"),
              className,
              "admission",
              "Admission fee",
              parsedAmount,
            );
            return result.error;
          });
        }
      }

      const installmentValues = SENIOR_INSTALLMENT_COLUMNS.map((column) =>
        sharedSeniorSchoolFees[className]?.[column.value]?.trim() ?? "",
      );
      const yearlyFeeValue = sharedSeniorSchoolFees[className]?.yearly?.trim() ?? "";
      const filledInstallments = installmentValues.filter(Boolean).length;
      const existingYearlyStructure = schoolFeeStructures.find((fee) =>
        value(fee, "class_name") === className
        && value(fee, "fee_type") === "yearly"
        && value(fee, "active") === "true",
      );
      const existingInstallmentsUnchanged = existingYearlyStructure
        && SENIOR_INSTALLMENT_COLUMNS.every((column, index) => {
          const breakdown = allData.feeBreakdowns.find((line) =>
            value(line, "fee_structure_id") === value(existingYearlyStructure, "id")
            && value(line, "label") === `Installment ${index + 1}`,
          );
          return breakdown && value(breakdown, "amount") === installmentValues[index];
        });
      const keepsLegacyInstallments = !yearlyFeeValue
        && filledInstallments === SENIOR_INSTALLMENT_COLUMNS.length
        && !value(existingYearlyStructure ?? {}, "annual_fee_amount")
        && Boolean(existingInstallmentsUnchanged);
      if (filledInstallments > 0 && filledInstallments < SENIOR_INSTALLMENT_COLUMNS.length) {
        setMessage(`Enter all three installment amounts for ${className}, or leave all three blank.`);
        setMessageIsError(true);
        return;
      }
      if (Boolean(yearlyFeeValue) !== (filledInstallments === SENIOR_INSTALLMENT_COLUMNS.length) && !keepsLegacyInstallments) {
        setMessage(`Enter a separate yearly fee and all three installments for ${className}, or leave all four blank.`);
        setMessageIsError(true);
        return;
      }
      if (yearlyFeeValue && filledInstallments === SENIOR_INSTALLMENT_COLUMNS.length) {
        const parsedYearlyFee = Number(yearlyFeeValue);
        const parsedAmounts = installmentValues.map(Number);
        if (!Number.isFinite(parsedYearlyFee) || parsedYearlyFee < 0) {
          setMessage(`Enter a valid non-negative yearly fee for ${className}.`);
          setMessageIsError(true);
          return;
        }
        if (parsedAmounts.some((feeAmount) => !Number.isFinite(feeAmount) || feeAmount < 0)) {
          setMessage(`Enter valid non-negative installment amounts for ${className}.`);
          setMessageIsError(true);
          return;
        }
        hasFeeAmount = true;
        const yearlyAmount = parsedAmounts.reduce((total, feeAmount) => total + feeAmount, 0);
        for (const school of schools) {
          operations.push(async () => {
            const result = await saveFeeStructure(
              value(school, "id"),
              className,
              "yearly",
              "Yearly fee",
              yearlyAmount,
              parsedYearlyFee,
            );
            if (result.error) return result.error;
            for (const id of result.ids) {
              const breakdownError = await saveInstallments(id, parsedAmounts);
              if (breakdownError) return breakdownError;
            }
            return null;
          });
        }
      }
    }

    if (!hasFeeAmount) {
      setMessage("Enter at least one fee amount before saving.");
      setMessageIsError(true);
      return;
    }

    setBusy(true);
    setMessage("");
    if (inserts.length) {
      operations.push(async () => {
        const { error } = await supabase.from("fee_structures").insert(inserts);
        return error?.message ?? null;
      });
    }
    const errors = await Promise.all(operations.map((operation) => operation()));
    await refresh();
    const firstError = errors.find((error) => error !== null);
    if (firstError) {
      setMessage(`Some school fees could not be saved: ${firstError}`);
      setMessageIsError(true);
    } else {
      const targetName = feeSetupTarget === "all-schools" ? "all active schools" : value(schools[0], "name");
      setMessage(`Fee amounts and installments saved for ${targetName}.`);
      setMessageIsError(false);
    }
    setBusy(false);
  }

  async function saveSangeetFees() {
    if (!supabase) {
      setMessage("Supabase is not configured.");
      setMessageIsError(true);
      return;
    }
    const wingId = feeSetupTarget.startsWith("wing:")
      ? feeSetupTarget.slice("wing:".length)
      : "";
    const wing = allData.wings.find((item) =>
      value(item, "id") === wingId && value(item, "kind") === "program",
    );
    if (!wing) {
      setMessage("Select an active program wing before saving its fees.");
      setMessageIsError(true);
      return;
    }

    const wingFeeStructures = allData.feeStructures.filter((fee) => value(fee, "wing_id") === wingId);
    const latestAcademicYear = wingFeeStructures
      .map((fee) => value(fee, "academic_year"))
      .filter(Boolean)
      .sort((left, right) => right.localeCompare(left))[0] ?? currentAcademicYear();
    const inserts: Row[] = [];
    const operations: Array<() => Promise<string | null>> = [];
    let hasFeeAmount = false;

    for (const className of SANGEET_CLASS_OPTIONS) {
      for (const instrument of SANGEET_INSTRUMENT_OPTIONS) {
        for (const feeColumn of SANGEET_FEE_COLUMNS) {
          const rawAmount = sangeetFees[sangeetFeeKey(className, instrument, feeColumn.value)]?.trim() ?? "";
          if (!rawAmount) continue;
          const feeAmount = Number(rawAmount);
          if (!Number.isFinite(feeAmount) || feeAmount < 0) {
            setMessage(`Enter a valid non-negative ${feeColumn.label.toLowerCase()} for ${className} ${instrument}.`);
            setMessageIsError(true);
            return;
          }
          hasFeeAmount = true;

          const matchingStructures = wingFeeStructures.filter((fee) =>
            value(fee, "class_name") === className
            && value(fee, "fee_name") === instrument
            && value(fee, "fee_type") === feeColumn.value,
          );
          const academicYear = matchingStructures
            .map((fee) => value(fee, "academic_year"))
            .filter(Boolean)
            .sort((left, right) => right.localeCompare(left))[0] ?? latestAcademicYear;
          const existingForYear = matchingStructures.some((fee) =>
            value(fee, "academic_year") === academicYear,
          );

          if (existingForYear) {
            operations.push(async () => {
              const { error } = await supabase
                .from("fee_structures")
                .update({ amount: feeAmount, active: true })
                .eq("wing_id", wingId)
                .eq("class_name", className)
                .eq("fee_name", instrument)
                .eq("fee_type", feeColumn.value)
                .eq("academic_year", academicYear);
              return error?.message ?? null;
            });
          } else {
            inserts.push({
              school_id: null,
              wing_id: wingId,
              class_name: className,
              fee_name: instrument,
              fee_type: feeColumn.value,
              amount: feeAmount,
              academic_year: academicYear,
              active: true,
              created_by: profile.id,
            });
          }
        }
      }
    }

    if (!hasFeeAmount) {
      setMessage("Enter at least one Sangeet fee amount before saving.");
      setMessageIsError(true);
      return;
    }

    setBusy(true);
    setMessage("");
    if (inserts.length) {
      operations.push(async () => {
        const { error } = await supabase.from("fee_structures").insert(inserts);
        return error?.message ?? null;
      });
    }
    const errors = await Promise.all(operations.map((operation) => operation()));
    await refresh();
    const firstError = errors.find((error) => error !== null);
    if (firstError) {
      setMessage(`Some Sangeet fees could not be saved: ${firstError}`);
      setMessageIsError(true);
    } else {
      setMessage("Sangeet Kala Academy fees saved.");
      setMessageIsError(false);
    }
    setBusy(false);
  }

  async function saveKabyaKanonFees() {
    if (!supabase) {
      setMessage("Supabase is not configured.");
      setMessageIsError(true);
      return;
    }
    const wingId = "prayas-kabya-kanon";
    const wing = allData.wings.find((item) =>
      value(item, "id") === wingId && value(item, "kind") === "program",
    );
    if (!wing) {
      setMessage("Prayas Kabya Kanon is not available as an active program wing.");
      setMessageIsError(true);
      return;
    }

    const wingFeeStructures = allData.feeStructures.filter((fee) => value(fee, "wing_id") === wingId);
    const latestAcademicYear = wingFeeStructures
      .map((fee) => value(fee, "academic_year"))
      .filter(Boolean)
      .sort((left, right) => right.localeCompare(left))[0] ?? currentAcademicYear();
    const inserts: Row[] = [];
    const operations: Array<() => Promise<string | null>> = [];
    let hasFeeAmount = false;

    for (const className of KABYA_KANON_CLASS_OPTIONS) {
      const rawAmount = kabyaKanonFees[className]?.trim() ?? "";
      if (!rawAmount) continue;
      const feeAmount = Number(rawAmount);
      if (!Number.isFinite(feeAmount) || feeAmount < 0) {
        setMessage(`Enter a valid non-negative monthly fee for ${className}.`);
        setMessageIsError(true);
        return;
      }
      hasFeeAmount = true;

      const matchingStructures = wingFeeStructures.filter((fee) =>
        value(fee, "class_name") === className
        && value(fee, "fee_name") === "Monthly fee"
        && value(fee, "fee_type") === "monthly",
      );
      const academicYear = matchingStructures
        .map((fee) => value(fee, "academic_year"))
        .filter(Boolean)
        .sort((left, right) => right.localeCompare(left))[0] ?? latestAcademicYear;
      const existingForYear = matchingStructures.some((fee) =>
        value(fee, "academic_year") === academicYear,
      );

      if (existingForYear) {
        operations.push(async () => {
          const { error } = await supabase
            .from("fee_structures")
            .update({ amount: feeAmount, active: true })
            .eq("wing_id", wingId)
            .eq("class_name", className)
            .eq("fee_name", "Monthly fee")
            .eq("fee_type", "monthly")
            .eq("academic_year", academicYear);
          return error?.message ?? null;
        });
      } else {
        inserts.push({
          school_id: null,
          wing_id: wingId,
          class_name: className,
          fee_name: "Monthly fee",
          fee_type: "monthly",
          amount: feeAmount,
          academic_year: academicYear,
          active: true,
          created_by: profile.id,
        });
      }
    }

    if (!hasFeeAmount) {
      setMessage("Enter at least one monthly fee before saving.");
      setMessageIsError(true);
      return;
    }

    setBusy(true);
    setMessage("");
    if (inserts.length) {
      operations.push(async () => {
        const { error } = await supabase.from("fee_structures").insert(inserts);
        return error?.message ?? null;
      });
    }
    const errors = await Promise.all(operations.map((operation) => operation()));
    await refresh();
    const firstError = errors.find((error) => error !== null);
    if (firstError) {
      setMessage(`Some Prayas Kabya Kanon fees could not be saved: ${firstError}`);
      setMessageIsError(true);
    } else {
      setMessage("Prayas Kabya Kanon monthly fees saved.");
      setMessageIsError(false);
    }
    setBusy(false);
  }

  async function saveChitrakalaFees() {
    if (!supabase) {
      setMessage("Supabase is not configured.");
      setMessageIsError(true);
      return;
    }
    const wingId = "bokakhat-chitrakala-bidyalay";
    const wing = allData.wings.find((item) =>
      value(item, "id") === wingId && value(item, "kind") === "program",
    );
    if (!wing) {
      setMessage("Bokakhat Chitrakala Bidyalay is not available as an active program wing.");
      setMessageIsError(true);
      return;
    }

    const wingFeeStructures = allData.feeStructures.filter((fee) => value(fee, "wing_id") === wingId);
    const latestAcademicYear = wingFeeStructures
      .map((fee) => value(fee, "academic_year"))
      .filter(Boolean)
      .sort((left, right) => right.localeCompare(left))[0] ?? currentAcademicYear();
    const inserts: Row[] = [];
    const operations: Array<() => Promise<string | null>> = [];
    let hasFeeAmount = false;

    for (const className of CHITRAKALA_CLASS_OPTIONS) {
      for (const feeColumn of SANGEET_FEE_COLUMNS) {
        const rawAmount = chitrakalaFees[className]?.[feeColumn.value]?.trim() ?? "";
        if (!rawAmount) continue;
        const feeAmount = Number(rawAmount);
        if (!Number.isFinite(feeAmount) || feeAmount < 0) {
          setMessage(`Enter a valid non-negative ${feeColumn.label.toLowerCase()} for ${className}.`);
          setMessageIsError(true);
          return;
        }
        hasFeeAmount = true;

        const matchingStructures = wingFeeStructures.filter((fee) =>
          value(fee, "class_name") === className
          && value(fee, "fee_name") === feeColumn.label
          && value(fee, "fee_type") === feeColumn.value,
        );
        const academicYear = matchingStructures
          .map((fee) => value(fee, "academic_year"))
          .filter(Boolean)
          .sort((left, right) => right.localeCompare(left))[0] ?? latestAcademicYear;
        const existingForYear = matchingStructures.some((fee) =>
          value(fee, "academic_year") === academicYear,
        );

        if (existingForYear) {
          operations.push(async () => {
            const { error } = await supabase
              .from("fee_structures")
              .update({ amount: feeAmount, active: true })
              .eq("wing_id", wingId)
              .eq("class_name", className)
              .eq("fee_name", feeColumn.label)
              .eq("fee_type", feeColumn.value)
              .eq("academic_year", academicYear);
            return error?.message ?? null;
          });
        } else {
          inserts.push({
            school_id: null,
            wing_id: wingId,
            class_name: className,
            fee_name: feeColumn.label,
            fee_type: feeColumn.value,
            amount: feeAmount,
            academic_year: academicYear,
            active: true,
            created_by: profile.id,
          });
        }
      }
    }

    if (!hasFeeAmount) {
      setMessage("Enter at least one Bokakhat Chitrakala Bidyalay fee before saving.");
      setMessageIsError(true);
      return;
    }

    setBusy(true);
    setMessage("");
    if (inserts.length) {
      operations.push(async () => {
        const { error } = await supabase.from("fee_structures").insert(inserts);
        return error?.message ?? null;
      });
    }
    const errors = await Promise.all(operations.map((operation) => operation()));
    await refresh();
    const firstError = errors.find((error) => error !== null);
    if (firstError) {
      setMessage(`Some Bokakhat Chitrakala Bidyalay fees could not be saved: ${firstError}`);
      setMessageIsError(true);
    } else {
      setMessage("Bokakhat Chitrakala Bidyalay fees saved.");
      setMessageIsError(false);
    }
    setBusy(false);
  }

  async function saveComputerEducationFees() {
    if (!supabase) {
      setMessage("Supabase is not configured.");
      setMessageIsError(true);
      return;
    }
    const wingId = "computer-education-center";
    const wing = allData.wings.find((item) =>
      value(item, "id") === wingId && value(item, "kind") === "program",
    );
    if (!wing) {
      setMessage("Computer Education Center is not available as an active program wing.");
      setMessageIsError(true);
      return;
    }

    const wingFeeStructures = allData.feeStructures.filter((fee) => value(fee, "wing_id") === wingId);
    const latestAcademicYear = wingFeeStructures
      .map((fee) => value(fee, "academic_year"))
      .filter(Boolean)
      .sort((left, right) => right.localeCompare(left))[0] ?? currentAcademicYear();
    const inserts: Row[] = [];
    const operations: Array<() => Promise<string | null>> = [];
    let hasFeeAmount = false;

    for (const courseName of COMPUTER_EDUCATION_COURSE_OPTIONS) {
      for (const feeColumn of SANGEET_FEE_COLUMNS) {
        const rawAmount = computerEducationFees[courseName]?.[feeColumn.value]?.trim() ?? "";
        if (!rawAmount) continue;
        const feeAmount = Number(rawAmount);
        if (!Number.isFinite(feeAmount) || feeAmount < 0) {
          setMessage(`Enter a valid non-negative ${feeColumn.label.toLowerCase()} for ${courseName}.`);
          setMessageIsError(true);
          return;
        }
        hasFeeAmount = true;

        const matchingStructures = wingFeeStructures.filter((fee) =>
          value(fee, "class_name") === courseName
          && value(fee, "fee_name") === feeColumn.label
          && value(fee, "fee_type") === feeColumn.value,
        );
        const academicYear = matchingStructures
          .map((fee) => value(fee, "academic_year"))
          .filter(Boolean)
          .sort((left, right) => right.localeCompare(left))[0] ?? latestAcademicYear;
        const existingForYear = matchingStructures.some((fee) =>
          value(fee, "academic_year") === academicYear,
        );

        if (existingForYear) {
          operations.push(async () => {
            const { error } = await supabase
              .from("fee_structures")
              .update({ amount: feeAmount, active: true })
              .eq("wing_id", wingId)
              .eq("class_name", courseName)
              .eq("fee_name", feeColumn.label)
              .eq("fee_type", feeColumn.value)
              .eq("academic_year", academicYear);
            return error?.message ?? null;
          });
        } else {
          inserts.push({
            school_id: null,
            wing_id: wingId,
            class_name: courseName,
            fee_name: feeColumn.label,
            fee_type: feeColumn.value,
            amount: feeAmount,
            academic_year: academicYear,
            active: true,
            created_by: profile.id,
          });
        }
      }
    }

    if (!hasFeeAmount) {
      setMessage("Enter at least one Computer Education Center fee before saving.");
      setMessageIsError(true);
      return;
    }

    setBusy(true);
    setMessage("");
    if (inserts.length) {
      operations.push(async () => {
        const { error } = await supabase.from("fee_structures").insert(inserts);
        return error?.message ?? null;
      });
    }
    const errors = await Promise.all(operations.map((operation) => operation()));
    await refresh();
    const firstError = errors.find((error) => error !== null);
    if (firstError) {
      setMessage(`Some Computer Education Center fees could not be saved: ${firstError}`);
      setMessageIsError(true);
    } else {
      setMessage("Computer Education Center fees saved.");
      setMessageIsError(false);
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

  async function submitStudentFeePayment(event: FormEvent<HTMLFormElement>, payment: ScheduledFee) {
    event.preventDefault();
    if (!supabase || !profile.student_id || (!profile.school_id && !profile.wing_id)) {
      setMessage("Your student account is not linked to a school or program, so this payment cannot be submitted.");
      setMessageIsError(true);
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        setMessage(sessionError?.message ?? "Sign in again to submit your payment.");
        setMessageIsError(true);
        return;
      }

      const response = await fetch("/api/portal/fees/pay", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessionData.session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          invoiceId: payment.invoiceId,
          scheduledFeeId: payment.invoiceId ? undefined : payment.id,
          method: "cash",
          reference: feePaymentReference.trim(),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.error ?? "The payment could not be submitted.");
        setMessageIsError(true);
        return;
      }

      setMessage(result.message ?? "Payment submitted for administrator review.");
      setMessageIsError(false);
      setSelectedFeePaymentId("");
      setFeePaymentReference("");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The payment could not be submitted.");
      setMessageIsError(true);
    } finally {
      setBusy(false);
    }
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

  async function submitWithdrawalRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = withdrawalReason.trim();
    if (!supabase || profile.role !== "student" || !profile.student_id || !profile.school_id) {
      setMessage("Your student account is not linked to a school, so a withdrawal request cannot be submitted.");
      setMessageIsError(true);
      return;
    }
    if (!reason || reason.length > 2000) {
      setMessage("Enter a reason for withdrawal (up to 2,000 characters).");
      setMessageIsError(true);
      return;
    }

    setBusy(true);
    setMessage("");
    const { error } = await supabase.from("student_withdrawal_requests").insert({
      student_id: profile.student_id,
      school_id: profile.school_id,
      reason,
      status: "pending",
    });
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
    } else {
      setWithdrawalReason("");
      setMessage("Withdrawal request submitted. Your student account remains active until the school approves it.");
      setMessageIsError(false);
      await refresh();
    }
    setBusy(false);
  }

  async function decideWithdrawalRequest(request: Row, decision: "approved" | "declined") {
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.rpc("review_student_withdrawal_request", {
      p_request_id: value(request, "id"),
      p_decision: decision,
    });
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
    } else {
      setMessage(decision === "approved"
        ? "Withdrawal approved. The student account is now inactive."
        : "Withdrawal request declined.");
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
      const admissionPayment = data.admissionPayments.find(
        (payment) => value(payment, "admission_id") === value(admission, "id"),
      );
      const shouldConfirmCashPayment = admissionPayment !== undefined
        && value(admissionPayment, "method") === "cash"
        && value(admissionPayment, "status") === "pending";
      if (shouldConfirmCashPayment) {
        if (!supabase) {
          setMessage("Supabase is not configured.");
          setMessageIsError(true);
          return;
        }
        setBusy(true);
        setMessage("");
        const { error } = await supabase.rpc("review_admission_payment", {
          p_payment_id: value(admissionPayment ?? {}, "id"),
          p_decision: "approved",
          p_review_note: null,
        });
        if (error) {
          await refresh();
          setMessage(error.message);
          setMessageIsError(true);
          setBusy(false);
          return;
        }
      }
      const approved = await apiAction("/api/management/admissions", "POST", {
        admissionId: value(admission, "id"),
        classSectionId: String(fields.get("class_section_id") ?? ""),
        rollNumber: String(fields.get("roll_number") ?? ""),
        studentCode: String(fields.get("student_code") ?? ""),
      });
      if (approved) {
        form.reset();
      } else if (shouldConfirmCashPayment) {
        await refresh();
      }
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

  async function saveAttendance() {
    if (!supabase || !selectedSection || !selectedSlot) {
      setMessage("Choose the class, section, and period first.");
      setMessageIsError(true);
      return;
    }
    if (!classRoster.length) {
      setMessage("There are no students in this class section.");
      setMessageIsError(true);
      return;
    }
    const { error: authError, data: userData } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      setMessage(authError?.message ?? "Sign in again to continue.");
      setMessageIsError(true);
      return;
    }
    const attendanceDate = schoolCalendarDate(new Date()).date;
    const entries = classRoster.map((student) => {
      const studentId = value(student, "id");
      const status = attendanceStatuses[`${attendanceDate}:${selectedSlot}:${studentId}`]
        ?? attendanceForStudent(studentId, selectedSlot, attendanceDate);
      return {
        student_id: studentId,
        school_id: profile.school_id,
        timetable_slot_id: selectedSlot,
        attendance_date: attendanceDate,
        status,
        marked_by: userData.user.id,
      };
    });
    setBusy(true);
    const { error } = await supabase.from("attendance").upsert(entries, {
      onConflict: "student_id,timetable_slot_id,attendance_date",
    });
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
    } else {
      setMessage(`Attendance saved for ${entries.length} students.`);
      setMessageIsError(false);
      await refresh();
    }
    setBusy(false);
  }

  function attendanceForStudent(
    studentId: string,
    slotId: string,
    attendanceDate: string,
  ): "present" | "absent" {
    const record = allData.attendance.find((item) =>
      value(item, "student_id") === studentId
      && value(item, "timetable_slot_id") === slotId
      && value(item, "attendance_date") === attendanceDate,
    );
    return value(record ?? {}, "status") === "absent" ? "absent" : "present";
  }

  const isSchoolAdmin = profile.role === "school_admin";
  const isSuperadmin = profile.role === "superadmin";
  const isChitrakalaWingAdmin = profile.role === "wing_admin" && profile.wing_id === CHITRAKALA_WING_ID;
  const isSangeetWingAdmin = profile.role === "wing_admin" && profile.wing_id === SANGEET_WING_ID;
  const isKabyaKanonWingAdmin = profile.role === "wing_admin" && profile.wing_id === KABYA_KANON_WING_ID;
  const isChitrakalaStudent = profile.role === "student" && profile.wing_id === CHITRAKALA_WING_ID;
  const isSangeetStudent = profile.role === "student" && profile.wing_id === SANGEET_WING_ID;
  const isKabyaKanonStudent = profile.role === "student" && profile.wing_id === KABYA_KANON_WING_ID;
  const isSuperadminWingsView = isSuperadmin && superadminSection === "wings";
  const isSuperadminAmarPatherView = isSuperadmin && superadminSection === "amar-pather";
  const isSuperadminDepartmentFundsView = isSuperadmin && superadminSection === "department-funds";
  const isSchoolManager = isSchoolAdmin || isSuperadmin;
  const adminSectionVisible = (superadminPage: string, schoolAdminPage: string) => (
    isSuperadmin
      ? superadminSection === superadminPage
      : isSchoolAdmin
        ? schoolAdminSection === schoolAdminPage
        : true
  );
  const schoolsById = new Map(data.schools.map((school) => [value(school, "id"), value(school, "name")]));
  if (profile.school_id && !schoolsById.has(profile.school_id)) {
    schoolsById.set(profile.school_id, profile.school_id
      .split("-")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" "));
  }
  const schoolAdminSchoolName = profile.school_id
    ? schoolsById.get(profile.school_id) ?? "School not assigned"
    : "School not assigned";
  const schoolAdminSchoolLogo = profile.school_id ? SCHOOL_LOGOS_BY_ID[profile.school_id] : undefined;
  const sectionName = (id: string) => {
    const section = classById.get(id);
    return section ? `${value(section, "class_name")} · ${value(section, "section_name")}` : "Class";
  };
  const studentAdmissionKey = (schoolId: string, fullName: string, phone: string) =>
    `${schoolId}|${fullName.trim().toLowerCase()}|${phone.trim()}`;
  const approvedAdmissionByStudent = new Map(allData.admissions
    .filter((admission) => value(admission, "status") === "approved")
    .map((admission) => [
      studentAdmissionKey(value(admission, "school_id"), value(admission, "applicant_name"), value(admission, "phone")),
      admission,
    ]));
  const approvedAdmissionById = new Map(allData.admissions
    .filter((admission) => value(admission, "status") === "approved")
    .map((admission) => [value(admission, "id"), admission]));
  const studentAdmission = (student: Row) => approvedAdmissionById.get(value(student, "admission_id"))
    ?? approvedAdmissionByStudent.get(studentAdmissionKey(value(student, "school_id"), value(student, "full_name"), value(student, "phone")))
    ?? {};
  const schoolAdminStudentColumns: Array<{ id: string; label: string; getValue: (student: Row, admission: Row) => string }> = [
    { id: "full_name", label: "Full name", getValue: (student) => value(student, "full_name") },
    { id: "father_name", label: "Father name", getValue: (student, admission) => value(admission, "father_name") || value(student, "guardian_name") },
    { id: "mother_name", label: "Mother name", getValue: (_student, admission) => value(admission, "mother_name") },
    { id: "dob", label: "DOB", getValue: (_student, admission) => value(admission, "date_of_birth") },
    { id: "gender", label: "Gender", getValue: (_student, admission) => value(admission, "gender") },
    { id: "aadhaar", label: "Aadhaar number", getValue: (_student, admission) => value(admission, "aadhaar_last4") ? `•••• •••• ${value(admission, "aadhaar_last4")}` : "" },
    { id: "caste", label: "Caste category", getValue: (_student, admission) => value(admission, "caste_category") },
    { id: "phone", label: "Phone number", getValue: (student) => value(student, "phone") },
    { id: "email", label: "Email", getValue: (_student, admission) => value(admission, "email") },
    { id: "address", label: "Address", getValue: (_student, admission) => value(admission, "address") },
    { id: "pin_code", label: "PIN code", getValue: (_student, admission) => value(admission, "pin_code") },
    { id: "transport", label: "Need transport facility", getValue: (_student, admission) => value(admission, "transport_required") === "true" ? "Yes" : value(admission, "transport_required") === "false" ? "No" : "" },
    { id: "hostel", label: "Need hostel facility", getValue: (_student, admission) => value(admission, "hostel_required") === "true" ? "Yes" : value(admission, "hostel_required") === "false" ? "No" : "" },
    { id: "class", label: "Class", getValue: (student) => value(allSectionsById.get(value(student, "class_section_id")) ?? {}, "class_name") },
    { id: "section", label: "Section", getValue: (student) => value(allSectionsById.get(value(student, "class_section_id")) ?? {}, "section_name") },
    { id: "roll_number", label: "Roll number", getValue: (student) => value(student, "roll_number") },
  ];
  const superadminStudentColumns = [
    { id: "student_code", label: "Student ID", getValue: (student: Row) => value(student, "student_code") },
    ...schoolAdminStudentColumns,
    { id: "status", label: "Status", getValue: (student: Row) => value(student, "status") },
  ];
  const filteredSuperadminStudents = allData.students.filter((student) => {
    const admission = studentAdmission(student);
    return superadminStudentColumns.every(({ id, getValue }) => {
      const filter = (studentColumnFilters[id] ?? "").trim().toLowerCase();
      return !filter || getValue(student, admission).toLowerCase().includes(filter);
    });
  });
  const approvedStudents = data.students.filter((student) => value(student, "status") === "active");
  const filteredApprovedStudents = approvedStudents.filter((student) => {
    const admission = studentAdmission(student);
    return schoolAdminStudentColumns.every(({ id, getValue }) => {
      const filter = (studentColumnFilters[id] ?? "").trim().toLowerCase();
      return !filter || getValue(student, admission).toLowerCase().includes(filter);
    });
  });
  const paymentHistoryColumns: Array<{ id: string; label: string; getValue: (payment: Row) => string }> = [
    { id: "studentId", label: "Student ID", getValue: (payment) => value(studentById.get(value(payment, "student_id")) ?? {}, "student_code") },
    { id: "student", label: "Student", getValue: (payment) => value(studentById.get(value(payment, "student_id")) ?? {}, "full_name") },
    {
      id: "class",
      label: "Class / section",
      getValue: (payment) => {
        const student = studentById.get(value(payment, "student_id"));
        return value(student ?? {}, "class_section_id")
          ? sectionName(value(student ?? {}, "class_section_id"))
          : value(student ?? {}, "class_name");
      },
    },
    { id: "roll", label: "Roll", getValue: (payment) => value(studentById.get(value(payment, "student_id")) ?? {}, "roll_number") },
    { id: "amount", label: "Amount", getValue: (payment) => money(payment.amount) },
    { id: "type", label: "Fee type", getValue: (payment) => value(payment, "payment_type").replaceAll("_", " ") },
    { id: "method", label: "Method", getValue: (payment) => value(payment, "method").toUpperCase() },
    {
      id: "fee",
      label: "Fee / period",
      getValue: (payment) => {
        const invoice = data.invoices.find((item) => value(item, "id") === value(payment, "invoice_id"));
        return scheduledPaymentLabel(payment) || value(invoice ?? {}, "description") || "Fee";
      },
    },
    { id: "date", label: "Payment date", getValue: (payment) => textDate(value(payment, "payment_date")) },
    { id: "reference", label: "Reference", getValue: (payment) => paymentReferenceDetails(payment) },
    { id: "status", label: "Status", getValue: (payment) => value(payment, "status") },
  ];
  const filteredPaymentHistory = data.payments.filter((payment) =>
    paymentHistoryColumns.every(({ id, getValue }) => {
      const filter = (paymentColumnFilters[id] ?? "").trim().toLowerCase();
      return !filter || getValue(payment).toLowerCase().includes(filter);
    }),
  );
  const visibleInvoices = isSchoolManager
    ? data.invoices
    : data.invoices.filter((invoice) => value(invoice, "student_id") === profile.student_id);
  const pendingPayments = data.payments.filter((payment) => value(payment, "status") === "pending");
  const reviewablePayments = isChitrakalaWingAdmin
    ? pendingPayments.filter((payment) => value(payment, "payment_type") === "monthly")
    : pendingPayments;
  const schoolFeePayments = data.payments.filter((payment) => ["monthly", "yearly"].includes(value(payment, "payment_type")));
  const visibleAdmissions = data.admissions.filter((admission) => value(admission, "status") !== "approved");
  const filteredAdmissions = visibleAdmissions.filter((admission) =>
    value(admission, "applicant_name").toLowerCase().includes(applicationNameFilter.trim().toLowerCase())
    && (!applicationClassFilter || value(admission, "requested_class") === applicationClassFilter),
  );
  const applicationClassOptions = Array.from(new Set(visibleAdmissions.map((admission) => value(admission, "requested_class")).filter(Boolean))).sort();
  const admissionsById = new Map(data.admissions.map((admission) => [value(admission, "id"), admission]));
  const pendingAdmissionPayments = data.admissionPayments.filter((payment) => {
    if (value(payment, "status") !== "pending") return false;
    const admission = admissionsById.get(value(payment, "admission_id"));
    return !(value(payment, "method") === "cash" && value(admission ?? {}, "status") === "pending");
  });
  const schoolCalendarToday = schoolCalendarDate(new Date());
  const schoolToday = schoolCalendarToday.date;
  const currentAcademicStartYear = schoolCalendarToday.month >= 4
    ? schoolCalendarToday.year
    : schoolCalendarToday.year - 1;
  const invoiceEnrollmentDate = (invoice: Row) => {
    const linkedStudent = studentById.get(value(invoice, "student_id"));
    const createdAt = value(linkedStudent ?? {}, "created_at");
    return createdAt ? schoolCalendarDate(new Date(createdAt)).date : undefined;
  };
  const invoiceLateFine = (invoice: Row) => Math.max(
    amount(invoice.late_fee_amount),
    value(invoice, "fee_type") === "monthly"
      ? monthlyLateFine(value(invoice, "due_date"), schoolToday, invoiceEnrollmentDate(invoice)).amount
      : 0,
  );
  const outstandingBalance = (invoice: Row) => Math.max(
    0,
    amount(invoice.amount_due)
      + invoiceLateFine(invoice)
      - data.payments
      .filter((payment) => value(payment, "invoice_id") === value(invoice, "id") && value(payment, "status") === "approved")
      .reduce((sum, payment) => sum + amount(payment.amount), 0),
  );
  const studentRecord = profile.role === "student"
    ? data.students.find((student) => value(student, "id") === profile.student_id)
    : undefined;
  const studentClass = studentRecord
    ? value(studentRecord, "class_name")
      || value(classById.get(value(studentRecord, "class_section_id")) ?? {}, "class_name")
    : "";
  const studentClassLabel = studentRecord && value(studentRecord, "wing_id")
    ? studentClass
    : sectionName(value(studentRecord ?? {}, "class_section_id"));
  const studentFeeScopeColumn = studentRecord && value(studentRecord, "wing_id") ? "wing_id" : "school_id";
  const studentFeeScopeId = value(studentRecord ?? {}, studentFeeScopeColumn);
  const studentAdmissionDate = value(studentRecord ?? {}, "created_at");
  const studentAdmissionAcademicStartYear = studentAdmissionDate
    ? academicStartYearForDate(schoolCalendarDate(new Date(studentAdmissionDate)).date)
    : null;
  const studentPayments = profile.student_id
    ? data.payments.filter((payment) => value(payment, "student_id") === profile.student_id)
    : [];
  const previousPayments = studentPayments.filter((payment) => value(payment, "status") === "approved");
  const studentWithdrawalRequest = profile.student_id
    ? data.withdrawalRequests.find((request) => value(request, "student_id") === profile.student_id)
    : undefined;
  const studentClassFees = data.feeStructures
    .filter((fee) =>
      value(fee, studentFeeScopeColumn) === studentFeeScopeId
      && value(fee, "class_name") === studentClass
      && (!isSangeetStudent || value(fee, "fee_name") === value(studentRecord ?? {}, "instrument"))
      && value(fee, "active") === "true",
    )
    .sort((left, right) => value(right, "academic_year").localeCompare(value(left, "academic_year")));
  const studentYearlyFee = studentClassFees.find((fee) => value(fee, "fee_type") === "yearly");
  const studentYearlyInstallmentCount = studentYearlyFee
    ? data.feeBreakdowns.filter((line) => value(line, "fee_structure_id") === value(studentYearlyFee, "id")).length
    : 0;
  const separateYearlyFeeAmount = amount(studentYearlyFee?.annual_fee_amount);
  const upcomingPaymentsDescription = isSeniorSchoolClass(studentClass) && studentYearlyFee
    ? separateYearlyFeeAmount > 0
      ? `Separate yearly fee ${money(separateYearlyFeeAmount)} is due every March after the admission year, in addition to ${studentYearlyInstallmentCount || 1} installment${studentYearlyInstallmentCount === 1 ? "" : "s"}.`
      : "The separate yearly fee for later years has not been configured yet. Installment fees are listed separately."
    : undefined;
  const schoolMonthlyCycleStartYear = schoolMonthlyFeeWindowStartYear(
    schoolCalendarToday.year,
    schoolCalendarToday.month,
    schoolCalendarToday.day,
  );
  const invoicePayments = visibleInvoices
    .filter((invoice) => {
      if (!["pending", "partial"].includes(value(invoice, "status"))) return false;
      if (
        studentAdmissionAcademicStartYear === null
        || value(invoice, "fee_type") !== "yearly"
        || /installment\s*\d+/i.test(value(invoice, "description"))
      ) {
        return true;
      }
      return academicStartYearForDate(value(invoice, "due_date")) !== studentAdmissionAcademicStartYear;
    })
    .map((invoice): ScheduledFee => {
      const invoiceId = value(invoice, "id");
      const dueDate = value(invoice, "due_date");
      const invoiceAcademicStartYear = academicStartYearForDate(dueDate) ?? currentAcademicStartYear;
      const invoiceAcademicYear = academicYearFromStart(invoiceAcademicStartYear);
      const isAcademicFee = ["monthly", "yearly"].includes(value(invoice, "fee_type"));
      const enrollmentDate = invoiceEnrollmentDate(invoice);
      const lateFine = monthlyLateFine(dueDate, schoolToday, enrollmentDate);
      const linkedPayments = studentPayments.filter((payment) => value(payment, "invoice_id") === invoiceId);
      const schoolMonthlyFeeInPaymentWindow = studentFeeScopeColumn === "school_id"
        && value(invoice, "fee_type") === "monthly"
        && dueDate >= `${schoolMonthlyCycleStartYear}-03-01`
        && dueDate < `${schoolMonthlyCycleStartYear + 1}-03-01`;
      return {
        id: `invoice:${invoiceId}`,
        description: value(invoice, "description"),
        period: `Due ${textDate(dueDate)}`,
        dueDate,
        amount: outstandingBalance(invoice),
        feeType: value(invoice, "fee_type"),
        lateFeeAmount: invoiceLateFine(invoice),
        lateDays: lateFine.days,
        invoiceId,
        payable: !isAcademicFee
          || invoiceAcademicStartYear <= currentAcademicStartYear
          || schoolMonthlyFeeInPaymentWindow
          || ((isChitrakalaStudent || isSangeetStudent || isKabyaKanonStudent)
            && value(invoice, "fee_type") === "monthly"
            && invoiceAcademicStartYear <= currentAcademicStartYear + 1),
        availableIn: invoiceAcademicYear,
        academicStartYear: invoiceAcademicStartYear,
        sequenceOrder: Number(/installment\s*(\d+)/i.exec(value(invoice, "description"))?.[1] ?? 0),
        paymentStatus: linkedPayments.some((payment) => value(payment, "status") === "pending")
          ? "pending"
          : linkedPayments.some((payment) => value(payment, "status") === "declined")
            ? "declined"
            : "",
      };
    });
  const upcomingPayments = [
    ...invoicePayments,
    ...(studentRecord && studentClass
      ? scheduledFeesForStudent(
        studentFeeScopeId,
        studentFeeScopeColumn,
        studentClass,
        data.feeStructures,
        data.feeBreakdowns,
        visibleInvoices,
        studentPayments,
        new Date(),
        value(studentRecord, "created_at"),
        isSangeetStudent
          ? value(studentRecord, "instrument")
          : isKabyaKanonStudent
            ? "Monthly fee"
            : undefined,
      )
      : []),
  ].sort((left, right) => {
    if (isSeniorSchoolClass(studentClass)) {
      const academicYearOrder = (left.academicStartYear ?? 0) - (right.academicStartYear ?? 0);
      if (academicYearOrder) return academicYearOrder;
      const feeSequenceOrder = (left.sequenceOrder ?? 0) - (right.sequenceOrder ?? 0);
      if (feeSequenceOrder) return feeSequenceOrder;
    }
    return left.dueDate.localeCompare(right.dueDate);
  });
  const hasUpcomingMonthlyPayments = upcomingPayments.some((payment) => payment.feeType === "monthly");
  const sangeetInstrument = value(studentRecord ?? {}, "instrument");
  const hasSangeetMonthlyFeeConfigured = studentClassProgression(
    studentClass,
    studentFeeScopeId,
    "wing_id",
  ).some((className) => data.feeStructures.some((fee) =>
    value(fee, "wing_id") === SANGEET_WING_ID
    && value(fee, "class_name") === className
    && value(fee, "fee_name") === sangeetInstrument
    && value(fee, "fee_type") === "monthly"
    && value(fee, "active") === "true"
    && amount(fee.amount) > 0,
  ));
  const sangeetMonthlyPaymentNotice = isSangeetStudent && !hasUpcomingMonthlyPayments
    ? !sangeetInstrument
      ? "Monthly payments cannot be scheduled until an instrument is assigned to your account."
      : !hasSangeetMonthlyFeeConfigured
        ? `No active monthly fee matches ${studentClass} · ${sangeetInstrument} or its next classes. Please contact Sangeet admin.`
        : "There are no outstanding monthly payments scheduled for your account."
    : "";
  const hasKabyaKanonMonthlyFeeConfigured = studentClassProgression(
    studentClass,
    studentFeeScopeId,
    "wing_id",
  ).some((className) => data.feeStructures.some((fee) =>
    value(fee, "wing_id") === KABYA_KANON_WING_ID
    && value(fee, "class_name") === className
    && value(fee, "fee_name") === "Monthly fee"
    && value(fee, "fee_type") === "monthly"
    && value(fee, "active") === "true"
    && amount(fee.amount) > 0,
  ));
  const kabyaKanonMonthlyPaymentNotice = isKabyaKanonStudent && !hasUpcomingMonthlyPayments
    ? !hasKabyaKanonMonthlyFeeConfigured
      ? `No active monthly fee matches ${studentClass} or its next classes. Please contact Kabya Kanon admin.`
      : "There are no outstanding monthly payments scheduled for your account."
    : "";
  const ownTeacherSlots = data.timetable.filter((slot) => value(slot, "teacher_id") === profile.staff_id);
  const classRoster = data.students.filter((student) => value(student, "class_section_id") === selectedSection);
  const currentPeriod = (
    name: "collections" | "expenses" | "net_cash" | "net_bank",
  ) => summary?.[name] ?? {};
  const savePdfDownload = (pdfBytes: Uint8Array, filename: string) => {
    const pdfBuffer = new ArrayBuffer(pdfBytes.byteLength);
    new Uint8Array(pdfBuffer).set(pdfBytes);
    const blob = new Blob([pdfBuffer], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const downloadAdmissionForm = async (admission: Row) => {
    if (!supabase) {
      setMessage("Admission document downloads are unavailable until Supabase is configured.");
      setMessageIsError(true);
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { createAdmissionPdf } = await import("@/lib/admission-pdf");
      const admissionId = value(admission, "id");
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        throw new Error(sessionError?.message ?? "Sign in again to download this application.");
      }
      const aadhaarResponse = await fetch(
        `/api/management/admissions/${encodeURIComponent(admissionId)}/aadhaar`,
        {
          headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
          cache: "no-store",
        },
      );
      const aadhaarResult = await aadhaarResponse.json() as { aadhaarNumber?: unknown; error?: unknown };
      if (!aadhaarResponse.ok) {
        throw new Error(typeof aadhaarResult.error === "string" ? aadhaarResult.error : "The Aadhaar number could not be loaded.");
      }
      if (typeof aadhaarResult.aadhaarNumber !== "string") {
        throw new Error("The full Aadhaar number was not returned for this application.");
      }
      const documents = data.admissionDocuments
        .filter((document) => value(document, "admission_id") === admissionId)
        .sort((left, right) => value(left, "document_type").localeCompare(value(right, "document_type")));
      const proofPath = value(data.admissionPayments.find((payment) =>
        value(payment, "admission_id") === admissionId,
      ) ?? {}, "proof_path");
      const admissionPayment = data.admissionPayments.find((payment) =>
        value(payment, "admission_id") === admissionId,
      ) ?? {};
      const documentPaths = documents.map((document) => ({
        path: value(document, "storage_path"),
        type: value(document, "document_type"),
      }));
      if (proofPath && !documentPaths.some((document) => document.path === proofPath)) {
        documentPaths.push({ path: proofPath, type: "payment_proof" });
      }

      const attachments: AdmissionPdfAttachment[] = [];
      for (const document of documentPaths) {
        const { data: file, error } = await supabase.storage.from("admission-files").download(document.path);
        if (error || !file) {
          throw new Error(`Could not download ${document.type.replaceAll("_", " ")}: ${error?.message ?? "file not found"}`);
        }
        attachments.push({
          fileName: document.path.split("/").pop() ?? document.type,
          documentType: document.type,
          mimeType: file.type || (
            document.path.toLowerCase().endsWith(".pdf")
              ? "application/pdf"
              : document.path.toLowerCase().endsWith(".png")
                ? "image/png"
                : "image/jpeg"
          ),
          bytes: new Uint8Array(await file.arrayBuffer()),
        });
      }

      const classXDetails = objectValue(admission.class_x_details);
      const classXMarks = objectValue(classXDetails.marks);
      const classXSummary = [
        value(classXDetails, "institute"),
        value(classXDetails, "examination"),
        value(classXDetails, "board"),
        value(classXDetails, "year"),
        value(classXDetails, "rollNumber") ? `Roll ${value(classXDetails, "rollNumber")}` : "",
        ...Object.entries(classXMarks).flatMap(([subject, mark]) => (
          mark === null || mark === undefined || String(mark).trim() === ""
            ? []
            : [`${subject.replaceAll("_", " ")}: ${String(mark)}`]
        )),
        value(classXDetails, "electiveName") ? `Elective: ${value(classXDetails, "electiveName")}` : "",
      ].filter(Boolean).join(" · ");
      const requestedClass = value(admission, "requested_class");
      const requestedStream = value(admission, "requested_stream")
        || requestedClass.match(/-(SCIENCE|COMMERCE|ARTS)$/i)?.[1]
        || "";
      const streamSubjects = Array.isArray(admission.stream_subjects)
        ? admission.stream_subjects.filter((subject): subject is string => typeof subject === "string").join(", ")
        : "";
      const schoolId = value(admission, "school_id");
      const schoolName = schoolId === profile.school_id
        ? schoolAdminSchoolName
        : schoolsById.get(schoolId) ?? schoolId;
      const attachmentNames = documentPaths.map((document) => document.type.replaceAll("_", " ")).join(", ");
      const pdfBytes = await createAdmissionPdf({
        schoolName,
        logoUrl: SCHOOL_LOGOS_BY_ID[schoolId],
        fields: [
          { section: "Application details", label: "Application reference", value: admissionId },
          { section: "Application details", label: "Date submitted", value: textDate(value(admission, "created_at")) },
          { section: "Applicant and family details", label: "Student full name", value: value(admission, "applicant_name"), fullWidth: true },
          { section: "Applicant and family details", label: "Date of birth", value: textDate(value(admission, "date_of_birth")) },
          { section: "Applicant and family details", label: "Gender", value: value(admission, "gender") },
          { section: "Applicant and family details", label: "Aadhaar number", value: aadhaarResult.aadhaarNumber },
          { section: "Applicant and family details", label: "Caste category", value: value(admission, "caste_category") },
          { section: "Applicant and family details", label: "Phone number", value: value(admission, "phone") },
          { section: "Applicant and family details", label: "Email", value: value(admission, "email") },
          { section: "Applicant and family details", label: "Address", value: value(admission, "address"), fullWidth: true },
          { section: "Applicant and family details", label: "PIN code", value: value(admission, "pin_code") },
          { section: "Applicant and family details", label: "Father's name", value: value(admission, "father_name") },
          { section: "Applicant and family details", label: "Mother's name", value: value(admission, "mother_name") },
          { section: "Applicant and family details", label: "Guardian name", value: value(admission, "guardian_name") },
          { section: "Applicant and family details", label: "Guardian phone", value: value(admission, "guardian_phone") },
          { section: "Applicant and family details", label: "Father / guardian annual income", value: value(admission, "father_guardian_income") ? money(admission.father_guardian_income) : "" },
          { section: "Applicant and family details", label: "Mother / guardian annual income", value: value(admission, "mother_guardian_income") ? money(admission.mother_guardian_income) : "" },
          { section: "Admission and academic details", label: "Admission class", value: requestedClass },
          { section: "Admission and academic details", label: "Stream", value: requestedStream },
          ...(classXSummary ? [{
            section: "Admission and academic details",
            label: "Class X examination details",
            value: classXSummary,
            fullWidth: true,
          }] : []),
          ...(streamSubjects ? [{
            section: "Admission and academic details",
            label: "Selected stream subjects",
            value: streamSubjects,
            fullWidth: true,
          }] : []),
          { section: "Facilities and fee details", label: "Transport facility", value: value(admission, "transport_required") === "true" ? "Required" : "Not required" },
          { section: "Facilities and fee details", label: "Hostel facility", value: value(admission, "hostel_required") === "true" ? "Required" : "Not required" },
          { section: "Facilities and fee details", label: "Admission fee", value: value(admissionPayment, "amount") ? money(admissionPayment.amount) : "Not recorded" },
          { section: "Facilities and fee details", label: "Payment method / reference", value: [value(admissionPayment, "method"), value(admissionPayment, "reference_number")].filter(Boolean).join(" · ") },
          { section: "Facilities and fee details", label: "Payment status", value: value(admissionPayment, "status") || "Not submitted" },
          { section: "Supporting documents", label: "Documents included on following pages", value: attachmentNames || "No uploaded documents", fullWidth: true },
          { section: "Confirmation", label: "Declaration", value: "I confirm that the information provided is accurate and authorize PACB to use it for admission processing.", fullWidth: true },
          { section: "Confirmation", label: "Application status", value: value(admission, "status") },
        ],
        attachments,
      });
      savePdfDownload(
        pdfBytes,
        `PACB-admission-${value(admission, "applicant_name").replace(/[^a-zA-Z0-9_-]/g, "-") || admissionId}.pdf`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The admission PDF could not be created.");
      setMessageIsError(true);
    } finally {
      setBusy(false);
    }
  };
  const downloadStudentRecord = async (student: Row) => {
    const admission = studentAdmission(student);
    if (value(admission, "id")) {
      await downloadAdmissionForm(admission);
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { createAdmissionPdf } = await import("@/lib/admission-pdf");
      const schoolId = value(student, "school_id");
      const pdfBytes = await createAdmissionPdf({
        schoolName: schoolsById.get(schoolId) ?? schoolId,
        logoUrl: SCHOOL_LOGOS_BY_ID[schoolId],
        title: "STUDENT RECORD",
        fields: [
          { section: "Student details", label: "Student ID", value: value(student, "student_code") },
          ...schoolAdminStudentColumns.map(({ label, getValue }) => ({
            section: "Student details",
            label,
            value: getValue(student, admission),
          })),
          { section: "Student details", label: "Status", value: value(student, "status") },
        ],
        attachments: [],
      });
      savePdfDownload(
        pdfBytes,
        `PACB-student-${value(student, "student_code").replace(/[^a-zA-Z0-9_-]/g, "") || "record"}.pdf`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The student PDF could not be created.");
      setMessageIsError(true);
    } finally {
      setBusy(false);
    }
  };
  const schoolAdminSections = data.sections.filter((section) => isSuperadmin || value(section, "school_id") === profile.school_id);
  const classSectionGroups = new Map<string, { schoolId: string; className: string; sections: Row[] }>();
  for (const section of schoolAdminSections) {
    const schoolId = value(section, "school_id");
    const className = value(section, "class_name");
    const key = `${schoolId}:${className}`;
    const group = classSectionGroups.get(key) ?? { schoolId, className, sections: [] };
    group.sections.push(section);
    classSectionGroups.set(key, group);
  }
  const groupedClassSections = Array.from(classSectionGroups.values()).sort((left, right) => {
    const schoolOrder = (schoolsById.get(left.schoolId) ?? left.schoolId).localeCompare(schoolsById.get(right.schoolId) ?? right.schoolId);
    if (schoolOrder !== 0) return schoolOrder;
    const leftClassOrder = SCHOOL_CLASS_OPTIONS.indexOf(left.className);
    const rightClassOrder = SCHOOL_CLASS_OPTIONS.indexOf(right.className);
    return (leftClassOrder < 0 ? SCHOOL_CLASS_OPTIONS.length : leftClassOrder) - (rightClassOrder < 0 ? SCHOOL_CLASS_OPTIONS.length : rightClassOrder);
  });
  const subjectClassGroups = groupedClassSections
    .map((group) => ({
      ...group,
      sections: group.sections.filter((section) => value(section, "active") === "true"),
    }))
    .filter((group) => group.sections.length > 0);
  const savedSubjectGroups = groupedClassSections
    .map((group) => {
      const sectionIds = new Set(group.sections.map((section) => value(section, "id")));
      const groupedSubjects = new Map<string, { name: string; ids: string[] }>();
      for (const subject of data.subjects) {
        const name = value(subject, "name").trim();
        const sectionId = value(subject, "class_section_id");
        const key = name.toLocaleLowerCase();
        if (!name || !sectionIds.has(sectionId)) continue;
        const entry = groupedSubjects.get(key) ?? { name, ids: [] };
        entry.ids.push(value(subject, "id"));
        groupedSubjects.set(key, entry);
      }
      return {
        ...group,
        subjects: Array.from(groupedSubjects.values())
          .sort((left, right) => left.name.localeCompare(right.name)),
      };
    })
    .filter((group) => group.subjects.length > 0);
  async function saveClassSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setMessage("Supabase is not configured.");
      setMessageIsError(true);
      return;
    }

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const classGroupKey = String(form.get("class_group") ?? "");
    const subjectName = String(form.get("name") ?? "").trim();
    const classGroup = subjectClassGroups.find((group) => `${group.schoolId}:${group.className}` === classGroupKey);
    if (!classGroup || !subjectName) {
      setMessage("Select a class and enter a subject name.");
      setMessageIsError(true);
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.from("subjects").upsert(
        classGroup.sections.map((section) => ({
          school_id: classGroup.schoolId,
          class_section_id: value(section, "id"),
          name: subjectName,
        })),
        { onConflict: "class_section_id,name", ignoreDuplicates: true },
      );
      if (error) {
        setMessage(`Subject could not be saved: ${error.message}`);
        setMessageIsError(true);
      } else {
        setMessage(`${subjectName} saved for ${classGroup.className} across ${classGroup.sections.length} active section${classGroup.sections.length === 1 ? "" : "s"}.`);
        setMessageIsError(false);
        formElement.reset();
        await refresh();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Subject could not be saved.");
      setMessageIsError(true);
    } finally {
      setBusy(false);
    }
  }
  async function deleteClassSubject(subjectIds: string[], subjectName: string, className: string) {
    if (!supabase || !subjectIds.length
      || !window.confirm(`Remove ${subjectName} from every section of ${className}?`)) return;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.from("subjects").delete().in("id", subjectIds);
      if (error) {
        setMessage(`Subject could not be removed: ${error.message}`);
        setMessageIsError(true);
      } else {
        setMessage(`${subjectName} removed from ${className}.`);
        setMessageIsError(false);
        await refresh();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Subject could not be removed.");
      setMessageIsError(true);
    } finally {
      setBusy(false);
    }
  }
  const selectedTimetableSection = schoolAdminSections.find((section) => value(section, "id") === adminTimetableSection) ?? schoolAdminSections[0];
  const timetableEntrySubjects = data.subjects.filter(
    (subject) => value(subject, "class_section_id") === timetableEntrySectionId,
  );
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
  const wingAnalytics = programWings.map((wing) => {
    const wingId = value(wing, "id");
    const enrollments = allData.wingEnrollments.filter((item) => value(item, "wing_id") === wingId);
    const activeEnrollments = enrollments.filter((item) => value(item, "status") === "active");
    const wingFinance = summary?.wing_breakdown?.find((item) => value(item, "wing_id") === wingId);
    const feeStructures = allData.feeStructures.filter((fee) =>
      value(fee, "wing_id") === wingId && value(fee, "active") === "true",
    );
    return {
      id: wingId,
      name: value(wing, "name"),
      enrollmentCount: enrollments.length,
      activeEnrollmentCount: activeEnrollments.length,
      activeStudentCount: new Set(activeEnrollments.map((item) => value(item, "student_id"))).size,
      feeEntryCount: feeStructures.length,
      classCount: new Set(feeStructures.map((fee) => value(fee, "class_name")).filter(Boolean)).size,
      totalCollection: wingFinance ? money(wingFinance.sales) : "—",
      totalExpense: wingFinance ? money(wingFinance.expenses) : "—",
    };
  });
  const commerceWings = allData.wings.filter((wing) => value(wing, "kind") === "commerce");
  const commerceAnalytics = commerceWings.map((wing) => {
    const finance = summary?.wing_breakdown?.find((item) => value(item, "wing_id") === value(wing, "id"));
    return {
      id: value(wing, "id"),
      name: value(wing, "name"),
      orders: finance ? amount(finance.orders) : null,
      sales: finance ? amount(finance.sales) : null,
      expenses: finance ? amount(finance.expenses) : null,
      netProfit: finance ? amount(finance.net_profit) : null,
    };
  });
  const totalCommerceMetric = (metric: "orders" | "sales" | "expenses" | "netProfit") => (
    commerceAnalytics.length && commerceAnalytics.every((portal) => portal[metric] !== null)
      ? commerceAnalytics.reduce((total, portal) => total + (portal[metric] ?? 0), 0)
      : null
  );
  const totalCommerceOrders = totalCommerceMetric("orders");
  const totalCommerceSales = totalCommerceMetric("sales");
  const totalCommerceExpenses = totalCommerceMetric("expenses");
  const totalCommerceNetProfit = totalCommerceMetric("netProfit");
  const programWingIds = new Set(programWings.map((wing) => value(wing, "id")));
  const activeProgramEnrollments = allData.wingEnrollments.filter(
    (item) => programWingIds.has(value(item, "wing_id")) && value(item, "status") === "active",
  );
  const activeProgramStudents = new Set(activeProgramEnrollments.map((item) => value(item, "student_id")));
  const activeProgramFeeEntries = allData.feeStructures.filter(
    (fee) => programWingIds.has(value(fee, "wing_id")) && value(fee, "active") === "true",
  );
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

  async function decideSangeetAdmission(admissionId: string, decision: "approved" | "declined") {
    const prompt = decision === "approved"
      ? "Confirm that the cash admission fee has been received. Approval creates the student's login account."
      : "Decline this application and its cash-payment submission?";
    if (!window.confirm(prompt)) return;
    if (!supabase) {
      setMessage("Admission review is unavailable until Supabase is configured.");
      setMessageIsError(true);
      return;
    }

    setBusy(true);
    setMessage("");
    setMessageIsError(false);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) throw new Error(sessionError?.message ?? "Sign in again to review this application.");
      const response = await fetch("/api/management/sangeet/admissions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessionData.session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ admissionId, decision }),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error ?? "The admission review could not be saved.");
      setMessage(result.message ?? `Application ${decision}.`);
      await refresh();
    } catch (actionError) {
      setMessage(actionError instanceof Error ? actionError.message : "The admission review could not be saved.");
      setMessageIsError(true);
    } finally {
      setBusy(false);
    }
  }

  async function decideKabyaKanonAdmission(admissionId: string, decision: "approved" | "declined") {
    const prompt = decision === "approved"
      ? "Approve this application and create the student's Kabya Kanon account? No admission fee is collected."
      : "Decline this Kabya Kanon application?";
    if (!window.confirm(prompt)) return;
    if (!supabase) {
      setMessage("Application review is unavailable until Supabase is configured.");
      setMessageIsError(true);
      return;
    }

    setBusy(true);
    setMessage("");
    setMessageIsError(false);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) throw new Error(sessionError?.message ?? "Sign in again to review this application.");
      const response = await fetch("/api/management/kabya-kanon/admissions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessionData.session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ admissionId, decision }),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error ?? "The application review could not be saved.");
      setMessage(result.message ?? `Application ${decision}.`);
      await refresh();
    } catch (actionError) {
      setMessage(actionError instanceof Error ? actionError.message : "The application review could not be saved.");
      setMessageIsError(true);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      setMessage(error.message);
      setMessageIsError(true);
      return;
    }
    window.location.assign(profile.role === "customer" ? "/amar-pather" : "/");
  }

  if (isChitrakalaWingAdmin) {
    return (
      <ChitrakalaAdminDashboard
        email={email}
        loading={loading}
        message={message}
        messageIsError={messageIsError}
        applications={data.admissions}
        students={data.students}
        payments={data.payments}
        pendingMonthlyPayments={reviewablePayments}
        feeStructures={data.feeStructures}
        orders={data.orders.filter((order) => value(order, "wing_id") === CHITRAKALA_WING_ID)}
        expenses={data.expenses.filter((expense) => value(expense, "wing_id") === CHITRAKALA_WING_ID)}
        wingEnrollments={data.wingEnrollments}
        busy={busy}
        onPaymentDecision={decidePayment}
        onAddExpense={(event) => submitInsert(event, "expenses", (form) => ({
          school_id: null,
          wing_id: CHITRAKALA_WING_ID,
          description: String(form.get("description") ?? "").trim(),
          category: String(form.get("category") ?? "").trim(),
          amount: Number(form.get("amount")),
          method: String(form.get("method") ?? "cash"),
          expense_date: String(form.get("expense_date") ?? ""),
          created_by: profile.id,
        }))}
        onAdmissionApproved={refresh}
        onSignOut={signOut}
      />
    );
  }

  if (isSangeetWingAdmin) {
    return (
      <SangeetKalaAdminDashboard
        email={email}
        loading={loading}
        message={message}
        messageIsError={messageIsError}
        applications={data.admissions}
        admissionPayments={data.admissionPayments}
        students={data.students}
        payments={data.payments}
        pendingPayments={data.payments.filter((payment) =>
          value(payment, "status") === "pending" && value(payment, "payment_type") !== "admission",
        )}
        feeStructures={data.feeStructures}
        orders={data.orders}
        expenses={data.expenses}
        wingEnrollments={data.wingEnrollments}
        busy={busy}
        onAdmissionDecision={decideSangeetAdmission}
        onRefreshData={refresh}
        onPaymentDecision={decidePayment}
        onAddExpense={(event) => submitInsert(event, "expenses", (form) => ({
          school_id: null,
          wing_id: SANGEET_WING_ID,
          description: String(form.get("description") ?? "").trim(),
          category: String(form.get("category") ?? "").trim(),
          amount: Number(form.get("amount")),
          method: String(form.get("method") ?? "cash"),
          expense_date: String(form.get("expense_date") ?? ""),
          created_by: profile.id,
        }))}
        onSignOut={signOut}
      />
    );
  }

  if (isKabyaKanonWingAdmin) {
    return (
      <KabyaKanonAdminDashboard
        email={email}
        loading={loading}
        message={message}
        messageIsError={messageIsError}
        applications={data.admissions}
        students={data.students}
        payments={data.payments}
        pendingPayments={data.payments.filter((payment) => value(payment, "status") === "pending")}
        feeStructures={data.feeStructures}
        expenses={data.expenses}
        busy={busy}
        onAdmissionDecision={decideKabyaKanonAdmission}
        onRefreshData={refresh}
        onPaymentDecision={decidePayment}
        onAddExpense={(event) => submitInsert(event, "expenses", (form) => ({
          school_id: null,
          wing_id: KABYA_KANON_WING_ID,
          description: String(form.get("description") ?? "").trim(),
          category: String(form.get("category") ?? "").trim(),
          amount: Number(form.get("amount")),
          method: String(form.get("method") ?? "cash"),
          expense_date: String(form.get("expense_date") ?? ""),
          created_by: profile.id,
        }))}
        onSignOut={signOut}
      />
    );
  }

  if (profile.role === "commerce_admin" && profile.wing_id === AMAR_PATHER_WING_ID) {
    return (
      <main className="min-h-screen bg-[#f7f5ef] px-5 py-8 text-[#24352b] sm:py-12">
        <div className="mx-auto max-w-7xl">
          <AmarPatherAdmin />
        </div>
      </main>
    );
  }

  if (profile.role === "commerce_admin" && profile.wing_id === PRAYAS_BOOK_RALLY_WING_ID) {
    return (
      <main className="min-h-screen bg-[#f7f3e8] px-5 py-8 text-[#252b25] sm:py-12">
        <div className="mx-auto max-w-7xl">
          <PrayasBookRallyAdmin />
        </div>
      </main>
    );
  }

  if (profile.role === "commerce_admin" && profile.wing_id === PRAYAS_PUBLICATION_WING_ID) {
    return (
      <main className="min-h-screen bg-[#f7f3e8] px-5 py-8 text-[#252b25] sm:py-12">
        <div className="mx-auto max-w-7xl">
          <PrayasBookRallyAdmin publication />
        </div>
      </main>
    );
  }

  if (profile.role === "customer" && customerStore === "prayas-book-rally") {
    return <PrayasBookRallyCustomerAccount name={email} orders={data.orders} />;
  }

  if (profile.role === "customer" && customerStore === "prayas-publication") {
    return <PrayasPublicationCustomerAccount name={email} orders={data.orders} />;
  }

  if (profile.role === "customer") {
    const activeOrders = data.orders.filter((order) =>
      ["placed", "processing", "shipped"].includes(String(value(order, "order_status"))),
    );
    const completedOrders = data.orders.filter((order) => value(order, "order_status") === "complete");

    return (
      <main className="min-h-screen bg-[#f7f5ef] text-[#24352b]">
        <header className="sticky top-0 z-30 border-b border-[#294538]/10 bg-[#f7f5ef]/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-5">
            <Link href="/amar-pather" className="flex shrink-0 items-center gap-3" aria-label="Amar Pather shop">
              <Image
                src="/images/AAMAR POTHAR/AAMARPOTHAR.jpeg"
                alt="Amar Pather logo"
                width={36}
                height={36}
                className="h-9 w-9 rounded-lg object-cover"
              />
              <span>
                <span className="block text-sm font-extrabold tracking-tight">AMAR PATHER</span>
                <span className="block text-[9px] font-bold uppercase tracking-[.2em] text-[#55705c]">Made in Assam</span>
              </span>
            </Link>
            <nav className="hidden items-center gap-7 text-sm font-semibold md:flex" aria-label="Account navigation">
              <Link href="/amar-pather" className="hover:text-[#a2622f]">Shop</Link>
              <a href="#orders" className="hover:text-[#a2622f]">My orders</a>
              <Link href="/amar-pather#story" className="hover:text-[#a2622f]">Our story</Link>
            </nav>
            <div className="flex items-center gap-2 sm:gap-4">
              <div className="flex items-center gap-2 rounded-full border border-[#294538]/10 bg-white px-3 py-2 text-sm font-semibold">
                <UserRound size={17} className="text-[#55705c]" aria-hidden="true" />
                <span className="hidden max-w-36 truncate md:inline">{email || "My account"}</span>
              </div>
              <button onClick={signOut} aria-label="Sign out" className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-bold text-[#55705c] hover:bg-[#e8ede3]">
                <LogOut size={17} aria-hidden="true" /><span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto border-t border-[#294538]/10 px-4 py-1 text-xs font-semibold md:hidden" aria-label="Mobile account navigation">
            <Link href="/amar-pather" className="shrink-0 rounded-full px-3 py-1.5 hover:bg-[#e8ede3]">Shop</Link>
            <a href="#orders" className="shrink-0 rounded-full px-3 py-1.5 hover:bg-[#e8ede3]">My orders</a>
            <Link href="/amar-pather#story" className="shrink-0 rounded-full px-3 py-1.5 hover:bg-[#e8ede3]">Our story</Link>
          </nav>
        </header>

        <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:space-y-6 sm:px-5 sm:py-8">
          <section className="overflow-hidden rounded-2xl bg-[#214a39] px-5 py-5 text-white sm:px-7 sm:py-7">
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#f4d791]">Your Amar Pather</p>
            <div className="mt-2 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Welcome back, {email || "there"}.</h1>
                <p className="mt-1 max-w-xl text-sm leading-5 text-white/75">Your orders and local Assam finds, all in one place.</p>
              </div>
              <Link href="/amar-pather" className="inline-flex w-fit items-center gap-2 rounded-full bg-[#edc978] px-4 py-2.5 text-sm font-bold text-[#24352b] hover:bg-[#f5daa0]">
                Continue shopping <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </section>

          <section className="grid grid-cols-3 gap-2 sm:gap-3" aria-label="Order summary">
            {[
              { label: "Total orders", count: data.orders.length, icon: ShoppingBag },
              { label: "In progress", count: activeOrders.length, icon: PackageCheck },
              { label: "Completed", count: completedOrders.length, icon: Check },
            ].map(({ label, count, icon: Icon }) => (
              <article key={label} className="flex min-w-0 flex-col items-start gap-1 rounded-xl border border-[#294538]/10 bg-white p-2 shadow-[0_8px_24px_rgba(36,53,43,.04)] sm:flex-row sm:items-center sm:gap-3 sm:p-3">
                <span className="hidden h-9 w-9 place-items-center rounded-lg bg-[#e8ede3] text-[#31553f] sm:grid"><Icon size={18} aria-hidden="true" /></span>
                <div><p className="text-[10px] font-semibold leading-tight text-[#667468] sm:text-xs">{label}</p><p className="text-lg font-extrabold sm:text-xl">{count}</p></div>
              </article>
            ))}
          </section>

          <section id="orders" className="scroll-mt-24 rounded-2xl border border-[#294538]/10 bg-white p-4 shadow-[0_8px_24px_rgba(36,53,43,.04)] sm:p-5">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#a2622f]">Order history</p>
                <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">My orders</h2>
              </div>
              <Link href="/amar-pather" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#31553f] hover:text-[#a2622f] sm:text-sm">
                Browse products <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            {loading ? (
              <p className="mt-4 rounded-xl bg-[#f7f5ef] px-4 py-5 text-center text-sm text-[#667468]">Loading your orders…</p>
            ) : data.orders.length ? (
              <div className="mt-4 space-y-2">
                {data.orders.map((order) => {
                  const orderStatus = String(value(order, "order_status") || "placed");
                  const paymentStatus = String(value(order, "payment_status") || "pending");
                  const items = Array.isArray(order.ecommerce_order_items)
                    ? order.ecommerce_order_items.filter((item): item is Row =>
                      typeof item === "object" && item !== null && !Array.isArray(item),
                    )
                    : [];
                  return (
                    <article key={value(order, "id")} className="rounded-xl border border-[#294538]/10 bg-[#fdfcf9] p-3 sm:p-4">
                      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-center">
                        <div>
                          <p className="text-sm font-bold">{value(order, "order_number")}</p>
                          <p className="mt-0.5 text-xs text-[#778278]">Placed {textDate(String(value(order, "created_at")))}</p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <span className="rounded-full bg-[#e8ede3] px-2.5 py-0.5 text-[10px] font-bold capitalize text-[#31553f]">{orderStatus}</span>
                          <span className="rounded-full bg-[#f4ead5] px-2.5 py-0.5 text-[10px] font-bold capitalize text-[#785c2b]">Payment {paymentStatus}</span>
                        </div>
                        <strong className="text-base">{money(value(order, "total_amount"))}</strong>
                      </div>
                      {items.length > 0 && (
                        <div className="mt-3 grid gap-2 border-t border-[#294538]/10 pt-3 sm:grid-cols-2 lg:grid-cols-3" aria-label={`Items in order ${value(order, "order_number")}`}>
                          {items.map((item) => {
                            const productName = value(item, "product_name") || "Product";
                            const imageUrl = value(objectValue(item.product), "image_url");
                            return (
                              <div key={value(item, "id")} className="flex min-w-0 items-center gap-2 rounded-lg bg-white p-2">
                                <div className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-md bg-[#e8ede3] text-[#55705c]">
                                  {imageUrl ? (
                                    <Image src={imageUrl} alt={productName} fill unoptimized sizes="48px" className="object-cover" />
                                  ) : (
                                    <ShoppingBag size={18} aria-hidden="true" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-bold">{productName}</p>
                                  <p className="mt-0.5 text-[11px] text-[#778278]">Qty {value(item, "quantity")} · {money(value(item, "unit_price"))} each</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 rounded-xl bg-[#f7f5ef] px-4 py-6 text-center">
                <ShoppingBag className="mx-auto text-[#8d9b8d]" size={26} aria-hidden="true" />
                <h3 className="mt-2 text-sm font-bold">Your first order starts here</h3>
                <p className="mt-1 text-xs text-[#778278]">Explore locally made products from across Assam.</p>
                <Link href="/amar-pather" className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#224b3a] px-4 py-2 text-xs font-bold text-white hover:bg-[#183b2c]">
                  Shop now <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            )}
          </section>
        </div>

        <footer className="border-t border-[#294538]/10 bg-white px-5 py-4 text-center text-xs text-[#667468]">
          <Link href="/amar-pather" className="font-extrabold text-[#31553f] hover:text-[#a2622f]">AMAR PATHER</Link>
          <span className="mx-2">·</span>Rooted in Assam, made for you.
        </footer>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#ffffff]">
      {!isSuperadmin && !isSchoolAdmin && <header className="border-b border-ink/10 bg-white">
        <div className={`mx-auto flex items-center justify-between gap-4 px-5 py-4 lg:px-8 ${isSuperadmin ? "max-w-none" : "max-w-7xl"}`}>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#fff0f2] p-2 text-leaf"><ShieldCheck size={23} aria-hidden="true" /></div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[.15em] text-leaf">{roleTitles[profile.role] ?? "PACB account"}</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">{email}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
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
            {!isChitrakalaStudent && !isSangeetStudent && (
              <Link href="/" className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-leaf hover:underline">
                <ArrowLeft size={15} aria-hidden="true" /> PACB public website
              </Link>
            )}
            <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{roleTitles[profile.role] ?? "PACB portal"}</h1>
            <p className="mt-2 text-sm leading-6 text-ink/60">
              {profile.school_id ? schoolsById.get(profile.school_id) ?? profile.school_id : profile.wing_id ? profile.wing_id : "Prayas Adhyayan Chakra"}
            </p>
          </>
        )}
        <div className={isSuperadmin ? "min-h-screen lg:grid lg:grid-cols-[280px_minmax(0,1fr)]" : isSchoolAdmin ? "min-h-screen lg:grid lg:grid-cols-[264px_minmax(0,1fr)]" : ""}>
          {isSuperadmin && (
            <aside className="border-b border-ink/10 bg-white text-ink lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r">
              <div className="flex h-full flex-col px-4 py-5 sm:px-5 lg:px-6 lg:py-7">
                <div className="mb-7 hidden items-center gap-3 lg:flex">
                  <Image
                    src="/images/Prayas/logo.jpg"
                    alt="Prayas Adhyayan Chakra logo"
                    width={44}
                    height={44}
                    className="h-11 w-11 shrink-0 rounded-xl border border-ink/10 object-cover"
                  />
                  <div><p className="text-sm font-bold leading-tight">Prayas Adhyayan Chakra</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[.2em] text-ink/45">Superadmin workspace</p></div>
                </div>
                <p className="mb-3 hidden px-3 text-[10px] font-bold uppercase tracking-[.2em] text-ink/45 lg:block">Workspace</p>
                <nav aria-label="Superadmin sections" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
                  {[
                    { id: "overview", label: "Dashboards", icon: LayoutDashboard },
                    { id: "students", label: "Students", icon: GraduationCap },
                    { id: "admins", label: "Admins", icon: Users },
                    { id: "fee-setup", label: "Fee setup", icon: WalletCards },
                    { id: "department-funds", label: "Department Funds", icon: Landmark },
                    { id: "wings", label: "Wings", icon: Network },
                    { id: "e-commerce", label: "E-commerce", icon: CircleDollarSign },
                    { id: "amar-pather", label: "Amar Pather", icon: ShoppingBag },
                    { id: "news", label: "News", icon: Newspaper },
                    { id: "admissions", label: "Transactions", icon: ClipboardList },
                    { id: "schools", label: "School operations", icon: Building2 },
                  ].map(({ id, label, icon: Icon }) => (
                    <button key={id} type="button" onClick={() => setSuperadminSection(id)} aria-current={superadminSection === id ? "page" : undefined}
                      className={`group flex shrink-0 items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm font-semibold transition ${superadminSection === id ? "border-red-100 bg-red-50 text-red-700 shadow-sm" : "border-transparent text-ink/65 hover:border-red-100 hover:bg-red-50 hover:text-red-700"}`}>
                      <Icon size={18} aria-hidden="true" /><span>{label}</span>
                    </button>
                  ))}
                </nav>
                <div className="mt-auto hidden border-t border-ink/10 pt-5 lg:block">
                  <div className="mb-3 rounded-2xl border border-ink/10 bg-gray-50 px-3.5 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-[.16em] text-ink/45">Signed in as</p>
                    <p className="mt-1 truncate text-xs font-medium text-ink/80">{email}</p>
                  </div>
                  <Link href="/" className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium text-ink/60 transition hover:bg-red-50 hover:text-red-700">
                    <ArrowLeft size={16} /> Return to public site
                  </Link>
                </div>
              </div>
            </aside>
          )}
          {isSchoolAdmin && (
            <aside className="border-b border-ink/10 bg-white text-ink lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r">
              <div className="flex h-full flex-col px-4 py-5 sm:px-5 lg:px-6 lg:py-7">
                <div className="mb-7 hidden items-center gap-3 lg:flex">
                  {schoolAdminSchoolLogo ? (
                    <Image
                      src={schoolAdminSchoolLogo}
                      alt={`${schoolAdminSchoolName} logo`}
                      width={44}
                      height={44}
                      className="h-11 w-11 shrink-0 rounded-xl border border-ink/10 bg-white p-0.5 object-contain"
                    />
                  ) : (
                    <span className="rounded-2xl bg-red-600 p-3 text-white shadow-lg shadow-red-950/10"><Building2 size={21} /></span>
                  )}
                  <div>
                    <p className="max-w-[170px] text-sm font-bold leading-tight">{schoolAdminSchoolName}</p>
                    <p className="mt-1 text-[10px] font-semibold uppercase tracking-[.2em] text-ink/45">Admin workspace</p>
                  </div>
                </div>
                <p className="mb-3 hidden px-3 text-[10px] font-bold uppercase tracking-[.2em] text-ink/45 lg:block">Workspace</p>
                <nav aria-label="School admin sections" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
                  {[
                    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
                    { id: "applications", label: "Applications", icon: ClipboardList },
                    { id: "students", label: "Students", icon: GraduationCap },
                    { id: "fee-payments", label: "Fee Payments", icon: Banknote },
                    { id: "fee-breakdown", label: "Fee Breakdown", icon: WalletCards },
                    { id: "admit-cards", label: "Admit Cards", icon: ClipboardCheck },
                    { id: "marksheets", label: "Marksheets", icon: FileSpreadsheet },
                    { id: "teachers-staff", label: "Teachers and Staff", icon: Users },
                    { id: "classes", label: "Classes", icon: BookOpen },
                    { id: "subjects", label: "Subjects", icon: ClipboardCheck },
                    { id: "timetable", label: "Time Table", icon: CalendarDays },
                    { id: "notifications", label: "Notification", icon: Bell },
                    { id: "rankers", label: "Rankers", icon: Trophy },
                  ].map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSchoolAdminSection(id)}
                      aria-current={schoolAdminSection === id ? "page" : undefined}
                      className={`flex shrink-0 items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm font-semibold transition ${schoolAdminSection === id ? "border-red-100 bg-red-50 text-red-700 shadow-sm" : "border-transparent text-ink/65 hover:border-red-100 hover:bg-red-50 hover:text-red-700"}`}
                    >
                      <Icon size={18} aria-hidden="true" /><span>{label}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSchoolAdminSection("news")}
                    aria-current={schoolAdminSection === "news" ? "page" : undefined}
                    className={`flex shrink-0 items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm font-semibold transition ${schoolAdminSection === "news" ? "border-red-100 bg-red-50 text-red-700 shadow-sm" : "border-transparent text-ink/65 hover:border-red-100 hover:bg-red-50 hover:text-red-700"}`}
                  >
                    <Newspaper size={18} aria-hidden="true" /><span>News</span>
                  </button>
                </nav>
                <div className="mt-auto hidden border-t border-ink/10 pt-5 lg:block">
                  <div className="mb-3 rounded-2xl border border-ink/10 bg-gray-50 px-3.5 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-[.16em] text-ink/45">Assigned school</p>
                    <p className="mt-1 text-xs font-medium text-ink/80">{profile.school_id ? schoolsById.get(profile.school_id) ?? profile.school_id : "No school assigned"}</p>
                    <p className="mt-2 truncate text-[11px] text-ink/55">{email}</p>
                  </div>
                  <Link href="/" className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium text-ink/60 transition hover:bg-red-50 hover:text-red-700">
                    <ArrowLeft size={16} aria-hidden="true" /> Return to public site
                  </Link>
                </div>
              </div>
            </aside>
          )}
          <section className={isSuperadmin || isSchoolAdmin ? "min-w-0 bg-[#fff7f8] px-4 py-6 sm:px-7 lg:px-9 lg:py-8 xl:px-12" : ""}>
            {isSchoolAdmin && schoolAdminSection !== "applications" && (
              <>
                <div className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#f1dfe2] bg-white px-4 py-3.5 shadow-sm sm:px-5">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-red-50 p-2.5 text-red-600"><Building2 size={19} aria-hidden="true" /></div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[.12em] text-[#414141]">School operations</p>
                      <p className="mt-0.5 text-xs text-[#6b7280]">{profile.school_id ? schoolsById.get(profile.school_id) ?? profile.school_id : "School not assigned"} · {email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={signOut} className="inline-flex items-center gap-2 rounded-xl border border-[#f1dfe2] px-3 py-2 text-sm font-semibold text-[#5b5563] transition hover:border-[#cbd8ce] hover:bg-[#fff7f8]">
                      <LogOut size={16} aria-hidden="true" /><span className="hidden sm:inline">Sign out</span>
                    </button>
                  </div>
                </div>
                <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[#f1dfe2] pb-5">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[.18em] text-red-600">School management</p>
                    <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl">
                      {SCHOOL_ADMIN_SECTION_TITLES[schoolAdminSection] ?? "School management"}
                    </h1>
                    <p className="mt-2 text-sm text-[#6b7280]">Records and actions are limited to your assigned school.</p>
                  </div>
                  <span className="rounded-full border border-red-100 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
                    {profile.school_id ? schoolsById.get(profile.school_id) ?? profile.school_id : "School access required"}
                  </span>
                </div>
              </>
            )}
            {isSuperadmin && (
              <>
              <div className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#f1dfe2] bg-white px-4 py-3.5 shadow-sm sm:px-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-red-50 p-2.5 text-[#DC2626]"><ShieldCheck size={19} aria-hidden="true" /></div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[.12em] text-[#DC2626]">PACB management console</p>
                    <p className="mt-0.5 text-xs text-[#6b7280]">Organization-wide administrator access</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!isSuperadminDepartmentFundsView && <label className="flex items-center gap-2">
                    <span className="sr-only">Filter by school</span>
                    <select
                      aria-label="Filter dashboard by school"
                      value={selectedSchoolId}
                      onChange={(event) => {
                        setSelectedSchoolId(event.target.value);
                      }}
                      className="max-w-[190px] rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm font-semibold text-ink outline-none transition focus:border-[#DC2626] focus:ring-2 focus:ring-red-600/15"
                    >
                      <option value="">All Schools</option>
                      {data.schools.map((school) => (
                        <option key={value(school, "id")} value={value(school, "id")}>{value(school, "name")}</option>
                      ))}
                    </select>
                  </label>}
                  <Link href="/" aria-label="Return to public site" className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#5b5563] transition hover:bg-[#fff7f8]">
                    <ArrowLeft size={16} aria-hidden="true" /><span className="hidden sm:inline">Public site</span>
                  </Link>
                  <button onClick={signOut} className="inline-flex items-center gap-2 rounded-xl border border-[#f1dfe2] px-3 py-2 text-sm font-semibold text-[#5b5563] transition hover:border-[#cbd8ce] hover:bg-[#fff7f8]">
                    <LogOut size={16} aria-hidden="true" /><span className="hidden sm:inline">Sign out</span>
                  </button>
                </div>
              </div>
              <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[#f1dfe2] pb-5">
                <div>
                  {!isSuperadminWingsView && <p className="text-xs font-bold uppercase tracking-[.18em] text-[#DC2626]">{isSuperadminAmarPatherView ? "Store administration" : "Organization management"}</p>}
                  <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                    {{ overview: "Dashboards", students: "Students", admissions: "Transactions", schools: "School operations", admins: "Admins", "fee-setup": "Fee setup", "department-funds": "Department Fund Management", wings: "Wings", "e-commerce": "E-commerce", "amar-pather": "Amar Pather Admin", news: "News" }[superadminSection]}
                  </h1>
                  {!isSuperadminWingsView && <p className="mt-2 text-sm text-[#6b7280]">
                    {isSuperadminDepartmentFundsView
                      ? "Create department accounts, approve fund requests and transfers, and review financial activity."
                      : isSuperadminAmarPatherView
                      ? "Manage Amar Pather products, orders, payments, and store settings."
                      : <>{selectedSchoolId ? schoolsById.get(selectedSchoolId) ?? "Selected school" : "All schools"}{" · "}wing and commerce activity remains separately scoped</>}
                  </p>}
                </div>
                {!isSuperadminWingsView && <div className="flex items-center gap-2 rounded-full border border-red-100 bg-white px-3.5 py-2 text-xs font-semibold text-[#DC2626] shadow-sm">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" /> Secure administrator session
                </div>}
              </div>
              </>
            )}
        {!(isSuperadminAmarPatherView) && (!isSuperadminWingsView || messageIsError) && <ActionMessage error={messageIsError}>{message}</ActionMessage>}
        {isSuperadminDepartmentFundsView ? (
          <DepartmentFundManagement />
        ) : isSuperadminAmarPatherView ? (
          <AmarPatherAdmin />
        ) : loading ? (
          <p className="mt-10 text-sm text-ink/60">Loading your authorized records…</p>
        ) : (
          <div className="mt-7 space-y-6">
            {profile.role === "student" && (
              <>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <Stat label="Student ID" value={value(data.students[0] ?? {}, "student_code") || "—"} icon={GraduationCap} />
                  <Stat label="Class / section" value={studentClassLabel} icon={BookOpen} />
                  <Stat label="Pending fees" value={money(visibleInvoices.filter((invoice) => ["pending", "partial"].includes(value(invoice, "status"))).reduce((sum, invoice) => sum + outstandingBalance(invoice), 0))} icon={CircleDollarSign} />
                  <Stat label="Payments" value={String(previousPayments.length)} icon={Banknote} />
                </div>
                <div className="grid gap-6 lg:grid-cols-2">
                  <Panel title="Student details">
                    {data.students[0] ? (
                      <dl className="grid grid-cols-2 gap-4 text-sm">
                        <div><dt className="text-ink/50">Name</dt><dd className="mt-1 font-semibold text-ink">{value(data.students[0], "full_name")}</dd></div>
                        <div><dt className="text-ink/50">Course / class</dt><dd className="mt-1 font-semibold text-ink">{studentClassLabel}</dd></div>
                        {isSangeetStudent && <div><dt className="text-ink/50">Instrument</dt><dd className="mt-1 font-semibold text-ink">{value(data.students[0], "instrument") || "Not assigned"}</dd></div>}
                        <div><dt className="text-ink/50">Student ID</dt><dd className="mt-1 font-semibold text-ink">{value(data.students[0], "student_code")}</dd></div>
                        <div><dt className="text-ink/50">Guardian</dt><dd className="mt-1 font-semibold text-ink">{value(data.students[0], "guardian_name")}</dd></div>
                        <div><dt className="text-ink/50">Contact</dt><dd className="mt-1 font-semibold text-ink">{value(data.students[0], "guardian_phone")}</dd></div>
                      </dl>
                    ) : <Empty>Student profile has not been linked yet.</Empty>}
                  </Panel>
                  {profile.school_id && <Panel title="Withdrawal request" description="A withdrawal is official only after school administration approves it.">
                    {value(studentWithdrawalRequest ?? {}, "status") === "pending" ? (
                      <p className="text-sm text-ink/65">Your request is awaiting school review. Your student account remains active until approval.</p>
                    ) : value(studentWithdrawalRequest ?? {}, "status") === "approved" ? (
                      <p className="text-sm text-ink/65">Your withdrawal was approved and your student account is inactive.</p>
                    ) : (
                      <>
                        {value(studentWithdrawalRequest ?? {}, "status") === "declined" && (
                          <p className="mb-3 text-sm text-red-700">Your previous request was declined. You may submit a new request.</p>
                        )}
                        <form onSubmit={(event) => void submitWithdrawalRequest(event)} className="space-y-3">
                          <label className="block text-sm font-semibold text-ink">
                            Reason for leaving
                            <textarea
                              value={withdrawalReason}
                              onChange={(event) => setWithdrawalReason(event.target.value)}
                              maxLength={2000}
                              required
                              rows={4}
                              className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-leaf"
                            />
                          </label>
                          <button disabled={busy} className="rounded-full bg-leaf px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50">
                            Submit withdrawal request
                          </button>
                        </form>
                      </>
                    )}
                  </Panel>}
                  <Panel title="Previous payments">
                    {previousPayments.length ? <div className="space-y-3">{previousPayments.map((payment) => (
                      <div key={value(payment, "id")} className="flex items-center justify-between gap-3 border-b border-ink/10 pb-3 text-sm">
                        <div><p className="font-semibold text-ink">{scheduledPaymentLabel(payment) || (value(payment, "payment_type") === "admission" ? "Admission fee" : `${value(payment, "payment_type")} · ${value(payment, "method")}`)}</p><p className="mt-1 text-xs text-ink/50">{value(payment, "method").toUpperCase()} · {textDate(value(payment, "payment_date"))} · {value(payment, "status")}</p></div>
                        <strong>{money(payment.amount)}</strong>
                      </div>
                    ))}</div> : <Empty>No payment records yet.</Empty>}
                  </Panel>
                  <Panel title="Upcoming payments" description={upcomingPaymentsDescription}>
                    {sangeetMonthlyPaymentNotice && <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-800">{sangeetMonthlyPaymentNotice}</p>}
                    {kabyaKanonMonthlyPaymentNotice && <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-800">{kabyaKanonMonthlyPaymentNotice}</p>}
                    {upcomingPayments.length ? (
                      <div className="space-y-3">{upcomingPayments.map((payment) => (
                        <div key={payment.id} className="border-b border-ink/10 pb-3 text-sm">
                          <div className="flex items-center justify-between gap-3">
                            <div><p className="font-semibold text-ink">{payment.description}</p><p className="mt-1 text-xs text-ink/50">{payment.period}</p></div>
                            <div className="flex items-center gap-3">
                              {payment.notConfigured ? (
                                <span className="text-xs font-semibold text-amber-700">Not configured</span>
                              ) : (
                                <strong>{money(payment.amount)}</strong>
                              )}
                              {payment.notConfigured ? null : payment.paymentStatus === "pending" ? (
                                <span className="text-xs font-semibold text-amber-700">Pending review</span>
                              ) : payment.paymentStatus === "approved" ? (
                                <span className="text-xs font-semibold text-emerald-700">Paid</span>
                              ) : payment.payable === false ? (
                                <span className="text-xs font-semibold text-ink/55">Available in {payment.availableIn}</span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setSelectedFeePaymentId(payment.id);
                                    setFeePaymentReference("");
                                  }}
                                  className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  Pay
                                </button>
                              )}
                            </div>
                          </div>
                          {payment.lateFeeAmount ? <p className="mt-1 text-xs font-medium text-red-700">Late fine: {money(payment.lateFeeAmount)} ({payment.lateDays} day{payment.lateDays === 1 ? "" : "s"} at ₹5/day)</p> : null}
                          {payment.paymentStatus === "declined" && payment.payable !== false && <p className="mt-2 text-xs text-red-700">Previous payment was declined. You can submit again.</p>}
                          {selectedFeePaymentId === payment.id && (
                            <form onSubmit={(event) => void submitStudentFeePayment(event, payment)} className="mt-3 grid gap-3 rounded-xl bg-[#ffffff] p-3 sm:grid-cols-2">
                              <p className="text-xs leading-5 text-ink/65 sm:col-span-2">Pay outside the portal, then submit the details for administrator review. This does not charge your account online.</p>
                              <label className="block text-xs font-semibold text-ink">
                                Payment method
                                <span className="mt-1.5 block rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm">Cash only</span>
                              </label>
                              <label className="block text-xs font-semibold text-ink">
                                Payment reference
                                <input
                                  value={feePaymentReference}
                                  onChange={(event) => setFeePaymentReference(event.target.value)}
                                  maxLength={100}
                                  placeholder="Optional"
                                  className="mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm"
                                />
                              </label>
                              <div className="flex gap-2 sm:col-span-2">
                                <button disabled={busy} className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50">
                                  {busy ? "Submitting…" : "Submit for review"}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setSelectedFeePaymentId("")}
                                  className="rounded-full border border-ink/15 px-4 py-2 text-xs font-bold text-ink disabled:opacity-50"
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      ))}</div>
                    ) : <Empty>No upcoming fee payments are scheduled.</Empty>}
                  </Panel>
                </div>
                <div className="grid gap-6 lg:grid-cols-2">
                  <Panel title="Weekly timetable">
                    {isChitrakalaStudent ? <ChitrakalaStudentTimetable /> : isSangeetStudent ? <SangeetKalaStudentTimetable /> : isKabyaKanonStudent ? <KabyaKanonStudentTimetable /> : data.timetable.length ? <div className="space-y-3">{data.timetable.map((slot) => (
                      <div key={value(slot, "id")} className="rounded-xl bg-[#ffffff] p-3 text-sm">
                        <strong className="text-leaf">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][Number(slot.weekday) - 1] ?? "Day"} · Period {value(slot, "period_number")}</strong>
                        <p className="mt-1 text-ink">{value(subjectById.get(value(slot, "subject_id")) ?? {}, "name")} · {value(slot, "starts_at")}–{value(slot, "ends_at")}</p>
                        <p className="text-xs text-ink/55">{value(staffById.get(value(slot, "teacher_id")) ?? {}, "full_name")} {value(slot, "room") ? `· ${value(slot, "room")}` : ""}</p>
                      </div>
                    ))}</div> : <Empty>Timetable has not been published yet.</Empty>}
                  </Panel>
                  <Panel title="Admit cards & marksheets" description="Documents are private and available only to your signed-in account.">
                    {profile.school_id ? <SchoolAdmitCard /> : <Empty>Admit cards are available only for school students.</Empty>}
                    {data.documents.length > 0 && (
                      <div className="mt-4 border-t border-ink/10 pt-4">
                        <p className="mb-3 text-xs font-bold uppercase tracking-wide text-ink/45">Other private documents</p>
                        <div className="space-y-3">{data.documents.map((document) => (
                          <div key={value(document, "id")} className="flex items-center justify-between gap-3 rounded-xl bg-[#ffffff] p-3">
                            <div><p className="font-semibold text-ink">{value(document, "title")}</p><p className="text-xs text-ink/55">{value(document, "document_type").replace("_", " ")}</p></div>
                            <button onClick={() => void downloadDocument(document)} className="inline-flex items-center gap-2 text-sm font-bold text-leaf"><Download size={16} /> Download</button>
                          </div>
                        ))}</div>
                      </div>
                    )}
                  </Panel>
                </div>
                <Panel title="School notifications">
                  {data.notifications.length ? (
                    <div className="space-y-3">
                      {data.notifications.map((notice) => {
                        const link = safeHttpUrl(value(notice, "link_url"));
                        return (
                          <article key={value(notice, "id")} className="border-b border-ink/10 pb-3">
                            <h3 className="font-bold text-ink">{value(notice, "title")}</h3>
                            {link ? (
                              <a href={link} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-leaf hover:underline">
                                Open link <ArrowUpRight size={14} aria-hidden="true" />
                              </a>
                            ) : <p className="mt-1 text-xs text-ink/50">Link not available.</p>}
                          </article>
                        );
                      })}
                    </div>
                  ) : <Empty>No school notifications have been posted.</Empty>}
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
                      }} className={`rounded-2xl border p-4 text-left ${selectedSlot === value(slot, "id") ? "border-leaf bg-[#fff5f6]" : "border-ink/10 bg-[#ffffff]"}`}>
                        <p className="text-xs font-bold uppercase tracking-wide text-leaf">{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][Number(slot.weekday) - 1] ?? "Day"} · Period {value(slot, "period_number")}</p>
                        <p className="mt-2 font-bold text-ink">{value(subjectById.get(value(slot, "subject_id")) ?? {}, "name")}</p>
                        <p className="mt-1 text-sm text-ink/65">{sectionName(value(slot, "class_section_id"))}</p>
                        <p className="mt-1 text-xs text-ink/50">{value(slot, "starts_at")}–{value(slot, "ends_at")} {value(slot, "room") ? `· ${value(slot, "room")}` : ""}</p>
                      </button>
                    ))}</div>
                  ) : <Empty>Your weekly timetable has not been assigned.</Empty>}
                </Panel>
                <Panel title="Take attendance" description="Choose a class section and period. Mark each student present or absent, then save attendance for the full roster at once.">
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
                    <>
                      <div className="mt-5 divide-y divide-ink/10">
                        {classRoster.map((student) => {
                          const studentId = value(student, "id");
                          const attendanceDate = schoolCalendarDate(new Date()).date;
                          const attendanceKey = `${attendanceDate}:${selectedSlot}:${studentId}`;
                          const savedStatus = attendanceForStudent(studentId, selectedSlot, attendanceDate);
                          const status = attendanceStatuses[attendanceKey] ?? savedStatus;
                          return (
                            <div key={studentId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                              <div><p className="font-semibold text-ink">{value(student, "full_name")}</p><p className="text-xs text-ink/50">Roll {value(student, "roll_number")}</p></div>
                              <div className="flex items-center gap-3">
                                {(["present", "absent"] as const).map((option) => (
                                  <label key={option} className="inline-flex cursor-pointer items-center gap-1.5 text-sm capitalize">
                                    <input
                                      type="radio"
                                      name={`attendance-${studentId}`}
                                      value={option}
                                      checked={status === option}
                                      onChange={() => setAttendanceStatuses((current) => ({
                                        ...current,
                                        [attendanceKey]: option,
                                      }))}
                                    />
                                    {option}
                                  </label>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        disabled={busy || !selectedSlot}
                        onClick={() => void saveAttendance()}
                        className="mt-4 rounded-full bg-leaf px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {busy ? "Saving…" : "Save attendance"}
                      </button>
                    </>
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
                          className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${summaryPeriod === period ? "bg-[#DC2626] text-white" : "bg-red-50 text-ink/70 hover:bg-red-100"}`}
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
                              <div className="h-2.5 overflow-hidden rounded-full bg-[#f6ecee]" title={`Collections: ${money(school.collections)}`}>
                                <div className="h-full rounded-full bg-[#DC2626] transition-[width]" style={{ width: `${(school.collections / maxSchoolFinanceAmount) * 100}%` }} />
                              </div>
                              <div className="h-2.5 overflow-hidden rounded-full bg-[#f6ecee]" title={`Expenses: ${money(school.expenses)}`}>
                                <div className="h-full rounded-full bg-[#cf5a52] transition-[width]" style={{ width: `${(school.expenses / maxSchoolFinanceAmount) * 100}%` }} />
                              </div>
                            </div>
                          </div>
                        ))}
                        <div className="flex flex-wrap gap-4 border-t border-ink/10 pt-4 text-xs font-semibold text-ink/65">
                          <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> Collections</span>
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
                          <div key={value(school, "school_id")} className="rounded-2xl bg-[#ffffff] p-4">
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
                          <div key={value(wing, "wing_id")} className="rounded-2xl bg-[#ffffff] p-4">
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
                        <div key={period} className="rounded-xl bg-[#ffffff] p-3">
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
                        <div key={period} className="rounded-xl bg-[#ffffff] p-3">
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
                {isSchoolAdmin && schoolAdminSection === "fee-payments" ? (
                  <div className="overflow-x-auto rounded-2xl border border-[#f1dfe2] bg-white shadow-sm">
                    <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
                      <thead className="bg-[#fff7f8] text-xs uppercase tracking-wide text-[#6b7280]">
                        <tr>
                          <th className="px-4 py-4">Date</th>
                          <th className="px-4 py-4">Full name</th>
                          <th className="px-4 py-4">Class</th>
                          <th className="px-4 py-4">Section</th>
                          <th className="px-4 py-4">Roll number</th>
                          <th className="px-4 py-4">Fee amount</th>
                          <th className="px-4 py-4">Payment mode</th>
                          <th className="px-4 py-4">Approval</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f6ecee]">
                        {schoolFeePayments.map((payment) => {
                          const student = studentById.get(value(payment, "student_id"));
                          const section = classById.get(value(student ?? {}, "class_section_id"));
                          const status = value(payment, "status");
                          const method = value(payment, "method");
                          return (
                            <tr key={value(payment, "id")} className="align-top">
                              <td className="whitespace-nowrap px-4 py-4 text-[#5b5563]">{textDate(value(payment, "payment_date"))}</td>
                              <td className="px-4 py-4 font-semibold text-ink">{value(student ?? {}, "full_name") || "Student"}</td>
                              <td className="px-4 py-4 text-[#4b5563]">{value(section ?? {}, "class_name") || "—"}</td>
                              <td className="px-4 py-4 text-[#4b5563]">{value(section ?? {}, "section_name") || "—"}</td>
                              <td className="px-4 py-4 text-[#4b5563]">{value(student ?? {}, "roll_number") || "—"}</td>
                              <td className="whitespace-nowrap px-4 py-4 font-semibold text-ink">{money(payment.amount)}</td>
                              <td className="px-4 py-4 font-medium uppercase text-[#4b5563]">{method || "—"}</td>
                              <td className="px-4 py-4">
                                <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${status === "approved" ? "bg-red-50 text-[#DC2626]" : status === "declined" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>
                                  {status || "Pending"}
                                </span>
                                {status === "pending" && method === "cash" && (
                                  <div className="mt-2 flex gap-2">
                                    <button type="button" onClick={() => void decidePayment(payment, "approved")} disabled={busy} className="rounded-lg bg-[#DC2626] px-2.5 py-1.5 text-xs font-bold text-white disabled:opacity-50">Approve</button>
                                    <button type="button" onClick={() => void decidePayment(payment, "declined")} disabled={busy} className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-bold text-red-800 disabled:opacity-50">Decline</button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                        {!schoolFeePayments.length && (
                          <tr><td colSpan={8} className="px-4 py-10 text-center text-sm text-[#6b7280]">No monthly or yearly fee payments found.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                ) : isSchoolAdmin && schoolAdminSection === "applications" ? (
                  <div className="overflow-x-auto rounded-2xl border border-[#f1dfe2] bg-white shadow-sm">
                    <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
                      <thead className="bg-[#fff7f8] text-xs uppercase tracking-wide text-[#6b7280]">
                        <tr>
                          <th className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span>Full name</span>
                              <button type="button" aria-label="Filter by applicant name" aria-expanded={showApplicationNameFilter} onClick={() => setShowApplicationNameFilter((shown) => !shown)} className={`rounded-md p-1 transition ${showApplicationNameFilter || applicationNameFilter ? "bg-red-50 text-red-700" : "text-[#6b7280] hover:bg-white hover:text-[#4b5563]"}`}>
                                <Filter size={15} aria-hidden="true" />
                              </button>
                            </div>
                            {showApplicationNameFilter && (
                              <input autoFocus type="search" value={applicationNameFilter} onChange={(event) => setApplicationNameFilter(event.target.value)} placeholder="Filter names" className="mt-2 w-40 rounded-lg border border-ink/15 bg-white px-2.5 py-2 text-xs font-normal normal-case tracking-normal text-ink outline-none focus:border-[#DC2626]" />
                            )}
                          </th>
                          <th className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span>Applied class</span>
                              <button type="button" aria-label="Filter by applied class" aria-expanded={showApplicationClassFilter} onClick={() => setShowApplicationClassFilter((shown) => !shown)} className={`rounded-md p-1 transition ${showApplicationClassFilter || applicationClassFilter ? "bg-red-50 text-red-700" : "text-[#6b7280] hover:bg-white hover:text-[#4b5563]"}`}>
                                <Filter size={15} aria-hidden="true" />
                              </button>
                            </div>
                            {showApplicationClassFilter && (
                              <select value={applicationClassFilter} onChange={(event) => setApplicationClassFilter(event.target.value)} className="mt-2 w-40 rounded-lg border border-ink/15 bg-white px-2.5 py-2 text-xs font-normal normal-case tracking-normal text-ink outline-none focus:border-[#DC2626]">
                                <option value="">All classes</option>
                                {applicationClassOptions.map((className) => <option key={className} value={className}>{className}</option>)}
                              </select>
                            )}
                          </th>
                          <th className="px-4 py-4">Payment mode</th>
                          <th className="px-4 py-4">Assign section</th>
                          <th className="px-4 py-4">Roll number</th>
                          <th className="px-4 py-4">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f6ecee]">
                        {filteredAdmissions.map((admission) => {
                          const admissionId = value(admission, "id");
                          const admissionPayment = data.admissionPayments.find((payment) => value(payment, "admission_id") === admissionId);
                          const isPending = value(admission, "status") === "pending";
                          const pendingCashPayment = value(admissionPayment ?? {}, "method") === "cash"
                            && value(admissionPayment ?? {}, "status") === "pending";
                          const admissionFeeConfirmed = !admissionPayment
                            || value(admissionPayment, "status") === "approved"
                            || pendingCashPayment;
                          const approveLabel = pendingCashPayment ? "Approve & confirm cash" : "Approve";
                          const approvedStudent = data.students.find((student) =>
                            value(student, "school_id") === value(admission, "school_id")
                            && value(student, "full_name").trim().toLowerCase() === value(admission, "applicant_name").trim().toLowerCase(),
                          );
                          const formId = `admission-review-${admissionId}`;
                          const matchingSections = data.sections.filter((section) =>
                            value(section, "school_id") === value(admission, "school_id")
                            && matchesAdmissionClass(value(section, "class_name"), value(admission, "requested_class")),
                          );
                          return (
                            <tr key={admissionId} className="align-top">
                              <td className="px-4 py-4">
                                <p className="font-bold text-ink">{value(admission, "applicant_name")}</p>
                                <p className="mt-1 text-xs text-[#6b7280]">{value(admission, "phone")}</p>
                                <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${isPending ? "bg-amber-50 text-amber-800" : "bg-red-50 text-[#DC2626]"}`}>{value(admission, "status")}</span>
                              </td>
                              <td className="px-4 py-4 font-semibold text-[#4b5563]">{value(admission, "requested_class")}</td>
                              <td className="px-4 py-4">
                                <p className="font-medium capitalize text-[#4b5563]">{value(admissionPayment ?? {}, "method") || "Not recorded"}</p>
                                <p className="mt-1 text-xs capitalize text-[#6b7280]">{value(admissionPayment ?? {}, "status") || "Not submitted"}</p>
                              </td>
                              <td className="px-4 py-4">
                                {isPending ? (
                                  <select form={formId} name="class_section_id" required defaultValue="" className="w-full rounded-lg border border-[#f1dfe2] bg-white px-2.5 py-2 text-xs">
                                    <option value="" disabled>Choose section</option>
                                    {matchingSections.map((section) => <option key={value(section, "id")} value={value(section, "id")}>{sectionName(value(section, "id"))}</option>)}
                                  </select>
                                ) : <span className="text-[#5b5563]">{approvedStudent ? sectionName(value(approvedStudent, "class_section_id")) : "—"}</span>}
                              </td>
                              <td className="px-4 py-4">
                                {isPending ? (
                                  <input form={formId} name="roll_number" required placeholder="Assign roll" className="w-28 rounded-lg border border-[#f1dfe2] px-2.5 py-2 text-xs" />
                                ) : <span className="text-[#5b5563]">{value(approvedStudent ?? {}, "roll_number") || "—"}</span>}
                              </td>
                              <td className="px-4 py-4">
                                <div className="flex flex-wrap gap-2">
                                  {isPending && (
                                    <>
                                      <form id={formId} onSubmit={(event) => {
                                        event.preventDefault();
                                        void decideAdmission(admission, "approved", event.currentTarget);
                                      }}>
                                        <button type="submit" disabled={busy || !matchingSections.length || !admissionFeeConfirmed} className="rounded-lg bg-[#DC2626] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{approveLabel}</button>
                                      </form>
                                      <button type="button" disabled={busy} onClick={() => void decideAdmission(admission, "declined")} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-800 disabled:opacity-50">Decline</button>
                                    </>
                                  )}
                                  <button type="button" onClick={() => downloadAdmissionForm(admission)} className="inline-flex items-center gap-1.5 rounded-lg border border-[#f1dfe2] px-3 py-2 text-xs font-bold text-[#4b5563]">
                                    <Download size={14} aria-hidden="true" /> Download application
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {!filteredAdmissions.length && (
                          <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-[#6b7280]">{visibleAdmissions.length ? "No applications match these filters." : "No applications to display."}</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                ) : <div className="grid gap-6 xl:grid-cols-2">
                  {adminSectionVisible("admissions", "applications") && profile.role !== "wing_admin" && <Panel title="Admission applications" description="Review each application and its private documents, then assign a class/section and roll number.">
                    {visibleAdmissions.length ? <div className="space-y-4">{visibleAdmissions.map((admission) => {
                      const classXDetails = objectValue(admission.class_x_details);
                      const classXMarks = objectValue(classXDetails.marks);
                      const documents = data.admissionDocuments.filter((document) => value(document, "admission_id") === value(admission, "id"));
                      const admissionPayment = data.admissionPayments.find((payment) => value(payment, "admission_id") === value(admission, "id"));
                      const pendingCashPayment = value(admissionPayment ?? {}, "method") === "cash"
                        && value(admissionPayment ?? {}, "status") === "pending";
                      const admissionFeeConfirmed = !admissionPayment
                        || value(admissionPayment, "status") === "approved"
                        || pendingCashPayment;
                      const approveLabel = pendingCashPayment ? "Approve & confirm cash" : "Approve";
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
                            <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold capitalize text-[#DC2626]">{value(admission, "status")}</span>
                            <button type="button" onClick={() => downloadAdmissionForm(admission)} className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-3 py-1.5 text-xs font-bold text-ink">
                              <Download size={14} aria-hidden="true" /> Download
                            </button>
                          </div>
                        </div>
                        <p className="mt-2 text-xs text-ink/55">Submitted {textDate(value(admission, "created_at"))}</p>
                        <details className="mt-3 rounded-xl bg-[#ffffff] p-3">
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
                            <button disabled={busy || !admissionFeeConfirmed} className="inline-flex items-center gap-1 rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white disabled:opacity-50"><Check size={14} /> {approveLabel}</button>
                            <button type="button" disabled={busy} onClick={() => void decideAdmission(admission, "declined")} className="inline-flex items-center gap-1 rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-800"><X size={14} /> Decline</button>
                          </div>
                        </form>}
                      </div>
                    );})}</div> : <Empty>No admission applications have been submitted.</Empty>}
                  </Panel>}
                  {adminSectionVisible("admissions", "fee-payments") && <Panel title="Payment approvals" description="Review student-submitted payments. Verify cash receipts or payment references before approving.">
                    {reviewablePayments.length ? <div className="space-y-3">{reviewablePayments.map((payment) => {
                      const student = studentById.get(value(payment, "student_id"));
                      const invoice = data.invoices.find((item) => value(item, "id") === value(payment, "invoice_id"));
                      return <div key={value(payment, "id")} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#ffffff] p-3">
                        <div>
                          <p className="font-semibold text-ink">{value(student ?? {}, "full_name") || "Student"} · {money(payment.amount)}</p>
                          <p className="mt-1 text-xs text-ink/55">{value(student ?? {}, "class_name") || sectionName(value(student ?? {}, "class_section_id"))} · Roll {value(student ?? {}, "roll_number") || "—"}</p>
                          <p className="mt-1 text-xs text-ink/55">{value(payment, "payment_type")} · {value(payment, "method").toUpperCase()} · {scheduledPaymentLabel(payment) || value(invoice ?? {}, "description") || "Fee"} · {textDate(value(payment, "payment_date"))}</p>
                          {paymentReferenceDetails(payment) && <p className="mt-1 text-xs text-ink/55">Reference: {paymentReferenceDetails(payment)}</p>}
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => void decidePayment(payment, "approved")} disabled={busy} className="rounded-full bg-leaf px-3 py-2 text-xs font-bold text-white">Approve</button>
                          <button onClick={() => void decidePayment(payment, "declined")} disabled={busy} className="rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-800">Decline</button>
                        </div>
                      </div>;
                    })}</div> : <Empty>{isChitrakalaWingAdmin ? "No pending monthly payment claims." : "No pending payment claims."}</Empty>}
                  </Panel>}
                  {adminSectionVisible("admissions", "fee-payments") && <Panel title="Payment history" description="Review fee type, student class, payment method, and current approval status.">
                    {Object.values(paymentColumnFilters).some((filter) => filter.trim()) && (
                      <button
                        type="button"
                        onClick={() => setPaymentColumnFilters({})}
                        className="mb-3 text-xs font-semibold text-leaf hover:underline"
                      >
                        Clear payment filters
                      </button>
                    )}
                    {data.payments.length ? (
                      filteredPaymentHistory.length ? (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[1350px] border-collapse text-left text-xs">
                            <thead className="border-b border-ink/10 bg-[#fff7f8] text-[#6b7280]">
                              <tr>
                                {paymentHistoryColumns.map(({ id, label }) => (
                                  <th key={id} className="px-3 py-3 align-top">
                                    <div className="flex items-center gap-1 whitespace-nowrap font-bold uppercase tracking-wide">
                                      <span>{label}</span>
                                      <button
                                        type="button"
                                        aria-label={`Filter payment history by ${label}`}
                                        aria-expanded={Boolean(openPaymentColumnFilters[id])}
                                        onClick={() => setOpenPaymentColumnFilters((filters) => ({ ...filters, [id]: !filters[id] }))}
                                        className={`rounded-md p-1 transition ${openPaymentColumnFilters[id] || paymentColumnFilters[id] ? "bg-red-50 text-red-700" : "text-[#6b7280] hover:bg-white hover:text-[#4b5563]"}`}
                                      >
                                        <Filter size={14} aria-hidden="true" />
                                      </button>
                                    </div>
                                    {openPaymentColumnFilters[id] && (
                                      <input
                                        autoFocus={id === Object.keys(openPaymentColumnFilters).find((key) => openPaymentColumnFilters[key])}
                                        type="search"
                                        aria-label={`Filter payment history by ${label}`}
                                        value={paymentColumnFilters[id] ?? ""}
                                        onChange={(event) => setPaymentColumnFilters((filters) => ({ ...filters, [id]: event.target.value }))}
                                        placeholder="Filter"
                                        className="mt-2 w-32 rounded-md border border-ink/15 bg-white px-2 py-1.5 text-xs font-normal normal-case tracking-normal text-ink outline-none focus:border-[#DC2626]"
                                      />
                                    )}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#f6ecee]">
                              {filteredPaymentHistory.map((payment) => (
                                <tr key={value(payment, "id")} className="text-[#4b5563]">
                                  {paymentHistoryColumns.map(({ id, getValue }) => {
                                    const cell = getValue(payment);
                                    return (
                                      <td key={id} className={`px-3 py-3 ${id === "amount" ? "whitespace-nowrap font-semibold" : ""} ${id === "status" || id === "type" ? "capitalize" : ""}`}>
                                        {cell || "—"}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : <Empty>No payments match these filters.</Empty>
                    ) : <Empty>No student fee payments have been recorded.</Empty>}
                  </Panel>}
                  {adminSectionVisible("admissions", "applications") && profile.role !== "wing_admin" && <Panel title="Admission payment approvals" description="Review non-cash admission payments here. Pending cash is confirmed when you approve its application.">
                    {pendingAdmissionPayments.length ? <div className="space-y-3">{pendingAdmissionPayments.map((payment) => {
                      const admission = admissionsById.get(value(payment, "admission_id"));
                      const proof = data.admissionDocuments.find((document) => value(document, "storage_path") === value(payment, "proof_path"));
                      return <div key={value(payment, "id")} className="rounded-xl bg-[#ffffff] p-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-ink">{value(admission ?? {}, "applicant_name") || "Applicant"} · {money(payment.amount)}</p>
                            <p className="mt-1 text-xs text-ink/55">{value(payment, "method").toUpperCase()} · {value(payment, "reference_number") || "Cash"} · {textDate(value(payment, "created_at"))}</p>
                            <p className="mt-1 text-xs text-ink/55">Application: {value(admission ?? {}, "status") || "not loaded"}</p>
                          </div>
                          <div className="flex gap-2">
                            {proof && <button type="button" onClick={() => void openAdmissionDocument(proof)} disabled={busy} className="rounded-full border border-ink/15 px-3 py-2 text-xs font-bold text-ink">Proof</button>}
                            <button onClick={() => void decideAdmissionPayment(payment, "approved")} disabled={busy || value(admission ?? {}, "status") === "declined"} className="rounded-full bg-leaf px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Approve payment</button>
                            <button onClick={() => void decideAdmissionPayment(payment, "declined")} disabled={busy} className="rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-800">Decline</button>
                          </div>
                        </div>
                      </div>;
                    })}</div> : <Empty>No pending admission payments.</Empty>}
                  </Panel>}
                </div>
                }
                  </>
                )}
                {isSchoolAdmin && schoolAdminSection === "marksheets" && (
                  <SchoolMarksheetBuilder
                    schoolName={schoolAdminSchoolName}
                    schoolLogo={schoolAdminSchoolLogo}
                    sections={schoolAdminSections
                      .filter((section) => value(section, "active") === "true")
                      .map((section) => ({
                        id: value(section, "id"),
                        className: value(section, "class_name"),
                        sectionName: value(section, "section_name"),
                      }))}
                    students={data.students
                      .filter((student) => value(student, "status") === "active")
                      .map((student) => ({
                        id: value(student, "id"),
                        studentCode: value(student, "student_code"),
                        fullName: value(student, "full_name"),
                        dateOfBirth: value(student, "date_of_birth"),
                        guardianName: value(student, "guardian_name"),
                        classSectionId: value(student, "class_section_id"),
                        rollNumber: value(student, "roll_number"),
                      }))}
                    subjects={data.subjects.map((subject) => ({
                      id: value(subject, "id"),
                      name: value(subject, "name"),
                      classSectionId: value(subject, "class_section_id"),
                    }))}
                  />
                )}
                {isSchoolAdmin && schoolAdminSection === "fee-breakdown" && (
                  <SchoolClassFeeBreakdownManager
                    schoolId={profile.school_id ?? ""}
                    classes={subjectClassGroups.map((group) => group.className)}
                  />
                )}
                {(isSuperadmin
                  ? superadminSection === "schools"
                  : isSchoolAdmin
                        ? ["teachers-staff", "classes", "subjects", "timetable", "fee-payments", "admit-cards", "dashboard", "students", "notifications", "rankers", "news"].includes(schoolAdminSection)
                    : true) && (
                  <>
                {isSchoolAdmin && schoolAdminSection === "admit-cards" && (
                  <AdmitCardManager
                    schools={[{
                      id: profile.school_id ?? "",
                      name: profile.school_id ? schoolsById.get(profile.school_id) ?? profile.school_id : "Assigned school",
                    }]}
                  />
                )}
                <div className={isSchoolAdmin && ["classes", "subjects"].includes(schoolAdminSection) ? "grid gap-6" : "grid gap-6 xl:grid-cols-2"}>
                  {adminSectionVisible("schools", "teachers-staff") && <Panel title="Teacher accounts" description="Teacher accounts are enabled when the school administrator creates them.">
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
                      <FormInput label="Email (required as phone-login fallback)" name="email" type="email" />
                      <FormInput label="Initial password" name="password" type="password" min="10" />
                      <FormInput label="Designation / subject" name="designation" />
                      <FormInput label="Monthly salary (₹)" name="salary" type="number" min="0" required={false} />
                      <button disabled={busy} className="rounded-full bg-red-600 px-4 py-3 text-sm font-bold text-white sm:col-span-2">Create teacher account</button>
                    </form>
                    <div className="mt-6 space-y-3">
                      {data.staff.filter((staff) => value(staff, "employment_type") === "teacher").map((staff) => {
                        const salary = data.compensation.find((row) => value(row, "staff_id") === value(staff, "id"));
                        return <div key={value(staff, "id")} className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-3 text-sm">
                          <div><p className="font-semibold text-ink">{value(staff, "full_name")} · {value(staff, "designation")}</p><p className="text-xs text-ink/50">{value(staff, "phone")} · {value(staff, "approval_status")} · {money(salary?.monthly_salary)}</p></div>
                          <div className="flex items-center gap-2">
                            {value(staff, "approval_status") === "pending" && <button onClick={() => void apiAction("/api/management/teachers", "PATCH", { staffId: value(staff, "id"), decision: "approved" })} className="rounded-full bg-leaf px-3 py-2 text-xs font-bold text-white">Approve</button>}
                            {value(staff, "approval_status") === "pending" && <button onClick={() => void apiAction("/api/management/teachers", "PATCH", { staffId: value(staff, "id"), decision: "declined" })} className="rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-800">Decline</button>}
                            <details className="relative">
                              <summary className="cursor-pointer list-none rounded-full border border-ink/15 px-3 py-2 text-xs font-bold">Edit teacher account</summary>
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
                              }} className="absolute right-0 top-full z-20 mt-2 grid w-[min(34rem,90vw)] gap-3 rounded-xl border border-ink/10 bg-white p-3 shadow-xl sm:grid-cols-2">
                                <FormInput label="Name" name="full_name" defaultValue={value(staff, "full_name")} />
                                <FormInput label="Phone" name="phone" type="tel" defaultValue={value(staff, "phone")} />
                                <FormInput label="Email (required as phone-login fallback)" name="email" type="email" defaultValue={value(staff, "email")} />
                                <FormInput label="Designation" name="designation" defaultValue={value(staff, "designation")} />
                                <FormInput label="Monthly salary (₹)" name="salary" type="number" min="0" defaultValue={String(salary?.monthly_salary ?? 0)} />
                                <FormInput label="Reset password (optional)" name="password" type="password" required={false} min="10" />
                                <button disabled={busy} className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white sm:col-span-2">Save teacher changes</button>
                              </form>
                            </details>
                            {value(staff, "active") === "true" && <button onClick={() => void apiAction(`/api/management/teachers?staffId=${encodeURIComponent(value(staff, "id"))}`, "DELETE")} className="rounded-full border border-ink/15 px-3 py-2 text-xs font-bold">Deactivate</button>}
                          </div>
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
                              <div className="flex items-center gap-2">
                                <details className="relative">
                                  <summary className="cursor-pointer list-none rounded-full border border-ink/15 px-3 py-2 text-xs font-bold">Edit staff</summary>
                                  <form onSubmit={(event) => {
                                    const form = new FormData(event.currentTarget);
                                    event.preventDefault();
                                    void apiAction("/api/management/teachers", "PATCH", {
                                      action: "update",
                                      staffId: value(person, "id"),
                                      fullName: form.get("full_name"),
                                      phone: form.get("phone"),
                                      email: form.get("email"),
                                      designation: form.get("designation"),
                                      salary: Number(form.get("salary")),
                                    });
                                    event.currentTarget.reset();
                                  }} className="absolute right-0 top-full z-20 mt-2 grid w-[min(34rem,90vw)] gap-3 rounded-xl border border-ink/10 bg-white p-3 shadow-xl sm:grid-cols-2">
                                    <FormInput label="Name" name="full_name" defaultValue={value(person, "full_name")} />
                                    <FormInput label="Phone" name="phone" type="tel" defaultValue={value(person, "phone")} />
                                    <FormInput label="Email" name="email" type="email" required={false} defaultValue={value(person, "email")} />
                                    <FormInput label="Designation" name="designation" defaultValue={value(person, "designation")} />
                                    <FormInput label="Monthly salary (₹)" name="salary" type="number" min="0" defaultValue={String(salary?.monthly_salary ?? 0)} />
                                    <button disabled={busy} className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white sm:col-span-2">Save staff changes</button>
                                  </form>
                                </details>
                                {value(person, "active") === "true" && <button onClick={() => void apiAction(`/api/management/teachers?staffId=${encodeURIComponent(value(person, "id"))}`, "DELETE")} className="rounded-full border border-ink/15 px-3 py-2 text-xs font-bold">Deactivate</button>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : <Empty>No staff members have been added.</Empty>}
                  </Panel>}
                  {adminSectionVisible("schools", "teachers-staff") && <div className="xl:col-span-2">
                    <Panel title="All teachers and staff" description="Complete roster for the assigned school, including inactive and pending accounts.">
                      {data.staff.filter((person) => isSuperadmin || value(person, "school_id") === profile.school_id).length ? (
                        <div className="overflow-x-auto rounded-xl border border-ink/10">
                          <table className="w-full min-w-[900px] text-left text-sm">
                            <thead className="bg-[#fff7f8] text-xs uppercase tracking-wide text-ink/55">
                              <tr>
                                <th className="px-4 py-3">Name</th>
                                <th className="px-4 py-3">Role</th>
                                <th className="px-4 py-3">Phone</th>
                                <th className="px-4 py-3">Email</th>
                                <th className="px-4 py-3">Designation</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Monthly salary</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-ink/5">
                              {data.staff
                                .filter((person) => isSuperadmin || value(person, "school_id") === profile.school_id)
                                .sort((left, right) => value(left, "full_name").localeCompare(value(right, "full_name")))
                                .map((person) => {
                                  const salary = data.compensation.find((row) => value(row, "staff_id") === value(person, "id"));
                                  const approvalStatus = value(person, "approval_status");
                                  const isActive = value(person, "active") === "true";
                                  return (
                                    <tr key={value(person, "id")}>
                                      <td className="px-4 py-3 font-semibold text-ink">{value(person, "full_name")}</td>
                                      <td className="px-4 py-3 capitalize text-ink/75">{value(person, "employment_type")}</td>
                                      <td className="px-4 py-3 text-ink/75">{value(person, "phone") || "—"}</td>
                                      <td className="px-4 py-3 text-ink/75">{value(person, "email") || "—"}</td>
                                      <td className="px-4 py-3 text-ink/75">{value(person, "designation") || "—"}</td>
                                      <td className="px-4 py-3">
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${isActive ? "bg-red-50 text-[#DC2626]" : "bg-[#f3f3f3] text-[#626262]"}`}>
                                          {isActive ? "Active" : "Inactive"}{approvalStatus && approvalStatus !== "approved" ? ` · ${approvalStatus}` : ""}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3 text-ink/75">{money(salary?.monthly_salary)}</td>
                                    </tr>
                                  );
                                })}
                            </tbody>
                          </table>
                        </div>
                      ) : <Empty>No teachers or staff accounts have been added to this school yet.</Empty>}
                    </Panel>
                  </div>}
                  {adminSectionVisible("schools", "classes") && <Panel title="Classes & sections">
                    <form onSubmit={(event) => void submitInsert(event, "class_sections", (form) => ({
                      school_id: profile.school_id ?? String(form.get("school_id") ?? ""),
                      class_name: String(form.get("class_name") ?? "").trim(),
                      section_name: String(form.get("section_name") ?? "").trim(),
                    }))} className="grid gap-3 sm:grid-cols-2">
                      {isSuperadmin && <FormSelect label="School" name="school_id" options={data.schools.map((school) => ({ value: value(school, "id"), label: value(school, "name") }))} />}
                      <FormSelect label="Class" name="class_name" options={SCHOOL_CLASS_OPTIONS.map((item) => ({ value: item, label: item }))} />
                      <FormSelect label="Section" name="section_name" options={SCHOOL_SECTION_OPTIONS.map((item) => ({ value: item, label: item }))} />
                      <button disabled={busy} className="rounded-full bg-leaf px-4 py-3 text-sm font-bold text-white hover:bg-red-700">Add section</button>
                    </form>
                    {groupedClassSections.length ? (
                      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {groupedClassSections.map((group) => (
                          <div key={`${group.schoolId}:${group.className}`} className="rounded-xl border border-ink/10 bg-[#ffffff] p-4">
                            <div className="mb-3 flex items-start justify-between gap-3">
                              <div>
                                <h3 className="font-bold text-ink">{group.className}</h3>
                                {isSuperadmin && <p className="mt-1 text-xs text-ink/55">{schoolsById.get(group.schoolId) ?? group.schoolId}</p>}
                              </div>
                              <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink/60">{group.sections.length} {group.sections.length === 1 ? "section" : "sections"}</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {group.sections
                                .slice()
                                .sort((left, right) => SCHOOL_SECTION_OPTIONS.indexOf(value(left, "section_name")) - SCHOOL_SECTION_OPTIONS.indexOf(value(right, "section_name")))
                                .map((section) => (
                                  <div key={value(section, "id")} className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white py-1 pl-3 pr-2 text-sm">
                                    <span>{value(section, "section_name")}</span>
                                    <button onClick={() => void deleteRow("class_sections", value(section, "id"))} aria-label={`Delete ${sectionName(value(section, "id"))}`} className="text-red-700"><Trash2 size={14} /></button>
                                  </div>
                                ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : <div className="mt-5"><Empty>No classes or sections have been created yet.</Empty></div>}
                  </Panel>}
                  {adminSectionVisible("schools", "subjects") && <Panel
                    title="Subjects by class"
                    description="Save each subject once for a class. It will be available in the marksheet for every active section of that class."
                  >
                    {subjectClassGroups.length ? (
                      <form onSubmit={(event) => void saveClassSubject(event)} className="grid gap-3 sm:grid-cols-2">
                        <FormSelect
                          label="Class"
                          name="class_group"
                          options={subjectClassGroups.map((group) => ({
                            value: `${group.schoolId}:${group.className}`,
                            label: `${isSuperadmin ? `${schoolsById.get(group.schoolId) ?? group.schoolId} · ` : ""}${group.className} · ${group.sections.length} section${group.sections.length === 1 ? "" : "s"}`,
                          }))}
                        />
                        <FormInput label="Subject name" name="name" placeholder="e.g. English, Science, Mathematics" />
                        <button disabled={busy} className="rounded-full bg-red-600 px-4 py-3 text-sm font-bold text-white sm:col-span-2">
                          Save subject for class
                        </button>
                      </form>
                    ) : (
                      <Empty>Create an active class section before adding subjects.</Empty>
                    )}
                    {savedSubjectGroups.length ? (
                      <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
                        {savedSubjectGroups.map((group) => (
                          <section key={`${group.schoolId}:${group.className}`} className="rounded-xl border border-ink/10 bg-[#ffffff] p-3">
                            <h3 className="mb-2 font-bold text-ink">
                              {isSuperadmin ? `${schoolsById.get(group.schoolId) ?? group.schoolId} · ` : ""}
                              {group.className}
                            </h3>
                            <div className="flex flex-wrap gap-2">
                              {group.subjects.map((subject) => (
                                <span key={subject.name.toLocaleLowerCase()} className="inline-flex items-center gap-1 rounded-full border border-ink/10 bg-white py-1 pl-3 pr-1.5 text-xs">
                                  {subject.name}
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void deleteClassSubject(subject.ids, subject.name, group.className)}
                                    aria-label={`Remove ${subject.name} from ${group.className}`}
                                    className="rounded-full p-1 text-red-700 hover:bg-red-50 disabled:opacity-50"
                                  >
                                    <Trash2 size={13} aria-hidden="true" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          </section>
                        ))}
                      </div>
                    ) : <Empty>No subjects have been saved for this school yet.</Empty>}
                  </Panel>}
                </div>
                <div className={isSchoolAdmin && schoolAdminSection === "timetable" ? "grid gap-6" : "grid gap-6 xl:grid-cols-2"}>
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
                    })} onReset={() => {
                      setTimetableEntrySectionId("");
                      setTimetableEntrySubjectId("");
                    }} className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm font-semibold text-ink">
                        Class / section
                        <select
                          required
                          name="class_section_id"
                          value={timetableEntrySectionId}
                          onChange={(event) => {
                            setTimetableEntrySectionId(event.target.value);
                            setTimetableEntrySubjectId("");
                          }}
                          className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-leaf"
                        >
                          <option value="" disabled>Select…</option>
                          {data.sections
                            .filter((section) => isSuperadmin || value(section, "school_id") === profile.school_id)
                            .map((section) => (
                              <option key={value(section, "id")} value={value(section, "id")}>
                                {sectionName(value(section, "id"))}
                              </option>
                            ))}
                        </select>
                      </label>
                      <label className="block text-sm font-semibold text-ink">
                        Subject
                        <select
                          required
                          name="subject_id"
                          value={timetableEntrySubjectId}
                          disabled={!timetableEntrySectionId}
                          onChange={(event) => setTimetableEntrySubjectId(event.target.value)}
                          className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-leaf disabled:bg-gray-50"
                        >
                          <option value="" disabled>
                            {!timetableEntrySectionId
                              ? "Select class / section first"
                              : timetableEntrySubjects.length ? "Select…" : "No subjects configured for this section"}
                          </option>
                          {timetableEntrySubjects.map((subject) => (
                            <option key={value(subject, "id")} value={value(subject, "id")}>
                              {value(subject, "name")}
                            </option>
                          ))}
                        </select>
                      </label>
                      <FormSelect label="Teacher" name="teacher_id" options={data.staff.filter((staff) => value(staff, "employment_type") === "teacher" && value(staff, "approval_status") === "approved" && value(staff, "active") === "true").map((staff) => ({ value: value(staff, "id"), label: value(staff, "full_name") }))} />
                      <FormSelect label="Weekday" name="weekday" options={["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day, index) => ({ value: String(index + 1), label: day }))} />
                      <FormInput label="Period number" name="period_number" type="number" min="1" />
                      <FormInput label="Start time" name="starts_at" type="time" />
                      <FormInput label="End time" name="ends_at" type="time" />
                      <FormInput label="Room" name="room" required={false} />
                      <button disabled={busy} className="rounded-full bg-leaf px-4 py-3 text-sm font-bold text-white hover:bg-red-700 sm:col-span-2">Add period</button>
                    </form>
                    {selectedTimetableSection && timetablePeriods.length ? (
                      <div className="mt-5 overflow-x-auto rounded-xl border border-ink/10">
                        <table className="w-full min-w-[720px] border-collapse text-left text-xs" aria-label={`${sectionName(value(selectedTimetableSection, "id"))} weekly timetable`}>
                          <thead className="bg-[#fff7f8] text-ink/60">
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
                  {!isSchoolAdmin && !isSuperadmin && adminSectionVisible("schools", "fee-payments") && <Panel title="Create student fee invoice">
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
                      <button disabled={busy} className="rounded-full bg-leaf px-4 py-3 text-sm font-bold text-white hover:bg-red-700">Create invoice</button>
                    </form>
                    <h3 className="mt-6 font-bold text-ink">Outstanding balances</h3>
                    <div className="mt-3 max-h-52 space-y-2 overflow-auto text-sm">{visibleInvoices.filter((invoice) => ["pending", "partial"].includes(value(invoice, "status"))).map((invoice) => (
                      <div key={value(invoice, "id")} className="flex justify-between gap-3 rounded-lg bg-[#ffffff] px-3 py-2">
                        <span>{value(studentById.get(value(invoice, "student_id")) ?? {}, "full_name")} · {value(invoice, "description")}</span><strong>{money(outstandingBalance(invoice))}</strong>
                      </div>
                    ))}</div>
                  </Panel>}
                </div>
                <div className={isSchoolAdmin && schoolAdminSection === "notifications" ? "grid gap-6" : "grid gap-6 xl:grid-cols-2"}>
                  {adminSectionVisible("schools", "notifications") && <Panel title="School notifications">
                    <form onSubmit={(event) => void submitInsert(event, "school_notifications", (form) => ({
                      school_id: profile.school_id ?? String(form.get("school_id") ?? ""),
                      title: String(form.get("title") ?? "").trim(),
                      body: "",
                      link_url: String(form.get("link_url") ?? "").trim(),
                      audience: String(form.get("audience") ?? "all"),
                      published: true,
                      created_by: profile.id,
                    }))} className="space-y-3">
                      {isSuperadmin && <FormSelect label="School" name="school_id" options={data.schools.map((school) => ({ value: value(school, "id"), label: value(school, "name") }))} />}
                      <FormInput label="Heading" name="title" />
                      <FormInput label="Link URL" name="link_url" type="url" placeholder="https://…" />
                      <FormSelect label="Audience" name="audience" options={["all", "students", "teachers", "parents"].map((item) => ({ value: item, label: item }))} />
                      <button disabled={busy} className="rounded-full bg-leaf px-4 py-3 text-sm font-bold text-white hover:bg-red-700">Publish notification</button>
                    </form>
                    <div className="mt-5 space-y-2">{data.notifications.map((notice) => (
                      <details key={value(notice, "id")} className="rounded-lg bg-[#ffffff] px-3 py-3 text-sm">
                        <summary className="flex cursor-pointer items-center justify-between gap-3">
                          <span><strong>{value(notice, "title")}</strong> · {value(notice, "audience")}</span>
                          <span className="text-xs font-bold text-leaf">Edit</span>
                        </summary>
                        <form onSubmit={(event) => void submitUpdate(event, "school_notifications", value(notice, "id"), (form) => ({
                          title: String(form.get("title") ?? "").trim(),
                          link_url: String(form.get("link_url") ?? "").trim(),
                          audience: String(form.get("audience") ?? "all"),
                          published: form.get("published") === "on",
                        }))} className="mt-3 space-y-2">
                          <FormInput label="Heading" name="title" defaultValue={value(notice, "title")} />
                          <FormInput label="Link URL" name="link_url" type="url" defaultValue={value(notice, "link_url")} placeholder="https://…" />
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
                  {isSchoolAdmin && schoolAdminSection === "rankers" && <Panel title="Rankers" description="Exam rankings can be shown here once results are recorded for students.">
                    <Empty>No exam results or ranking records are available for this school yet.</Empty>
                  </Panel>}
                  {!isSchoolAdmin && !isSuperadmin && adminSectionVisible("schools", "fee-payments") && <Panel title="Record an expense">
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
                      <button disabled={busy} className="rounded-full bg-leaf px-4 py-3 text-sm font-bold text-white hover:bg-red-700">Add expense</button>
                    </form>
                    <div className="mt-5 max-h-48 space-y-2 overflow-auto text-sm">{data.expenses.map((expense) => (
                      <div key={value(expense, "id")} className="flex justify-between gap-3 border-t border-ink/10 pt-2">
                        <span>{value(expense, "description")} · {textDate(value(expense, "expense_date"))}</span><strong>{money(expense.amount)}</strong>
                      </div>
                    ))}</div>
                  </Panel>}
                </div>
                {!isSchoolAdmin && !isSuperadmin && adminSectionVisible("schools", "students") && <Panel title="Upload private student documents" description="PDF files are stored in the private student-files bucket and signed for download.">
                  <form onSubmit={uploadDocument} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <FormSelect label="Student" name="student_id" options={data.students.map((student) => ({ value: value(student, "id"), label: `${value(student, "student_code")} · ${value(student, "full_name")}` }))} />
                    <FormSelect label="Document type" name="document_type" options={["admit_card", "marksheet", "other"].map((item) => ({ value: item, label: item.replace("_", " ") }))} />
                    <FormInput label="Document title" name="title" />
                    <label className="block text-sm font-semibold text-ink">PDF<input name="file" type="file" accept="application/pdf" required className="mt-2 w-full text-sm" /></label>
                    <button disabled={busy} className="rounded-full bg-leaf px-4 py-3 text-sm font-bold text-white hover:bg-red-700">Upload PDF</button>
                  </form>
                </Panel>}
                  </>
                )}
              </>
            )}

            {isSchoolManager && adminSectionVisible("students", "students") && (
              <Panel title="Withdrawal requests" description="Approving a request marks the student inactive and blocks student sign-in.">
                {data.withdrawalRequests.length ? (
                  <div className="space-y-3">
                    {[...data.withdrawalRequests]
                      .sort((left, right) => Number(value(right, "status") === "pending") - Number(value(left, "status") === "pending"))
                      .map((request) => {
                        const student = studentById.get(value(request, "student_id"));
                        const isPending = value(request, "status") === "pending";
                        return (
                          <div key={value(request, "id")} className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-[#ffffff] p-3">
                            <div>
                              <p className="font-semibold text-ink">{value(student ?? {}, "full_name") || "Student"} · {value(student ?? {}, "student_code")}</p>
                              <p className="mt-1 text-xs text-ink/55">{sectionName(value(student ?? {}, "class_section_id"))} · Requested {textDate(value(request, "created_at"))} · {value(request, "status")}</p>
                              <p className="mt-2 whitespace-pre-wrap text-sm text-ink/75">{value(request, "reason")}</p>
                            </div>
                            {isPending && (
                              <div className="flex gap-2">
                                <button type="button" onClick={() => void decideWithdrawalRequest(request, "approved")} disabled={busy} className="rounded-full bg-leaf px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Approve withdrawal</button>
                                <button type="button" onClick={() => void decideWithdrawalRequest(request, "declined")} disabled={busy} className="rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-800 disabled:opacity-50">Decline</button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                ) : <Empty>No withdrawal requests have been submitted.</Empty>}
              </Panel>
            )}

            {isSchoolAdmin && schoolAdminSection === "students" ? (
              <div className="overflow-x-auto rounded-2xl border border-[#f1dfe2] bg-white shadow-sm">
                <table className="w-full min-w-[2200px] border-collapse text-left text-xs">
                  <thead className="bg-[#fff7f8] text-[#6b7280]">
                    <tr>
                      {schoolAdminStudentColumns.map(({ id, label }) => (
                        <th key={id} className="px-3 py-3 align-top">
                          <div className="flex items-center gap-1.5 whitespace-nowrap font-bold uppercase tracking-wide">
                            <span>{label}</span>
                            <button
                              type="button"
                              aria-label={`Filter by ${label}`}
                              aria-expanded={Boolean(openStudentColumnFilters[id])}
                              onClick={() => setOpenStudentColumnFilters((filters) => ({ ...filters, [id]: !filters[id] }))}
                              className={`rounded-md p-1 transition ${openStudentColumnFilters[id] || studentColumnFilters[id] ? "bg-red-50 text-red-700" : "text-[#6b7280] hover:bg-white hover:text-[#4b5563]"}`}
                            >
                              <Filter size={14} aria-hidden="true" />
                            </button>
                          </div>
                          {openStudentColumnFilters[id] && (
                            <input
                              autoFocus={id === Object.keys(openStudentColumnFilters).find((key) => openStudentColumnFilters[key])}
                              type="search"
                              value={studentColumnFilters[id] ?? ""}
                              onChange={(event) => setStudentColumnFilters((filters) => ({ ...filters, [id]: event.target.value }))}
                              placeholder="Filter"
                              className="mt-2 w-32 rounded-md border border-ink/15 bg-white px-2 py-1.5 text-xs font-normal normal-case tracking-normal text-ink outline-none focus:border-[#DC2626]"
                            />
                          )}
                        </th>
                      ))}
                      <th className="px-3 py-3 align-top font-bold uppercase tracking-wide">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f6ecee]">
                    {filteredApprovedStudents.map((student) => {
                      const admission = studentAdmission(student);
                      return (
                        <tr key={value(student, "id")} className="align-top text-[#4b5563]">
                          {schoolAdminStudentColumns.map(({ id, getValue }) => {
                            const fieldValue = getValue(student, admission);
                            return (
                              <td key={id} className="max-w-64 px-3 py-3">
                                {id === "dob" && fieldValue ? textDate(fieldValue) : fieldValue || "—"}
                              </td>
                            );
                          })}
                          <td className="min-w-[340px] px-3 py-3">
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => downloadStudentRecord(student)}
                                aria-label={`Download ${value(student, "full_name")} student record`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#f1dfe2] px-3 py-2 text-xs font-bold text-[#4b5563]"
                              >
                                <Download size={14} aria-hidden="true" /> Download
                              </button>
                              <details>
                                <summary className="cursor-pointer list-none rounded-lg border border-[#f1dfe2] px-3 py-2 text-xs font-bold text-[#4b5563]">Edit student</summary>
                                <form onSubmit={(event) => {
                                  const form = new FormData(event.currentTarget);
                                  event.preventDefault();
                                  void apiAction("/api/management/students", "PATCH", {
                                    studentId: value(student, "id"),
                                    fullName: form.get("full_name"),
                                    phone: form.get("phone"),
                                    guardianName: form.get("guardian_name"),
                                    guardianPhone: form.get("guardian_phone"),
                                    dateOfBirth: form.get("date_of_birth"),
                                    classSectionId: form.get("class_section_id"),
                                    rollNumber: form.get("roll_number"),
                                    fatherName: form.get("father_name"),
                                    motherName: form.get("mother_name"),
                                    gender: form.get("gender"),
                                    casteCategory: form.get("caste_category"),
                                    email: form.get("email"),
                                    address: form.get("address"),
                                    pinCode: form.get("pin_code"),
                                    transportRequired: form.get("transport_required") === "true",
                                    hostelRequired: form.get("hostel_required") === "true",
                                  });
                                }} className="mt-3 grid min-w-[min(42rem,80vw)] gap-3 rounded-xl border border-ink/10 bg-white p-3 shadow-card sm:grid-cols-2">
                                  <FormInput label="Student name" name="full_name" defaultValue={value(student, "full_name")} />
                                  <FormInput label="Phone number" name="phone" type="tel" defaultValue={value(student, "phone")} />
                                  <FormInput label="Father name" name="father_name" required={false} defaultValue={value(admission, "father_name")} />
                                  <FormInput label="Guardian name" name="guardian_name" defaultValue={value(student, "guardian_name")} />
                                  <FormInput label="Guardian phone" name="guardian_phone" type="tel" defaultValue={value(student, "guardian_phone")} />
                                  <FormInput label="Date of birth" name="date_of_birth" type="date" defaultValue={value(student, "date_of_birth") || value(admission, "date_of_birth")} />
                                  <FormInput label="Mother name" name="mother_name" required={false} defaultValue={value(admission, "mother_name")} />
                                  <FormInput label="Gender" name="gender" required={false} defaultValue={value(admission, "gender")} />
                                  <FormInput label="Caste category" name="caste_category" required={false} defaultValue={value(admission, "caste_category")} />
                                  <FormInput label="Email" name="email" type="email" required={false} defaultValue={value(admission, "email")} />
                                  <FormInput label="PIN code" name="pin_code" required={false} defaultValue={value(admission, "pin_code")} />
                                  <FormSelect
                                    label="Class / section"
                                    name="class_section_id"
                                    defaultValue={value(student, "class_section_id")}
                                    options={data.sections
                                      .filter((section) => value(section, "school_id") === value(student, "school_id"))
                                      .map((section) => ({ value: value(section, "id"), label: sectionName(value(section, "id")) }))}
                                  />
                                  <FormInput label="Roll number" name="roll_number" defaultValue={value(student, "roll_number")} />
                                  <FormInput label="Address" name="address" required={false} defaultValue={value(admission, "address")} />
                                  <FormSelect
                                    label="Transport required"
                                    name="transport_required"
                                    defaultValue={value(admission, "transport_required") || "false"}
                                    options={[{ value: "true", label: "Yes" }, { value: "false", label: "No" }]}
                                  />
                                  <FormSelect
                                    label="Hostel required"
                                    name="hostel_required"
                                    defaultValue={value(admission, "hostel_required") || "false"}
                                    options={[{ value: "true", label: "Yes" }, { value: "false", label: "No" }]}
                                  />
                                  <button disabled={busy} className="rounded-full bg-leaf px-4 py-2.5 text-sm font-bold text-white sm:col-span-2">Save student changes</button>
                                </form>
                              </details>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {!filteredApprovedStudents.length && (
                      <tr>
                        <td colSpan={schoolAdminStudentColumns.length + 1} className="px-4 py-10 text-center text-sm text-[#6b7280]">
                          {approvedStudents.length ? "No students match these filters." : "No approved students found for this school."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                <p className="border-t border-[#f6ecee] px-4 py-3 text-xs text-[#6b7280]">
                  Showing {filteredApprovedStudents.length} active student{filteredApprovedStudents.length === 1 ? "" : "s"}. Aadhaar is masked; only its last four digits are displayed.
                </p>
              </div>
            ) : isSuperadmin && superadminSection === "students" && (
              <div className="overflow-x-auto rounded-2xl border border-ink/10 bg-white shadow-sm">
                <table className="w-full min-w-[2400px] text-left text-sm">
                  <thead className="bg-[#fff7f8] text-xs uppercase tracking-wide text-ink/55">
                    <tr>
                      {superadminStudentColumns.map(({ id, label }) => (
                        <th key={id} className="px-3 py-3 align-top">
                          <div className="flex items-center gap-1.5 whitespace-nowrap">
                            <span>{label}</span>
                            <button
                              type="button"
                              aria-label={`Filter by ${label}`}
                              aria-expanded={Boolean(openStudentColumnFilters[id])}
                              onClick={() => setOpenStudentColumnFilters((filters) => ({ ...filters, [id]: !filters[id] }))}
                              className={`rounded-md p-1 transition ${openStudentColumnFilters[id] || studentColumnFilters[id] ? "bg-red-50 text-[#DC2626]" : "text-[#6b7280] hover:bg-white hover:text-[#4b5563]"}`}
                            >
                              <Filter size={14} aria-hidden="true" />
                            </button>
                          </div>
                          {openStudentColumnFilters[id] && (
                            <input
                              autoFocus={id === Object.keys(openStudentColumnFilters).find((key) => openStudentColumnFilters[key])}
                              type="search"
                              value={studentColumnFilters[id] ?? ""}
                              onChange={(event) => setStudentColumnFilters((filters) => ({ ...filters, [id]: event.target.value }))}
                              placeholder="Filter"
                              className="mt-2 w-32 rounded-md border border-ink/15 bg-white px-2 py-1.5 text-xs font-normal normal-case tracking-normal text-ink outline-none focus:border-[#DC2626]"
                            />
                          )}
                        </th>
                      ))}
                      <th className="px-3 py-3">Download</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink/5">
                    {filteredSuperadminStudents.map((student) => {
                      const admission = studentAdmission(student);
                      return (
                        <tr key={value(student, "id")} className="align-top bg-white text-ink/75">
                          {superadminStudentColumns.map(({ id, getValue }) => {
                            const fieldValue = getValue(student, admission);
                            return <td key={id} className="max-w-64 px-3 py-3">{id === "dob" && fieldValue ? textDate(fieldValue) : fieldValue || "—"}</td>;
                          })}
                          <td className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => downloadStudentRecord(student)}
                              aria-label={`Download ${value(student, "full_name")} student record`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-ink/15 px-3 py-2 text-xs font-bold text-ink hover:bg-[#fff7f8]"
                            >
                              <Download size={14} aria-hidden="true" /> Download
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {!filteredSuperadminStudents.length && (
                      <tr><td colSpan={superadminStudentColumns.length + 1} className="px-4 py-10 text-center text-sm text-ink/60">{allData.students.length ? "No students match these filters." : "No students are recorded yet."}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {isSuperadmin && ["admins", "fee-setup"].includes(superadminSection) && (
              <>
                <div className="grid gap-6">
                  {superadminSection === "admins" && <Panel title="Administrator accounts">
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
                      <button disabled={busy} className="rounded-full bg-leaf px-4 py-3 text-sm font-bold text-white hover:bg-red-700 sm:col-span-2">Create administrator</button>
                    </form>
                    <div className="mt-5 space-y-2">                    {admins.map((admin) => (
                      <div key={value(admin, "id")} className="rounded-lg bg-[#ffffff] px-3 py-3 text-sm">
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
                  </Panel>}
                  {superadminSection === "fee-setup" && <Panel title="Fee setup" description="Choose a school or program wing. This filter only affects fee setup.">
                    <label className="mb-5 block max-w-md text-sm font-semibold text-ink">
                      School or wing
                      <select
                        value={feeSetupTarget}
                        onChange={(event) => setFeeSetupTarget(event.target.value)}
                        className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-leaf"
                      >
                        <option value="all-schools">All Schools</option>
                        <optgroup label="Schools">
                          {allData.schools.map((school) => (
                            <option key={value(school, "id")} value={`school:${value(school, "id")}`}>{value(school, "name")}</option>
                          ))}
                        </optgroup>
                        <optgroup label="Wings">
                          {programWings.map((wing) => (
                            <option key={value(wing, "id")} value={`wing:${value(wing, "id")}`}>{value(wing, "name")}</option>
                          ))}
                        </optgroup>
                      </select>
                    </label>
                    {feeSetupTarget === "all-schools" || feeSetupTarget.startsWith("school:") ? (
                      <>
                    <p className="mb-4 text-sm text-ink/60">
                      {feeSetupTarget === "all-schools"
                        ? "Entered amounts are applied to all active schools. Leave a box blank to keep that fee unchanged."
                        : `Set fees for ${value(allData.schools.find((school) => `school:${value(school, "id")}` === feeSetupTarget) ?? {}, "name")}. Leave a box blank to keep that fee unchanged.`}
                      {" "}For Classes XI and XII, enter an admission fee, a separate yearly fee, and all three installments for each stream.
                    </p>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[760px] text-left text-sm">
                        <thead>
                          <tr className="border-b border-ink/10 text-xs uppercase text-ink/55">
                            <th className="px-3 py-3">Class</th>
                            {SCHOOL_FEE_COLUMNS.map((column) => <th key={column.value} className="px-3 py-3">{column.label}</th>)}
                          </tr>
                        </thead>
                        <tbody>
                          {SCHOOL_FEE_CLASS_OPTIONS.map((className) => (
                            <tr key={className} className="border-b border-ink/5">
                              <th scope="row" className="px-3 py-3 font-semibold">{className}</th>
                              {SCHOOL_FEE_COLUMNS.map((column) => (
                                <td key={column.value} className="px-3 py-2">
                                  <input
                                    aria-label={`${className} ${column.label}`}
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={sharedSchoolFees[className]?.[column.value] ?? ""}
                                    onChange={(event) => setSharedSchoolFees((current) => ({
                                      ...current,
                                      [className]: {
                                        ...current[className],
                                        [column.value]: event.target.value,
                                      },
                                    }))}
                                    className="w-32 rounded-xl border border-ink/15 px-3 py-2 text-sm outline-none focus:border-leaf"
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <h3 className="mt-8 font-bold text-ink">Classes XI and XII</h3>
                    <p className="mb-3 mt-1 text-sm text-ink/60">Enter the yearly fee separately from all three installments. Leave all four blank to keep that class fee unchanged.</p>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[920px] text-left text-sm">
                        <thead>
                          <tr className="border-b border-ink/10 text-xs uppercase text-ink/55">
                            <th className="px-3 py-3">Class / stream</th>
                            <th className="px-3 py-3">Admission fee</th>
                            <th className="px-3 py-3">Yearly fee (separate)</th>
                            {SENIOR_INSTALLMENT_COLUMNS.map((column) => <th key={column.value} className="px-3 py-3">{column.label}</th>)}
                          </tr>
                        </thead>
                        <tbody>
                          {SENIOR_SCHOOL_FEE_CLASS_OPTIONS.map((className) => (
                            <tr key={className} className="border-b border-ink/5">
                              <th scope="row" className="px-3 py-3 font-semibold">{schoolFeeClassLabel(className)}</th>
                              <td className="px-3 py-2">
                                <input
                                  aria-label={`${schoolFeeClassLabel(className)} admission fee`}
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={sharedSeniorSchoolFees[className]?.admission ?? ""}
                                  onChange={(event) => setSharedSeniorSchoolFees((current) => ({
                                    ...current,
                                    [className]: { ...current[className], admission: event.target.value },
                                  }))}
                                  className="w-32 rounded-xl border border-ink/15 px-3 py-2 text-sm outline-none focus:border-leaf"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  aria-label={`${schoolFeeClassLabel(className)} separate yearly fee`}
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={sharedSeniorSchoolFees[className]?.yearly ?? ""}
                                  onChange={(event) => setSharedSeniorSchoolFees((current) => ({
                                    ...current,
                                    [className]: { ...current[className], yearly: event.target.value },
                                  }))}
                                  className="w-32 rounded-xl border border-ink/15 px-3 py-2 text-sm outline-none focus:border-leaf"
                                />
                              </td>
                              {SENIOR_INSTALLMENT_COLUMNS.map((column) => (
                                <td key={column.value} className="px-3 py-2">
                                  <input
                                    aria-label={`${schoolFeeClassLabel(className)} ${column.label}`}
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={sharedSeniorSchoolFees[className]?.[column.value] ?? ""}
                                    onChange={(event) => setSharedSeniorSchoolFees((current) => ({
                                      ...current,
                                      [className]: {
                                        ...current[className],
                                        [column.value]: event.target.value,
                                      },
                                    }))}
                                    className="w-32 rounded-xl border border-ink/15 px-3 py-2 text-sm outline-none focus:border-leaf"
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void saveSharedSchoolFees()}
                      className="mt-5 rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      {feeSetupTarget === "all-schools" ? "Save fees for all schools" : "Save fees for this school"}
                    </button>
                      </>
                    ) : feeSetupTarget === "wing:sangeet-kala-academy" ? (
                      <>
                        <p className="mb-4 text-sm text-ink/60">Leave a box blank to keep that instrument fee unchanged.</p>
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[760px] text-left text-sm">
                            <thead>
                              <tr className="border-b border-ink/10 text-xs uppercase text-ink/55">
                                <th className="px-3 py-3">Class</th>
                                <th className="px-3 py-3">Instrument</th>
                                {SANGEET_FEE_COLUMNS.map((column) => <th key={column.value} className="px-3 py-3">{column.label} (₹)</th>)}
                              </tr>
                            </thead>
                            <tbody>
                              {SANGEET_CLASS_OPTIONS.flatMap((className) =>
                                SANGEET_INSTRUMENT_OPTIONS.map((instrument) => (
                                  <tr key={`${className}-${instrument}`} className="border-b border-ink/5">
                                    <th scope="row" className="px-3 py-3 font-semibold">{className}</th>
                                    <td className="px-3 py-3">{instrument}</td>
                                    {SANGEET_FEE_COLUMNS.map((column) => {
                                      const key = sangeetFeeKey(className, instrument, column.value);
                                      return (
                                        <td key={column.value} className="px-3 py-2">
                                          <input
                                            aria-label={`${className} ${instrument} ${column.label}`}
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={sangeetFees[key] ?? ""}
                                            onChange={(event) => setSangeetFees((current) => ({
                                              ...current,
                                              [key]: event.target.value,
                                            }))}
                                            className="w-32 rounded-xl border border-ink/15 px-3 py-2 text-sm outline-none focus:border-leaf"
                                          />
                                        </td>
                                      );
                                    })}
                                  </tr>
                                )),
                              )}
                            </tbody>
                          </table>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void saveSangeetFees()}
                          className="mt-5 rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          Save Sangeet Kala Academy fees
                        </button>
                      </>
                    ) : feeSetupTarget === "wing:computer-education-center" ? (
                      <>
                        <p className="mb-4 text-sm text-ink/60">Enter admission and monthly fees for each course. Leave a box blank to keep that fee unchanged.</p>
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[760px] text-left text-sm">
                            <thead>
                              <tr className="border-b border-ink/10 text-xs uppercase text-ink/55">
                                <th className="px-3 py-3">Course</th>
                                {SANGEET_FEE_COLUMNS.map((column) => <th key={column.value} className="px-3 py-3">{column.label} (₹)</th>)}
                              </tr>
                            </thead>
                            <tbody>
                              {COMPUTER_EDUCATION_COURSE_OPTIONS.map((courseName) => (
                                <tr key={courseName} className="border-b border-ink/5">
                                  <th scope="row" className="px-3 py-3 font-semibold">{courseName}</th>
                                  {SANGEET_FEE_COLUMNS.map((column) => (
                                    <td key={column.value} className="px-3 py-2">
                                      <input
                                        aria-label={`${courseName} ${column.label}`}
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={computerEducationFees[courseName]?.[column.value] ?? ""}
                                        onChange={(event) => setComputerEducationFees((current) => ({
                                          ...current,
                                          [courseName]: {
                                            ...current[courseName],
                                            [column.value]: event.target.value,
                                          },
                                        }))}
                                        className="w-32 rounded-xl border border-ink/15 px-3 py-2 text-sm outline-none focus:border-leaf"
                                      />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void saveComputerEducationFees()}
                          className="mt-5 rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          Save Computer Education Center fees
                        </button>
                      </>
                    ) : feeSetupTarget === "wing:bokakhat-chitrakala-bidyalay" ? (
                      <>
                        <p className="mb-4 text-sm text-ink/60">Enter admission and monthly fees for each class. Leave a box blank to keep that fee unchanged.</p>
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[760px] text-left text-sm">
                            <thead>
                              <tr className="border-b border-ink/10 text-xs uppercase text-ink/55">
                                <th className="px-3 py-3">Class</th>
                                {SANGEET_FEE_COLUMNS.map((column) => <th key={column.value} className="px-3 py-3">{column.label} (₹)</th>)}
                              </tr>
                            </thead>
                            <tbody>
                              {CHITRAKALA_CLASS_OPTIONS.map((className) => (
                                <tr key={className} className="border-b border-ink/5">
                                  <th scope="row" className="px-3 py-3 font-semibold">{className}</th>
                                  {SANGEET_FEE_COLUMNS.map((column) => (
                                    <td key={column.value} className="px-3 py-2">
                                      <input
                                        aria-label={`${className} ${column.label}`}
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={chitrakalaFees[className]?.[column.value] ?? ""}
                                        onChange={(event) => setChitrakalaFees((current) => ({
                                          ...current,
                                          [className]: {
                                            ...current[className],
                                            [column.value]: event.target.value,
                                          },
                                        }))}
                                        className="w-32 rounded-xl border border-ink/15 px-3 py-2 text-sm outline-none focus:border-leaf"
                                      />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void saveChitrakalaFees()}
                          className="mt-5 rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          Save Bokakhat Chitrakala Bidyalay fees
                        </button>
                      </>
                    ) : feeSetupTarget === "wing:prayas-kabya-kanon" ? (
                      <>
                        <p className="mb-4 text-sm text-ink/60">Enter monthly fees for the listed classes. Leave a box blank to keep that class fee unchanged.</p>
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[560px] text-left text-sm">
                            <thead>
                              <tr className="border-b border-ink/10 text-xs uppercase text-ink/55">
                                <th className="px-3 py-3">Class</th>
                                <th className="px-3 py-3">Monthly Fee (₹)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {KABYA_KANON_CLASS_OPTIONS.map((className) => (
                                <tr key={className} className="border-b border-ink/5">
                                  <th scope="row" className="px-3 py-3 font-semibold">{className}</th>
                                  <td className="px-3 py-2">
                                    <input
                                      aria-label={`${className} monthly fee`}
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={kabyaKanonFees[className] ?? ""}
                                      onChange={(event) => setKabyaKanonFees((current) => ({
                                        ...current,
                                        [className]: event.target.value,
                                      }))}
                                      className="w-36 rounded-xl border border-ink/15 px-3 py-2 text-sm outline-none focus:border-leaf"
                                    />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void saveKabyaKanonFees()}
                          className="mt-5 rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          Save Prayas Kabya Kanon fees
                        </button>
                      </>
                    ) : (
                      <p className="rounded-xl bg-[#ffffff] p-4 text-sm text-ink/70">
                        The fee structure for {value(programWings.find((wing) => `wing:${value(wing, "id")}` === feeSetupTarget) ?? {}, "name")} will be added after its classes, categories, and fee columns are provided.
                      </p>
                    )}
                  </Panel>}
                </div>
                {superadminSection === "admins" && <Panel title="Staff, schools, and salary overview">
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
                </Panel>}
              </>
            )}

            {(["wing_admin", "commerce_admin"].includes(profile.role)
              || (isSuperadmin && superadminSection === "e-commerce")) && (
              <div className={isSuperadmin ? "grid gap-6" : "grid gap-6 xl:grid-cols-2"}>
                {isSuperadmin && superadminSection === "e-commerce" && (
                  <Panel title="E-commerce portals analytics" description="All-time sales include paid orders only; net profit subtracts recorded expenses.">
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      <Stat label="Total orders" value={totalCommerceOrders === null ? "—" : String(totalCommerceOrders)} icon={ClipboardList} />
                      <Stat label="Total sale value" value={totalCommerceSales === null ? "—" : money(totalCommerceSales)} icon={Banknote} />
                      <Stat label="Total expenses" value={totalCommerceExpenses === null ? "—" : money(totalCommerceExpenses)} icon={CircleDollarSign} />
                      <Stat label="Net profit" value={totalCommerceNetProfit === null ? "—" : money(totalCommerceNetProfit)} icon={WalletCards} />
                    </div>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {commerceAnalytics.map((portal) => (
                        <article key={portal.id} className="rounded-2xl border border-ink/10 bg-[#ffffff] p-4">
                          <h3 className="font-bold text-ink">{portal.name}</h3>
                          <dl className="mt-4 grid grid-cols-2 gap-3">
                            <div>
                              <dt className="text-xs text-ink/55">Total orders</dt>
                              <dd className="mt-1 text-lg font-bold text-ink">{portal.orders === null ? "—" : portal.orders}</dd>
                            </div>
                            <div>
                              <dt className="text-xs text-ink/55">Total sale value</dt>
                              <dd className="mt-1 text-lg font-bold text-ink">{portal.sales === null ? "—" : money(portal.sales)}</dd>
                            </div>
                            <div>
                              <dt className="text-xs text-ink/55">Total expenses</dt>
                              <dd className="mt-1 text-lg font-bold text-ink">{portal.expenses === null ? "—" : money(portal.expenses)}</dd>
                            </div>
                            <div>
                              <dt className="text-xs text-ink/55">Net profit</dt>
                              <dd className="mt-1 text-lg font-bold text-ink">{portal.netProfit === null ? "—" : money(portal.netProfit)}</dd>
                            </div>
                          </dl>
                        </article>
                      ))}
                      {!commerceAnalytics.length && <Empty>No active e-commerce portals are configured.</Empty>}
                    </div>
                  </Panel>
                )}
                <Panel title={isSuperadmin ? "Recent e-commerce orders" : "Wing programs and commerce overview"}>
                  {!isSuperadmin && (
                    <div className="grid grid-cols-2 gap-3">
                      <Stat label="Orders" value={String(data.orders.length)} icon={CircleDollarSign} />
                      <Stat label="Wing enrollments" value={String(data.wingEnrollments.length)} icon={Users} />
                    </div>
                  )}
                  {(!isSuperadmin || superadminSection === "e-commerce") && (data.orders.length ? <div className="mt-5 space-y-2 text-sm">{data.orders.map((order) => (
                    <div key={value(order, "id")} className="flex justify-between gap-3 border-t border-ink/10 pt-2">
                      <span>{value(order, "order_number")} · {value(order, "order_status")} · {value(order, "payment_status")}</span>
                      <strong>{money(order.total_amount)}</strong>
                    </div>
                  ))}</div> : <Empty>No e-commerce orders have been recorded.</Empty>)}
                  {profile.role === "wing_admin" && (
                    <div className="mt-6 border-t border-ink/10 pt-5">
                      <h3 className="font-bold text-ink">Program student enrollment</h3>
                      <p className="mt-2 text-sm text-ink/60">
                        {value(data.wings.find((wing) => value(wing, "id") === selectedWing) ?? {}, "name")}
                      </p>
                      <form onSubmit={(event) => void submitInsert(event, "wing_enrollments", (form) => ({
                        wing_id: profile.wing_id ?? String(form.get("wing_id") ?? ""),
                        student_id: String(form.get("student_id") ?? ""),
                        status: "active",
                      }))} className="mt-4 grid gap-3 sm:grid-cols-2">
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
                                className="flex items-center justify-between gap-3 rounded-lg bg-[#ffffff] px-3 py-2"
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
                {!isSuperadmin && <Panel title="Recent school attendance">
                  {data.attendance.length ? <div className="max-h-72 space-y-2 overflow-auto text-sm">{data.attendance.map((item) => (
                    <div key={value(item, "id")} className="flex justify-between gap-3 border-t border-ink/10 pt-2">
                      <span>{value(studentById.get(value(item, "student_id")) ?? {}, "full_name")} · {sectionName(value(studentById.get(value(item, "student_id")) ?? {}, "class_section_id"))}</span>
                      <span>{textDate(value(item, "attendance_date"))} · {value(item, "status")}</span>
                    </div>
                  ))}</div> : <Empty>No attendance entries yet.</Empty>}
                </Panel>}
              </div>
            )}

            {profile.role === "customer" && (
              <Panel title="My orders" description="Orders linked to your customer account.">
                {data.orders.length ? <div className="space-y-3">{data.orders.map((order) => (
                  <div key={value(order, "id")} className="flex items-center justify-between gap-3 rounded-xl bg-[#ffffff] p-4 text-sm">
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

            {isSuperadminWingsView && (
              <div className="space-y-6">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <Stat label="Program wings" value={String(programWings.length)} icon={Network} />
                  <Stat label="Active enrollments" value={String(activeProgramEnrollments.length)} icon={Users} />
                  <Stat label="Unique participants" value={String(activeProgramStudents.size)} icon={GraduationCap} />
                  <Stat label="Active fee entries" value={String(activeProgramFeeEntries.length)} icon={WalletCards} />
                </div>
                <Panel title="Wings analytics" description="Enrollment, fee setup, paid-order collections, and recorded expenses by program wing.">
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {wingAnalytics.map((wing) => (
                      <article key={wing.id} className="rounded-2xl border border-ink/10 bg-[#ffffff] p-4">
                        <h3 className="font-bold text-ink">{wing.name}</h3>
                        <dl className="mt-4 grid grid-cols-2 gap-3">
                          <div>
                            <dt className="text-xs text-ink/55">Active enrollments</dt>
                            <dd className="mt-1 text-xl font-bold text-ink">{wing.activeEnrollmentCount}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-ink/55">Total enrollments</dt>
                            <dd className="mt-1 text-xl font-bold text-ink">{wing.enrollmentCount}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-ink/55">Participants</dt>
                            <dd className="mt-1 text-xl font-bold text-ink">{wing.activeStudentCount}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-ink/55">Fee classes / courses</dt>
                            <dd className="mt-1 text-xl font-bold text-ink">{wing.classCount}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-ink/55">Total collection</dt>
                            <dd className="mt-1 text-lg font-bold text-ink">{wing.totalCollection}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-ink/55">Total expense</dt>
                            <dd className="mt-1 text-lg font-bold text-ink">{wing.totalExpense}</dd>
                          </div>
                        </dl>
                        <p className="mt-3 border-t border-ink/10 pt-3 text-xs text-ink/55">
                          {wing.feeEntryCount} active fee entries
                        </p>
                      </article>
                    ))}
                  </div>
                </Panel>
              </div>
            )}

            {(isSchoolAdmin && schoolAdminSection === "news" || isSuperadmin && superadminSection === "news") && <NewsAdministration embedded />}

            {!isSuperadminWingsView && <ActionMessage error={messageIsError}>{message}</ActionMessage>}
            {!(isSchoolAdmin && ["applications", "fee-payments", "news"].includes(schoolAdminSection))
              && !(isSuperadmin && ["students", "schools", "wings", "news"].includes(superadminSection)) && <div className="border-t border-ink/10 pt-4 text-xs text-ink/45">
              <span className="inline-flex items-center gap-2"><ClipboardCheck size={14} /> Private records are filtered by your PACB role and school scope.</span>
            </div>}
          </div>
        )}
          </section>
        </div>
      </div>
    </main>
  );
}
