import { NextRequest, NextResponse } from "next/server";
import {
  academicStartYearForDate,
  marchAnnualFeeDueDate,
  monthlyFeeDueDate,
  monthlyLateFine,
  schoolMonthlyFeeWindowStartYear,
  schoolCalendarDate,
} from "@/lib/fees";
import { SCHOOL_FEE_CLASS_OPTIONS, schoolFeeClassForAcademicOffset } from "@/lib/school-fees";
import { getRequestActor } from "@/lib/auth/request-actor";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EXAM_OPTIONS = [
  "1st Unit Test",
  "Half-Yearly Examination",
  "2nd Unit Test",
  "Annual Examination",
];
const validDate = (value: unknown) => typeof value === "string"
  && /^\d{4}-\d{2}-\d{2}$/.test(value);

function missingScheduleTableError(code?: string): string | null {
  if (code === "PGRST205" || code === "42P01") {
    return "Exam schedule storage is not set up. Run supabase/school_admit_cards_migration.sql in Supabase SQL Editor.";
  }
  return null;
}

function monthEnd(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
}

type ServiceClient = NonNullable<ReturnType<typeof createSupabaseServiceClient>>;

type StudentEligibilityRecord = {
  id: string;
  admission_id: string | null;
  student_code: string;
  full_name: string;
  phone: string;
  date_of_birth: string;
  guardian_name: string;
  guardian_phone: string;
  class_name: string;
  section_name: string;
  roll_number: string;
  eligible: boolean;
  outstanding_amount: number;
};

type StudentRecord = Omit<StudentEligibilityRecord, "class_name" | "section_name" | "eligible" | "outstanding_amount"> & {
  class_section_id: string;
  created_at: string;
};
type SectionRecord = { id: string; class_name: string; section_name: string };
type InvoiceRecord = {
  id: string;
  student_id: string;
  amount_due: number;
  late_fee_amount: number;
  due_date: string;
  fee_type: string;
  description: string;
  status: string;
};
type PaymentRecord = {
  student_id: string;
  invoice_id: string | null;
  amount: number;
  reference_number: string | null;
};
type FeeStructureRecord = {
  id: string;
  class_name: string | null;
  fee_name: string;
  fee_type: string;
  amount: number;
  annual_fee_amount: number | null;
  academic_year: string;
  active: boolean;
};
type FeeBreakdownRecord = {
  fee_structure_id: string;
  label: string;
  amount: number;
  due_month: number | null;
  due_day: number | null;
};

const QUERY_PAGE_SIZE = 1000;
const QUERY_CHUNK_SIZE = 200;

function chunks<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

async function loadStudentsWithEligibility(
  service: ServiceClient,
  schoolId: string,
  feeCutoffMonth: string,
  selectedStudentIds?: string[],
): Promise<{ students: StudentEligibilityRecord[] } | { error: string }> {
  const studentRecords: StudentRecord[] = [];
  for (let offset = 0; ; offset += QUERY_PAGE_SIZE) {
    let query = service.from("students")
      .select("id, admission_id, student_code, full_name, phone, date_of_birth, guardian_name, guardian_phone, class_section_id, roll_number, created_at")
      .eq("school_id", schoolId)
      .eq("status", "active")
      .order("full_name", { ascending: true })
      .order("id", { ascending: true });
    if (selectedStudentIds) query = query.in("id", selectedStudentIds);
    const { data, error } = await query.range(offset, offset + QUERY_PAGE_SIZE - 1);
    if (error) {
      console.error("Unable to load students for admit-card eligibility:", error.code);
      return { error: "Eligible students could not be loaded." };
    }
    const page = (data ?? []) as StudentRecord[];
    studentRecords.push(...page);
    if (page.length < QUERY_PAGE_SIZE) break;
  }

  if (!studentRecords.length) return { students: [] };

  const sectionRecords: SectionRecord[] = [];
  const sectionIds = [...new Set(studentRecords.map((student) => student.class_section_id))];
  for (const sectionIdChunk of chunks(sectionIds, QUERY_CHUNK_SIZE)) {
    const { data, error } = await service.from("class_sections")
      .select("id, class_name, section_name")
      .eq("school_id", schoolId)
      .in("id", sectionIdChunk);
    if (error) {
      console.error("Unable to load class sections for admit cards:", error.code);
      return { error: "Student class details could not be loaded." };
    }
    sectionRecords.push(...((data ?? []) as SectionRecord[]));
  }
  const sectionsById = new Map(sectionRecords.map((section) => [section.id, section]));

  const feeCutoffEnd = monthEnd(feeCutoffMonth.slice(0, 7));
  const invoiceRecords: InvoiceRecord[] = [];
  for (const studentIdChunk of chunks(studentRecords.map((student) => student.id), QUERY_CHUNK_SIZE)) {
    for (let offset = 0; ; offset += QUERY_PAGE_SIZE) {
      const { data, error } = await service.from("student_invoices")
        .select("id, student_id, amount_due, late_fee_amount, due_date, fee_type, description, status")
        .in("student_id", studentIdChunk)
        .lte("due_date", feeCutoffEnd)
        .order("id", { ascending: true })
        .range(offset, offset + QUERY_PAGE_SIZE - 1);
      if (error) {
        console.error("Unable to verify student fees for admit cards:", error.code);
        return { error: "Student fee eligibility could not be verified." };
      }
      const page = (data ?? []) as InvoiceRecord[];
      invoiceRecords.push(...page);
      if (page.length < QUERY_PAGE_SIZE) break;
    }
  }

  const feeStructures: FeeStructureRecord[] = [];
  for (let offset = 0; ; offset += QUERY_PAGE_SIZE) {
    const { data, error } = await service.from("fee_structures")
      .select("id, class_name, fee_name, fee_type, amount, annual_fee_amount, academic_year, active")
      .eq("school_id", schoolId)
      .eq("active", true)
      .order("academic_year", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + QUERY_PAGE_SIZE - 1);
    if (error) {
      console.error("Unable to load fee schedules for admit-card eligibility:", error.code);
      return { error: "Student fee schedules could not be loaded." };
    }
    const page = (data ?? []) as FeeStructureRecord[];
    feeStructures.push(...page);
    if (page.length < QUERY_PAGE_SIZE) break;
  }

  const feeBreakdowns: FeeBreakdownRecord[] = [];
  const yearlyStructureIds = feeStructures
    .filter((structure) => structure.fee_type === "yearly")
    .map((structure) => structure.id);
  for (const structureIdChunk of chunks(yearlyStructureIds, QUERY_CHUNK_SIZE)) {
    for (let offset = 0; ; offset += QUERY_PAGE_SIZE) {
      const { data, error } = await service.from("fee_breakdowns")
        .select("fee_structure_id, label, amount, due_month, due_day")
        .in("fee_structure_id", structureIdChunk)
        .order("due_month")
        .order("id", { ascending: true })
        .range(offset, offset + QUERY_PAGE_SIZE - 1);
      if (error) {
        console.error("Unable to load fee installments for admit-card eligibility:", error.code);
        return { error: "Student fee installments could not be loaded." };
      }
      const page = (data ?? []) as FeeBreakdownRecord[];
      feeBreakdowns.push(...page);
      if (page.length < QUERY_PAGE_SIZE) break;
    }
  }

  const approvedByInvoice = new Map<string, number>();
  const approvedSchedulePayments = new Map<string, number>();
  for (const studentIdChunk of chunks(studentRecords.map((student) => student.id), QUERY_CHUNK_SIZE)) {
    for (let offset = 0; ; offset += QUERY_PAGE_SIZE) {
      const { data, error } = await service.from("payments")
        .select("student_id, invoice_id, amount, reference_number")
        .eq("status", "approved")
        .in("student_id", studentIdChunk)
        .order("id", { ascending: true })
        .range(offset, offset + QUERY_PAGE_SIZE - 1);
      if (error) {
        console.error("Unable to verify approved payments for admit cards:", error.code);
        return { error: "Student fee payments could not be verified." };
      }
      const page = (data ?? []) as PaymentRecord[];
      for (const payment of page) {
        if (payment.invoice_id) {
          approvedByInvoice.set(
            payment.invoice_id,
            (approvedByInvoice.get(payment.invoice_id) ?? 0) + Number(payment.amount),
          );
        }
        const [prefix, scheduleKey] = (payment.reference_number ?? "").split("|");
        if (prefix === "fee-schedule" && scheduleKey) {
          const key = `${payment.student_id}|${scheduleKey}`;
          approvedSchedulePayments.set(key, (approvedSchedulePayments.get(key) ?? 0) + Number(payment.amount));
        }
      }
      if (page.length < QUERY_PAGE_SIZE) break;
    }
  }

  const studentsById = new Map(studentRecords.map((student) => [student.id, student]));
  const schoolToday = schoolCalendarDate(new Date());
  const currentDate = schoolToday.date;
  const currentAcademicStartYear = schoolToday.month >= 4 ? schoolToday.year : schoolToday.year - 1;
  const outstandingByStudent = new Map<string, number>();
  for (const invoice of invoiceRecords) {
    if (invoice.status === "waived" || invoice.due_date > feeCutoffEnd) continue;
    const student = studentsById.get(invoice.student_id);
    const enrollmentDate = student?.created_at
      ? schoolCalendarDate(new Date(student.created_at)).date
      : undefined;
    const currentLateFee = invoice.fee_type === "monthly"
      ? monthlyLateFine(invoice.due_date, currentDate, enrollmentDate).amount
      : 0;
    const outstanding = Math.max(
      Number(invoice.amount_due) + Math.max(Number(invoice.late_fee_amount), currentLateFee)
        - (approvedByInvoice.get(invoice.id) ?? 0),
      0,
    );
    outstandingByStudent.set(
      invoice.student_id,
      (outstandingByStudent.get(invoice.student_id) ?? 0) + outstanding,
    );
  }

  const invoicesByStudent = new Map<string, InvoiceRecord[]>();
  for (const invoice of invoiceRecords) {
    const studentInvoices = invoicesByStudent.get(invoice.student_id) ?? [];
    studentInvoices.push(invoice);
    invoicesByStudent.set(invoice.student_id, studentInvoices);
  }
  const academicYearForStart = (year: number) => `${year}-${String(year + 1).slice(-2)}`;
  const isSeniorClass = (className: string) => /^(XI|XII)-(SCIENCE|ARTS|COMMERCE)$/i.test(className);
  const classProgression = (className: string) => {
    const senior = /^(XI|XII)-(SCIENCE|ARTS|COMMERCE)$/i.exec(className.trim());
    if (senior) {
      const stream = senior[2].toUpperCase();
      return senior[1].toUpperCase() === "XI"
        ? [`XI-${stream}`, `XII-${stream}`]
        : [`XII-${stream}`];
    }
    const gradeIndex = SCHOOL_FEE_CLASS_OPTIONS.findIndex(
      (grade) => grade.toLowerCase() === className.trim().toLowerCase(),
    );
    return gradeIndex >= 0 ? SCHOOL_FEE_CLASS_OPTIONS.slice(gradeIndex) : [className];
  };
  const addScheduledOutstanding = (
    studentId: string,
    scheduleKey: string,
    expectedAmount: number,
  ) => {
    const paidAmount = approvedSchedulePayments.get(`${studentId}|${scheduleKey}`) ?? 0;
    const outstanding = Math.max(expectedAmount - paidAmount, 0);
    if (outstanding > 0) {
      outstandingByStudent.set(studentId, (outstandingByStudent.get(studentId) ?? 0) + outstanding);
    }
  };

  for (const student of studentRecords) {
    const section = sectionsById.get(student.class_section_id);
    if (!section) continue;
    const enrollmentDate = schoolCalendarDate(new Date(student.created_at)).date;
    const enrollmentAcademicStartYear = academicStartYearForDate(enrollmentDate);
    const studentInvoices = invoicesByStudent.get(student.id) ?? [];
    const cycleStartYear = schoolMonthlyFeeWindowStartYear(
      schoolToday.year,
      schoolToday.month,
      schoolToday.day,
    );
    const cycleStart = new Date(cycleStartYear, 2, 1);
    const enrollmentMonthStart = new Date(
      Number(enrollmentDate.slice(0, 4)),
      Number(enrollmentDate.slice(5, 7)) - 1,
      1,
    );
    const cutoffParts = feeCutoffEnd.split("-").map(Number);
    const monthlyEnd = new Date(cutoffParts[0], cutoffParts[1], 1);
    const monthCursor = enrollmentMonthStart > cycleStart ? enrollmentMonthStart : cycleStart;
    while (monthCursor < monthlyEnd) {
      const year = monthCursor.getFullYear();
      const month = monthCursor.getMonth();
      const startOfMonth = `${year}-${String(month + 1).padStart(2, "0")}-01`;
      const feeAcademicStartYear = academicStartYearForDate(startOfMonth);
      const feeClassName = feeAcademicStartYear === null
        ? null
        : schoolFeeClassForAcademicOffset(
          section.class_name,
          feeAcademicStartYear - currentAcademicStartYear,
        );
      if (feeClassName && !isSeniorClass(feeClassName)) {
        const monthlyFee = feeStructures
          .filter((fee) => fee.class_name === feeClassName && fee.fee_type === "monthly")
          .sort((left, right) => right.academic_year.localeCompare(left.academic_year))[0];
        if (monthlyFee && Number(monthlyFee.amount) > 0) {
          const dueDate = monthlyFeeDueDate(year, month + 1);
          const invoiceExists = studentInvoices.some((invoice) =>
            invoice.fee_type === "monthly"
            && invoice.due_date.startsWith(`${year}-${String(month + 1).padStart(2, "0")}-`),
          );
          if (dueDate <= feeCutoffEnd && !invoiceExists) {
            const lateFee = monthlyLateFine(dueDate, currentDate, enrollmentDate).amount;
            addScheduledOutstanding(student.id, `monthly:${dueDate}`, Number(monthlyFee.amount) + lateFee);
          }
        }
      }
      monthCursor.setMonth(monthCursor.getMonth() + 1);
    }

    for (const [gradeIndex, className] of classProgression(section.class_name).entries()) {
      const academicStartYear = currentAcademicStartYear + gradeIndex;
      const academicYear = academicYearForStart(academicStartYear);
      const activeFees = feeStructures
        .filter((fee) => fee.class_name === className)
        .sort((left, right) => right.academic_year.localeCompare(left.academic_year));
      const yearlyFee = activeFees.find((fee) => fee.fee_type === "yearly");

      if (!yearlyFee) continue;
      const yearlyDueYear = academicStartYear + 1;
      const yearlyDueDate = marchAnnualFeeDueDate(yearlyDueYear);
      if (isSeniorClass(className)) {
        const annualAmount = Number(yearlyFee.annual_fee_amount ?? 0);
        const hasAnnualInvoice = studentInvoices.some((invoice) =>
          invoice.fee_type === "yearly"
          && invoice.due_date.startsWith(`${yearlyDueYear}-03-`)
          && !/installment/i.test(invoice.description),
        );
        if (
          academicStartYear !== enrollmentAcademicStartYear
          && annualAmount > 0
          && yearlyDueDate <= feeCutoffEnd
          && !hasAnnualInvoice
        ) {
          addScheduledOutstanding(student.id, `yearly:${yearlyDueDate}`, annualAmount);
        }

        const installments = feeBreakdowns
          .filter((breakdown) => breakdown.fee_structure_id === yearlyFee.id)
          .sort((left, right) => left.label.localeCompare(right.label, undefined, { numeric: true }));
        for (const [index, installment] of installments.entries()) {
          const label = installment.label || `Installment ${index + 1}`;
          const installmentNumber = label.match(/\d+/)?.[0] ?? String(index + 1);
          const dueMonth = Number(installment.due_month);
          let dueDate = `${academicStartYear}-04-01`;
          if (dueMonth >= 1 && dueMonth <= 12) {
            const dueYear = dueMonth >= 4 ? academicStartYear : academicStartYear + 1;
            const dueDay = Math.max(1, Number(installment.due_day) || 1);
            const lastDay = new Date(dueYear, dueMonth, 0).getDate();
            dueDate = `${dueYear}-${String(dueMonth).padStart(2, "0")}-${String(Math.min(dueDay, lastDay)).padStart(2, "0")}`;
          }
          const hasInstallmentInvoice = studentInvoices.some((invoice) =>
            invoice.fee_type === "yearly"
            && invoice.description.toLowerCase().includes(label.toLowerCase())
            && invoice.description.toLowerCase().includes(academicYear.toLowerCase()),
          );
          const amount = Number(installment.amount);
          if (amount > 0 && dueDate <= feeCutoffEnd && !hasInstallmentInvoice) {
            addScheduledOutstanding(student.id, `installment-${installmentNumber}:${academicYear}`, amount);
          }
        }
      } else {
        const yearlyAmount = Number(yearlyFee.amount);
        const hasYearlyInvoice = studentInvoices.some((invoice) =>
          invoice.fee_type === "yearly" && invoice.due_date.startsWith(`${yearlyDueYear}-03-`),
        );
        if (
          academicStartYear !== enrollmentAcademicStartYear
          && yearlyAmount > 0
          && yearlyDueDate <= feeCutoffEnd
          && !hasYearlyInvoice
        ) {
          addScheduledOutstanding(student.id, `yearly:${yearlyDueDate}`, yearlyAmount);
        }
      }
    }
  }

  const students: StudentEligibilityRecord[] = [];
  for (const student of studentRecords) {
    const section = sectionsById.get(student.class_section_id);
    if (!section) {
      console.error("An active student has no matching class section:", student.id);
      return { error: "Student class details could not be loaded." };
    }
    const outstandingAmount = outstandingByStudent.get(student.id) ?? 0;
    students.push({
      id: student.id,
      admission_id: student.admission_id,
      student_code: student.student_code,
      full_name: student.full_name,
      phone: student.phone,
      date_of_birth: student.date_of_birth,
      guardian_name: student.guardian_name,
      guardian_phone: student.guardian_phone,
      class_name: section.class_name,
      section_name: section.section_name,
      roll_number: student.roll_number,
      eligible: outstandingAmount <= 0,
      outstanding_amount: outstandingAmount,
    });
  }

  return { students };
}

export async function GET(request: NextRequest) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error }, { status });
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Admit cards are not configured." }, { status: 503 });

  if (["school_admin", "superadmin"].includes(actor.role)) {
    const scheduleId = request.nextUrl.searchParams.get("scheduleId");
    if (scheduleId) {
      if (!UUID_PATTERN.test(scheduleId)) {
        return NextResponse.json({ error: "Choose a valid exam schedule." }, { status: 400 });
      }
      let selectedScheduleQuery = service.from("school_exam_schedules")
        .select("id, school_id, exam_name, exam_start_date, exam_end_date, fee_cutoff_month")
        .eq("id", scheduleId)
        .eq("active", true);
      if (actor.role === "school_admin") {
        if (!actor.school_id) return NextResponse.json({ error: "Your account has no assigned school." }, { status: 403 });
        selectedScheduleQuery = selectedScheduleQuery.eq("school_id", actor.school_id);
      }
      const { data: selectedSchedule, error: selectedScheduleError } = await selectedScheduleQuery.maybeSingle();
      if (selectedScheduleError) {
        console.error("Unable to load selected admit-card schedule:", selectedScheduleError.code);
        return NextResponse.json({ error: "The selected exam schedule could not be loaded." }, { status: 500 });
      }
      if (!selectedSchedule) return NextResponse.json({ error: "The selected exam schedule was not found." }, { status: 404 });

      const roster = await loadStudentsWithEligibility(service, selectedSchedule.school_id, selectedSchedule.fee_cutoff_month);
      if ("error" in roster) return NextResponse.json({ error: roster.error }, { status: 500 });
      return NextResponse.json({
        students: roster.students.map((student) => ({
          id: student.id,
          studentCode: student.student_code,
          fullName: student.full_name,
          phone: student.phone,
          dateOfBirth: student.date_of_birth,
          guardianName: student.guardian_name,
          guardianPhone: student.guardian_phone,
          className: student.class_name,
          sectionName: student.section_name,
          rollNumber: student.roll_number,
          eligible: student.eligible,
          outstandingAmount: student.outstanding_amount,
        })),
      }, { headers: { "Cache-Control": "no-store, private" } });
    }

    let query = service.from("school_exam_schedules")
      .select("id, school_id, exam_name, exam_start_date, exam_end_date, fee_cutoff_month, active, updated_at")
      .order("exam_start_date", { ascending: false });
    if (actor.role === "school_admin") {
      if (!actor.school_id) return NextResponse.json({ error: "Your account has no assigned school." }, { status: 403 });
      query = query.eq("school_id", actor.school_id);
    }
    const { data, error: loadError } = await query.limit(100);
    if (loadError) {
      console.error("Unable to load school exam schedules:", loadError.code);
      return NextResponse.json({
        error: missingScheduleTableError(loadError.code) ?? "Exam schedules could not be loaded.",
      }, { status: 500 });
    }
    return NextResponse.json({ schedules: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
  }

  if (actor.role !== "student" || !actor.school_id || !actor.active) {
    return NextResponse.json({ error: "Only active school students can download admit cards." }, { status: 403 });
  }

  const { data: profile, error: profileError } = await service
    .from("profiles")
    .select("student_id, active, must_change_password")
    .eq("id", actor.id)
    .maybeSingle();
  if (profileError || !profile || !profile.active || profile.must_change_password || !profile.student_id) {
    return NextResponse.json({ error: "Your student account is not ready for an admit card." }, { status: 403 });
  }

  const { data: student, error: studentError } = await service
    .from("students")
    .select("id, admission_id, student_code, full_name, phone, date_of_birth, guardian_name, guardian_phone, school_id, class_section_id, roll_number, status")
    .eq("id", profile.student_id)
    .eq("user_id", actor.id)
    .maybeSingle();
  if (studentError) return NextResponse.json({ error: "Student details could not be loaded." }, { status: 500 });
  if (!student || student.status !== "active" || student.school_id !== actor.school_id) {
    return NextResponse.json({ error: "An active student record was not found." }, { status: 403 });
  }

  const [{ data: section }, { data: school }] = await Promise.all([
    service.from("class_sections").select("class_name, section_name").eq("id", student.class_section_id).maybeSingle(),
    service.from("schools").select("id, name").eq("id", student.school_id).maybeSingle(),
  ]);
  if (!section || !school) return NextResponse.json({ error: "Your class or school record could not be loaded." }, { status: 404 });

  const { data: schedules, error: scheduleError } = await service
    .from("school_exam_schedules")
    .select("id, school_id, exam_name, exam_start_date, exam_end_date, fee_cutoff_month")
    .eq("school_id", student.school_id)
    .eq("active", true)
    .gte("exam_end_date", new Date().toISOString().slice(0, 10))
    .order("exam_start_date", { ascending: true })
    .limit(100);
  if (scheduleError) return NextResponse.json({ error: "The exam schedule could not be loaded." }, { status: 500 });
  if (!schedules?.length) return NextResponse.json({ schedules: [], reason: "No active exam schedule is available." });

  const eligibilityResults = await Promise.all(schedules.map(async (schedule) => ({
    schedule,
    result: await loadStudentsWithEligibility(
      service,
      student.school_id,
      schedule.fee_cutoff_month,
      [student.id],
    ),
  })));
  const eligibilityError = eligibilityResults.find(({ result }) => "error" in result);
  if (eligibilityError && "error" in eligibilityError.result) {
    return NextResponse.json({ error: eligibilityError.result.error }, { status: 500 });
  }
  const scheduledExams = eligibilityResults.map(({ schedule, result }) => {
    const studentEligibility = "error" in result
      ? undefined
      : result.students.find((record) => record.id === student.id);
    const eligible = studentEligibility?.eligible ?? false;
    return {
      ...schedule,
      eligible,
      outstandingAmount: studentEligibility?.outstanding_amount ?? 0,
      reason: eligible
        ? "All fees due through the cutoff month are paid."
        : "Outstanding fees remain due through the cutoff month.",
    };
  });

  let photoUrl: string | null = null;
  if (student.admission_id) {
    const { data: document } = await service
      .from("admission_documents")
      .select("storage_path")
      .eq("admission_id", student.admission_id)
      .eq("document_type", "photograph")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (document?.storage_path) {
      const { data: signed } = await service.storage
        .from("admission-files")
        .createSignedUrl(document.storage_path, 300);
      photoUrl = signed?.signedUrl ?? null;
    }
  }

  return NextResponse.json({
    schedules: scheduledExams,
    student: {
      id: student.id,
      studentCode: student.student_code,
      fullName: student.full_name,
      dateOfBirth: student.date_of_birth,
      phone: student.phone,
      guardianName: student.guardian_name,
      guardianPhone: student.guardian_phone,
      rollNumber: student.roll_number,
      className: section.class_name,
      sectionName: section.section_name,
    },
    school: { id: school.id, name: school.name },
    photoUrl,
  }, { headers: { "Cache-Control": "no-store, private" } });
}

export async function POST(request: NextRequest) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error }, { status });
  if (!["school_admin", "superadmin", "student"].includes(actor.role)) {
    return NextResponse.json({ error: "You are not allowed to use admit cards." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid exam schedule." }, { status: 400 });
  }

  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Admit cards are not configured." }, { status: 503 });

  if (body.action === "student-download") {
    if (actor.role !== "student" || !actor.school_id || !actor.active) {
      return NextResponse.json({ error: "Only active school students can download admit cards." }, { status: 403 });
    }
    const scheduleId = typeof body.scheduleId === "string" ? body.scheduleId : "";
    if (!UUID_PATTERN.test(scheduleId)) {
      return NextResponse.json({ error: "Choose a valid exam schedule." }, { status: 400 });
    }

    const { data: profile, error: profileError } = await service.from("profiles")
      .select("student_id, active, must_change_password")
      .eq("id", actor.id)
      .maybeSingle();
    if (profileError || !profile || !profile.active || profile.must_change_password || !profile.student_id) {
      return NextResponse.json({ error: "Your student account is not ready for an admit card." }, { status: 403 });
    }

    const { data: student, error: studentError } = await service.from("students")
      .select("id, admission_id, student_code, full_name, phone, date_of_birth, guardian_name, guardian_phone, school_id, class_section_id, roll_number, status")
      .eq("id", profile.student_id)
      .eq("user_id", actor.id)
      .maybeSingle();
    if (studentError) return NextResponse.json({ error: "Student details could not be loaded." }, { status: 500 });
    if (!student || student.status !== "active" || student.school_id !== actor.school_id) {
      return NextResponse.json({ error: "An active student record was not found." }, { status: 403 });
    }

    const { data: schedule, error: scheduleError } = await service.from("school_exam_schedules")
      .select("id, school_id, exam_name, exam_start_date, exam_end_date, fee_cutoff_month")
      .eq("id", scheduleId)
      .eq("school_id", student.school_id)
      .eq("active", true)
      .gte("exam_end_date", schoolCalendarDate(new Date()).date)
      .maybeSingle();
    if (scheduleError) return NextResponse.json({ error: "The exam schedule could not be loaded." }, { status: 500 });
    if (!schedule) return NextResponse.json({ error: "The selected exam schedule was not found." }, { status: 404 });

    const eligibility = await loadStudentsWithEligibility(service, student.school_id, schedule.fee_cutoff_month, [student.id]);
    if ("error" in eligibility) return NextResponse.json({ error: eligibility.error }, { status: 500 });
    if (!eligibility.students.some((record) => record.id === student.id && record.eligible)) {
      return NextResponse.json({
        error: "You are not eligible to download this admit card because fees remain unpaid through the cutoff month.",
      }, { status: 409 });
    }

    const [{ data: section, error: sectionError }, { data: school, error: schoolError }] = await Promise.all([
      service.from("class_sections")
        .select("class_name, section_name")
        .eq("id", student.class_section_id)
        .eq("school_id", student.school_id)
        .maybeSingle(),
      service.from("schools").select("id, name").eq("id", student.school_id).maybeSingle(),
    ]);
    if (sectionError || !section || schoolError || !school) {
      return NextResponse.json({ error: "Student class or school details could not be loaded." }, { status: 500 });
    }

    let photoUrl: string | null = null;
    if (student.admission_id) {
      const { data: document, error: documentError } = await service.from("admission_documents")
        .select("storage_path")
        .eq("admission_id", student.admission_id)
        .eq("document_type", "photograph")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (documentError) return NextResponse.json({ error: "Student photo details could not be loaded." }, { status: 500 });
      if (document?.storage_path) {
        const { data: signed, error: signingError } = await service.storage
          .from("admission-files")
          .createSignedUrl(document.storage_path, 300);
        if (signingError) return NextResponse.json({ error: "Student photo could not be prepared." }, { status: 500 });
        photoUrl = signed?.signedUrl ?? null;
      }
    }

    return NextResponse.json({
      schedule,
      school,
      student: {
        studentCode: student.student_code,
        fullName: student.full_name,
        dateOfBirth: student.date_of_birth,
        phone: student.phone,
        guardianName: student.guardian_name,
        guardianPhone: student.guardian_phone,
        rollNumber: student.roll_number,
        className: section.class_name,
        sectionName: section.section_name,
      },
      photoUrl,
    }, { headers: { "Cache-Control": "no-store, private" } });
  }

  if (!["school_admin", "superadmin"].includes(actor.role)) {
    return NextResponse.json({ error: "Only school administrators can set exam schedules." }, { status: 403 });
  }

  if (body.action === "print") {
    const scheduleId = typeof body.scheduleId === "string" ? body.scheduleId : "";
    const requestedIds = body.studentIds;
    if (!UUID_PATTERN.test(scheduleId) || !Array.isArray(requestedIds)
      || !requestedIds.length || requestedIds.length > 2
      || !requestedIds.every((id): id is string => typeof id === "string" && UUID_PATTERN.test(id))) {
      return NextResponse.json({ error: "Choose an exam and one or two valid students." }, { status: 400 });
    }

    let selectedScheduleQuery = service.from("school_exam_schedules")
      .select("id, school_id, exam_name, exam_start_date, exam_end_date, fee_cutoff_month")
      .eq("id", scheduleId)
      .eq("active", true);
    if (actor.role === "school_admin") {
      if (!actor.school_id) return NextResponse.json({ error: "Your account has no assigned school." }, { status: 403 });
      selectedScheduleQuery = selectedScheduleQuery.eq("school_id", actor.school_id);
    }
    const { data: selectedSchedule, error: selectedScheduleError } = await selectedScheduleQuery.maybeSingle();
    if (selectedScheduleError) {
      console.error("Unable to load selected admit-card schedule for printing:", selectedScheduleError.code);
      return NextResponse.json({ error: "The selected exam schedule could not be loaded." }, { status: 500 });
    }
    if (!selectedSchedule) return NextResponse.json({ error: "The selected exam schedule was not found." }, { status: 404 });

    const roster = await loadStudentsWithEligibility(service, selectedSchedule.school_id, selectedSchedule.fee_cutoff_month);
    if ("error" in roster) return NextResponse.json({ error: roster.error }, { status: 500 });
    const eligibleById = new Map(roster.students
      .filter((student) => student.eligible)
      .map((student) => [student.id, student]));
    const studentIds = [...new Set(requestedIds)];
    const selectedStudents: StudentEligibilityRecord[] = [];
    for (const id of studentIds) {
      const student = eligibleById.get(id);
      if (!student) {
        return NextResponse.json({
          error: "Eligibility changed. Refresh the student roster before printing.",
        }, { status: 409 });
      }
      selectedStudents.push(student);
    }

    const { data: school, error: schoolError } = await service.from("schools")
      .select("id, name")
      .eq("id", selectedSchedule.school_id)
      .maybeSingle();
    if (schoolError || !school) {
      console.error("Unable to load school details for admit-card printing:", schoolError?.code);
      return NextResponse.json({ error: "School details could not be loaded." }, { status: 500 });
    }

    const studentAdmissionIds = selectedStudents
      .map((student) => student.admission_id)
      .filter((id): id is string => Boolean(id));
    const photoDocuments: Array<{ admission_id: string; storage_path: string }> = [];
    for (const admissionIdChunk of chunks(studentAdmissionIds, QUERY_CHUNK_SIZE)) {
      const { data, error: documentError } = await service.from("admission_documents")
        .select("admission_id, storage_path")
        .eq("document_type", "photograph")
        .in("admission_id", admissionIdChunk);
      if (documentError) {
        console.error("Unable to load student photos for admit-card printing:", documentError.code);
        return NextResponse.json({ error: "Student photos could not be loaded." }, { status: 500 });
      }
      photoDocuments.push(...((data ?? []) as Array<{ admission_id: string; storage_path: string }>));
    }

    const photoUrlByAdmissionId = new Map<string, string>();
    for (const documentChunk of chunks(photoDocuments, QUERY_CHUNK_SIZE)) {
      const { data, error: signingError } = await service.storage
        .from("admission-files")
        .createSignedUrls(documentChunk.map((document) => document.storage_path), 900);
      if (signingError || !data) {
        console.error("Unable to sign student photos for admit-card printing:", signingError?.message);
        return NextResponse.json({ error: "Student photos could not be prepared for printing." }, { status: 500 });
      }
      for (const signedPhoto of data) {
        if (signedPhoto.error || !signedPhoto.path || !signedPhoto.signedUrl) {
          console.error("Unable to sign an admit-card student photo:", signedPhoto.error);
          return NextResponse.json({ error: "A student photo could not be prepared for printing." }, { status: 500 });
        }
        const document = documentChunk.find((item) => item.storage_path === signedPhoto.path);
        if (document) photoUrlByAdmissionId.set(document.admission_id, signedPhoto.signedUrl);
      }
    }

    return NextResponse.json({
      schedule: selectedSchedule,
      school,
      students: selectedStudents.map((student) => ({
        student: {
          studentCode: student.student_code,
          fullName: student.full_name,
          dateOfBirth: student.date_of_birth,
          phone: student.phone,
          guardianName: student.guardian_name,
          guardianPhone: student.guardian_phone,
          rollNumber: student.roll_number,
          className: student.class_name,
          sectionName: student.section_name,
        },
        photoUrl: student.admission_id ? photoUrlByAdmissionId.get(student.admission_id) ?? null : null,
      })),
    }, { headers: { "Cache-Control": "no-store, private" } });
  }

  const examName = typeof body.examName === "string" ? body.examName.trim() : "";
  const examStartDate = typeof body.examStartDate === "string" ? body.examStartDate : "";
  const examEndDate = typeof body.examEndDate === "string" ? body.examEndDate : "";
  const feeCutoffMonthNumber = typeof body.feeCutoffMonth === "string" ? body.feeCutoffMonth : "";
  const schoolId = actor.role === "school_admin" ? actor.school_id : (typeof body.schoolId === "string" ? body.schoolId : "");

  if (!schoolId || !EXAM_OPTIONS.includes(examName)
    || !validDate(examStartDate) || !validDate(examEndDate) || !/^(0[1-9]|1[0-2])$/.test(feeCutoffMonthNumber)
    || examEndDate < examStartDate) {
    return NextResponse.json({ error: "Enter a valid exam name, dates, and cutoff month." }, { status: 400 });
  }
  const feeCutoffMonth = `${examStartDate.slice(0, 4)}-${feeCutoffMonthNumber}-01`;

  const payload = {
    school_id: schoolId,
    exam_name: examName,
    exam_start_date: examStartDate,
    exam_end_date: examEndDate,
    fee_cutoff_month: feeCutoffMonth,
    active: true,
    created_by: actor.id,
    updated_at: new Date().toISOString(),
  };
  const scheduleId = typeof body.scheduleId === "string" ? body.scheduleId : "";
  let result;
  if (scheduleId) {
    if (!UUID_PATTERN.test(scheduleId)) return NextResponse.json({ error: "Choose a valid exam schedule." }, { status: 400 });
    result = await service.from("school_exam_schedules").update(payload).eq("id", scheduleId).eq("school_id", schoolId).select("id").maybeSingle();
  } else {
    result = await service.from("school_exam_schedules").insert(payload).select("id").single();
  }
  if (result.error) {
    console.error("Unable to save a school exam schedule:", result.error.code);
    return NextResponse.json({
      error: missingScheduleTableError(result.error.code) ?? "The exam schedule could not be saved.",
    }, { status: 500 });
  }
  return NextResponse.json({ message: "Exam schedule saved." });
}
