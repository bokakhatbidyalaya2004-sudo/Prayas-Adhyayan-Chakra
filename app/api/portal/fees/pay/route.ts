import { NextRequest, NextResponse } from "next/server";
import { getRequestActor } from "@/lib/auth/request-actor";
import {
  academicStartYearForDate,
  marchAnnualFeeDueDate,
  marchAnnualFeeDueYear,
  monthlyFeeDueDate,
  monthlyLateFine,
  schoolMonthlyFeeWindowStartYear,
  schoolCalendarDate,
} from "@/lib/fees";
import { schoolFeeClassForAcademicOffset } from "@/lib/school-fees";
import { chitrakalaClassForAcademicYear } from "@/lib/chitrakala-classes";
import { sangeetClassProgression } from "@/lib/sangeet-classes";
import { kabyaKanonClassProgression } from "@/lib/kabya-kanon-classes";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const PAYMENT_METHODS = ["cash"];
const CHITRAKALA_WING_ID = "bokakhat-chitrakala-bidyalay";
const SANGEET_WING_ID = "sangeet-kala-academy";
const KABYA_KANON_WING_ID = "prayas-kabya-kanon";

function academicYearLabel(startYear: number): string {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

function isSeniorSchoolClass(className: string): boolean {
  return /^(XI|XII)-(SCIENCE|ARTS|COMMERCE)$/i.test(className);
}

function feeDescription(feeName: string, type: string, dueDate: string, academicYear?: string): string {
  if (type === "monthly") {
    const [year, month] = dueDate.split("-").map(Number);
    const monthName = new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    });
    return `${feeName || "Monthly fee"} · ${monthName}`;
  }
  return `${feeName || "Yearly fee"}${academicYear ? ` · Academic year ${academicYear}` : ""}`;
}

export async function POST(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (actor.role !== "student") {
    return NextResponse.json({ error: "Only students can submit their fee payments." }, { status: 403 });
  }

  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Fee payments are not configured." }, { status: 503 });

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid payment request." }, { status: 400 });
  }
  if (!parsedBody || typeof parsedBody !== "object" || Array.isArray(parsedBody)) {
    return NextResponse.json({ error: "Invalid payment request." }, { status: 400 });
  }
  const body = parsedBody as Record<string, unknown>;

  const method = typeof body.method === "string" ? body.method.trim().toLowerCase() : "";
  const reference = typeof body.reference === "string" ? body.reference.trim() : "";
  const invoiceId = typeof body.invoiceId === "string" ? body.invoiceId.trim() : "";
  const scheduledFeeId = typeof body.scheduledFeeId === "string" ? body.scheduledFeeId.trim() : "";
  if (method === "razorpay") {
    return NextResponse.json({ error: "Razorpay checkout is not available yet. Choose Cash." }, { status: 503 });
  }
  if (!PAYMENT_METHODS.includes(method)) {
    return NextResponse.json({ error: "Choose a valid payment method." }, { status: 400 });
  }
  if (method !== "cash" && !reference) {
    return NextResponse.json({ error: "Enter the payment reference number." }, { status: 400 });
  }
  if (reference.length > 100) {
    return NextResponse.json({ error: "Payment references cannot exceed 100 characters." }, { status: 400 });
  }
  if (Boolean(invoiceId) === Boolean(scheduledFeeId)) {
    return NextResponse.json({ error: "Choose one fee to pay." }, { status: 400 });
  }

  const { data: profile, error: profileError } = await service
    .from("profiles")
    .select("student_id, role, school_id, wing_id, active, must_change_password")
    .eq("id", actor.id)
    .maybeSingle();
  if (profileError) return NextResponse.json({ error: profileError.message }, { status: 500 });
  if (!profile || profile.role !== "student" || !profile.active || profile.must_change_password || !profile.student_id) {
    return NextResponse.json({ error: "Your student account is not ready to submit payments." }, { status: 403 });
  }
  if (Boolean(profile.school_id) === Boolean(profile.wing_id)) {
    return NextResponse.json({ error: "Your student account does not have a valid school or program scope." }, { status: 403 });
  }

  const { data: student, error: studentError } = await service
    .from("students")
    .select("id, school_id, wing_id, class_section_id, class_name, instrument, status, created_at")
    .eq("id", profile.student_id)
    .eq("user_id", actor.id)
    .maybeSingle();
  if (studentError) return NextResponse.json({ error: studentError.message }, { status: 500 });
  const schoolScopeMatches = Boolean(student?.school_id && !student.wing_id && student.school_id === profile.school_id);
  const wingScopeMatches = Boolean(student?.wing_id && !student.school_id && student.wing_id === profile.wing_id);
  if (!student || student.status !== "active" || (!schoolScopeMatches && !wingScopeMatches)) {
    return NextResponse.json({ error: "An active student record was not found for this account." }, { status: 403 });
  }

  let invoice: {
    id: string;
    student_id: string;
    fee_type: string;
    description: string;
    amount_due: number;
    late_fee_amount: number;
    due_date: string;
    status: string;
  } | null = null;
  let scheduleReference = "";

  if (invoiceId) {
    const { data, error } = await service
      .from("student_invoices")
      .select("id, student_id, fee_type, description, amount_due, late_fee_amount, due_date, status")
      .eq("id", invoiceId)
      .eq("student_id", student.id)
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "That fee invoice does not belong to your account." }, { status: 404 });
    invoice = data;
  } else {
    let className = student.class_name as string | null;
    if (!className && !student.class_section_id) {
      return NextResponse.json({ error: "Your class is not assigned, so fees cannot be calculated." }, { status: 409 });
    }
    if (!className && student.class_section_id && student.school_id) {
      const { data: section, error: sectionError } = await service
        .from("class_sections")
        .select("class_name")
        .eq("id", student.class_section_id)
        .eq("school_id", student.school_id)
        .maybeSingle();
      if (sectionError) return NextResponse.json({ error: sectionError.message }, { status: 500 });
      className = section?.class_name ?? null;
    }
    if (!className) {
      return NextResponse.json({ error: "Your class is not assigned, so fees cannot be calculated." }, { status: 409 });
    }
    const seniorClass = isSeniorSchoolClass(className);
    const isChitrakalaStudent = student.wing_id === CHITRAKALA_WING_ID;
    const isSangeetStudent = student.wing_id === SANGEET_WING_ID;
    const isKabyaKanonStudent = student.wing_id === KABYA_KANON_WING_ID;
    const isProgramStudent = isChitrakalaStudent || isSangeetStudent || isKabyaKanonStudent;
    const today = schoolCalendarDate(new Date());
    const currentStartYear = today.month >= 4 ? today.year : today.year - 1;
    const admissionStartYear = academicStartYearForDate(schoolCalendarDate(new Date(student.created_at)).date);
    let feeClassName = className;
    let feeType = "";
    let dueDate = "";
    let description = "";
    let feeAmount = 0;

    const monthlyMatch = /^monthly:(\d{4})-(\d{2})-(\d{2})$/.exec(scheduledFeeId);
    const yearlyMatch = /^yearly:(\d{4})-03-31$/.exec(scheduledFeeId);
    const installmentMatch = /^installment-(\d+):(\d{4})-(\d{2})$/.exec(scheduledFeeId);

    if (monthlyMatch) {
      const year = Number(monthlyMatch[1]);
      const month = Number(monthlyMatch[2]);
      const scheduledDay = Number(monthlyMatch[3]);
      const startOfMonth = `${year}-${String(month).padStart(2, "0")}-01`;
      const academicYearStart = `${currentStartYear}-04-01`;
      const nextAcademicYearStart = `${currentStartYear + 1}-04-01`;
      const scheduledAcademicStartYear = academicStartYearForDate(startOfMonth);
      const scheduledProgramClass = isProgramStudent && scheduledAcademicStartYear !== null
        ? isChitrakalaStudent
          ? chitrakalaClassForAcademicYear(className, currentStartYear, scheduledAcademicStartYear)
          : isSangeetStudent
            ? sangeetClassProgression(className)[scheduledAcademicStartYear - currentStartYear] ?? null
            : kabyaKanonClassProgression(className)[scheduledAcademicStartYear - currentStartYear] ?? null
        : null;
      const schoolFeeClass = student.school_id && scheduledAcademicStartYear !== null
        ? schoolFeeClassForAcademicOffset(className, scheduledAcademicStartYear - currentStartYear)
        : null;
      const isSchoolStudent = Boolean(student.school_id);
      const monthlyCycleStartYear = schoolMonthlyFeeWindowStartYear(today.year, today.month, today.day);
      const outsidePaymentWindow = isProgramStudent
        ? scheduledAcademicStartYear === null
          || scheduledAcademicStartYear < currentStartYear
          || scheduledAcademicStartYear > currentStartYear + 1
        : isSchoolStudent
          ? startOfMonth < `${monthlyCycleStartYear}-03-01`
            || startOfMonth >= `${monthlyCycleStartYear + 1}-03-01`
          : startOfMonth < academicYearStart || startOfMonth >= nextAcademicYearStart;
      const scheduledFeeClass = scheduledProgramClass
        ?? schoolFeeClass
        ?? (!isSchoolStudent && !isProgramStudent ? className : null);
      const enrollmentDate = schoolCalendarDate(new Date(student.created_at)).date;
      const enrollmentParts = enrollmentDate.split("-").map(Number);
      const enrollmentMonth = `${enrollmentParts[0]}-${String(enrollmentParts[1]).padStart(2, "0")}-01`;
      if (
        month < 1
        || month > 12
        || outsidePaymentWindow
        || !scheduledFeeClass
        || isSeniorSchoolClass(scheduledFeeClass)
        || startOfMonth < enrollmentMonth
        || (student.wing_id && monthlyFeeDueDate(year, month) < enrollmentDate)
        || scheduledDay !== Number(monthlyFeeDueDate(year, month).slice(-2))
        || (isProgramStudent && !scheduledProgramClass)
      ) {
        return NextResponse.json({ error: "That monthly fee period is not currently payable." }, { status: 400 });
      }
      feeClassName = scheduledFeeClass;
      feeType = "monthly";
      dueDate = monthlyFeeDueDate(year, month);
    } else if (yearlyMatch) {
      if (isKabyaKanonStudent) {
        return NextResponse.json({ error: "Kabya Kanon has monthly fees only." }, { status: 400 });
      }
      const dueYear = Number(yearlyMatch[1]);
      const expectedDueYear = marchAnnualFeeDueYear(today.year, today.month);
      if (dueYear !== expectedDueYear) {
        return NextResponse.json({ error: "That yearly fee period is not currently payable." }, { status: 400 });
      }
      if (admissionStartYear === dueYear - 1) {
        return NextResponse.json({ error: "A yearly fee is not due in the admission academic year." }, { status: 400 });
      }
      feeType = "yearly";
      dueDate = marchAnnualFeeDueDate(dueYear);
    } else if (installmentMatch && seniorClass) {
      const installmentNumber = Number(installmentMatch[1]);
      const academicStartYear = Number(installmentMatch[2]);
      const academicYearSuffix = Number(installmentMatch[3]);
      if (
        academicStartYear !== currentStartYear
        || academicYearSuffix !== (academicStartYear + 1) % 100
        || installmentNumber < 1
        || installmentNumber > 3
      ) {
        return NextResponse.json({ error: "That installment is not part of the current academic year." }, { status: 400 });
      }
      feeType = "yearly";
    } else {
      return NextResponse.json({ error: "That fee is not available for your class." }, { status: 400 });
    }

    let feeQuery = service
      .from("fee_structures")
      .select("id, fee_name, amount, annual_fee_amount")
      .eq("class_name", feeClassName)
      .eq("fee_type", feeType)
      .eq("active", true)
      .order("academic_year", { ascending: false })
      .limit(1);
    if (isSangeetStudent) {
      if (!student.instrument) return NextResponse.json({ error: "Your instrument is not assigned, so fees cannot be calculated." }, { status: 409 });
      feeQuery = feeQuery.eq("fee_name", student.instrument);
    }
    if (isKabyaKanonStudent) feeQuery = feeQuery.eq("fee_name", "Monthly fee");
    const { data: structure, error: structureError } = student.wing_id
      ? await feeQuery.eq("wing_id", student.wing_id).maybeSingle()
      : await feeQuery.eq("school_id", student.school_id).maybeSingle();
    if (structureError) return NextResponse.json({ error: structureError.message }, { status: 500 });
    if (!structure) return NextResponse.json({ error: "No active fee is configured for your class." }, { status: 404 });
    if (yearlyMatch && seniorClass) {
      feeAmount = Number(structure.annual_fee_amount);
      if (!Number.isFinite(feeAmount) || feeAmount <= 0) {
        return NextResponse.json({ error: "A separate yearly fee has not been configured for your class." }, { status: 404 });
      }
    } else {
      feeAmount = Number(structure.amount);
    }

    if (installmentMatch) {
      const installmentNumber = Number(installmentMatch[1]);
      const label = `Installment ${installmentNumber}`;
      const { data: breakdown, error: breakdownError } = await service
        .from("fee_breakdowns")
        .select("label, amount, due_month, due_day")
        .eq("fee_structure_id", structure.id)
        .eq("label", label)
        .order("id")
        .limit(1)
        .maybeSingle();
      if (breakdownError) return NextResponse.json({ error: breakdownError.message }, { status: 500 });
      if (!breakdown || Number(breakdown.amount) <= 0) {
        return NextResponse.json({ error: `${label} is not configured for your class.` }, { status: 404 });
      }
      const dueMonth = Number(breakdown.due_month);
      if (dueMonth >= 1 && dueMonth <= 12) {
        const dueYear = dueMonth >= 4 ? currentStartYear : currentStartYear + 1;
        const dueDay = Math.max(1, Number(breakdown.due_day) || 1);
        const lastDay = new Date(dueYear, dueMonth, 0).getDate();
        const day = Math.min(dueDay, lastDay);
        dueDate = `${dueYear}-${String(dueMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      } else {
        dueDate = `${currentStartYear}-04-01`;
      }
      feeAmount = Number(breakdown.amount);
      const academicYear = academicYearLabel(currentStartYear);
      description = `Yearly fee · ${label} · Academic year ${academicYear}`;
      scheduleReference = `fee-schedule|${scheduledFeeId}`;
    } else {
      const academicYearStart = feeType === "yearly"
        ? Number(dueDate.slice(0, 4)) - 1
        : academicStartYearForDate(dueDate) ?? currentStartYear;
      const academicYear = academicYearLabel(academicYearStart);
      description = feeDescription(structure.fee_name, feeType, dueDate, feeType === "yearly" ? academicYear : undefined);
      scheduleReference = `fee-schedule|${scheduledFeeId}`;
    }

    if (!Number.isFinite(feeAmount) || feeAmount <= 0) {
      return NextResponse.json({ error: "The configured fee amount is invalid." }, { status: 409 });
    }

    const { data: existingInvoice, error: existingInvoiceError } = await service
      .from("student_invoices")
      .select("id, student_id, fee_type, description, amount_due, late_fee_amount, due_date, status")
      .eq("student_id", student.id)
      .eq("fee_structure_id", structure.id)
      .eq("fee_type", feeType)
      .eq("description", description)
      .eq("due_date", dueDate)
      .limit(1)
      .maybeSingle();
    if (existingInvoiceError) return NextResponse.json({ error: existingInvoiceError.message }, { status: 500 });
    if (existingInvoice) {
      invoice = existingInvoice;
    } else {
      const lateFine = feeType === "monthly"
        ? monthlyLateFine(dueDate, schoolCalendarDate(new Date()).date, schoolCalendarDate(new Date(student.created_at)).date)
        : { amount: 0 };
      const { data: createdInvoice, error: createInvoiceError } = await service
        .from("student_invoices")
        .insert({
          student_id: student.id,
          fee_structure_id: structure.id,
          fee_type: feeType,
          description,
          amount_due: feeAmount,
          late_fee_amount: lateFine.amount,
          due_date: dueDate,
          status: "pending",
          created_by: actor.id,
        })
        .select("id, student_id, fee_type, description, amount_due, late_fee_amount, due_date, status")
        .single();
      if (createInvoiceError) return NextResponse.json({ error: createInvoiceError.message }, { status: 500 });
      invoice = createdInvoice;
    }
  }

  if (!invoice || invoice.status === "paid" || invoice.status === "waived") {
    return NextResponse.json({ error: "This fee has already been paid or waived." }, { status: 409 });
  }

  if (invoice.fee_type === "yearly" && !/installment\s*\d+/i.test(invoice.description)) {
    const invoiceAcademicStartYear = academicStartYearForDate(invoice.due_date);
    const admissionAcademicStartYear = academicStartYearForDate(
      schoolCalendarDate(new Date(student.created_at)).date,
    );
    if (
      invoiceAcademicStartYear !== null
      && admissionAcademicStartYear !== null
      && invoiceAcademicStartYear === admissionAcademicStartYear
    ) {
      return NextResponse.json({ error: "A yearly fee is not due in the admission academic year." }, { status: 400 });
    }
  }

  if (["monthly", "yearly"].includes(invoice.fee_type)) {
    const today = schoolCalendarDate(new Date());
    const currentStartYear = today.month >= 4 ? today.year : today.year - 1;
    const dueDateParts = /^(\d{4})-(\d{2})-\d{2}$/.exec(invoice.due_date);
    if (dueDateParts) {
      const invoiceStartYear = academicStartYearForDate(invoice.due_date);
      const allowsNextProgramYear = invoice.fee_type === "monthly"
        && student.wing_id !== null
        && [CHITRAKALA_WING_ID, SANGEET_WING_ID, KABYA_KANON_WING_ID].includes(student.wing_id)
        && invoiceStartYear !== null
        && invoiceStartYear <= currentStartYear + 1;
      const monthlyCycleStartYear = schoolMonthlyFeeWindowStartYear(today.year, today.month, today.day);
      const allowsSchoolMonthlyWindow = invoice.fee_type === "monthly"
        && Boolean(student.school_id)
        && invoice.due_date >= `${monthlyCycleStartYear}-03-01`
        && invoice.due_date < `${monthlyCycleStartYear + 1}-03-01`;
      if (
        invoiceStartYear !== null
        && invoiceStartYear > currentStartYear
        && !allowsNextProgramYear
        && !allowsSchoolMonthlyWindow
      ) {
        return NextResponse.json({
          error: `This fee is payable when academic year ${academicYearLabel(invoiceStartYear)} begins.`,
        }, { status: 400 });
      }
    }
  }

  const { data: priorPayments, error: paymentsError } = await service
    .from("payments")
    .select("amount, status")
    .eq("invoice_id", invoice.id)
    .in("status", ["pending", "approved"]);
  if (paymentsError) return NextResponse.json({ error: paymentsError.message }, { status: 500 });
  if (priorPayments?.some((payment) => payment.status === "pending")) {
    return NextResponse.json({ error: "A payment for this fee is already waiting for administrator review." }, { status: 409 });
  }

  if (invoice.fee_type === "monthly") {
    const enrollmentDate = schoolCalendarDate(new Date(student.created_at)).date;
    const lateFine = monthlyLateFine(invoice.due_date, schoolCalendarDate(new Date()).date, enrollmentDate);
    if (Number(invoice.late_fee_amount) !== lateFine.amount) {
      const { data: updatedInvoice, error: updateInvoiceError } = await service
        .from("student_invoices")
        .update({ late_fee_amount: lateFine.amount })
        .eq("id", invoice.id)
        .select("id, student_id, fee_type, description, amount_due, late_fee_amount, due_date, status")
        .single();
      if (updateInvoiceError) return NextResponse.json({ error: updateInvoiceError.message }, { status: 500 });
      invoice = updatedInvoice;
    }
  }

  const approvedAmount = (priorPayments ?? [])
    .filter((payment) => payment.status === "approved")
    .reduce((total, payment) => total + Number(payment.amount), 0);
  const remainingAmount = Number(invoice.amount_due) + Number(invoice.late_fee_amount) - approvedAmount;
  if (!Number.isFinite(remainingAmount) || remainingAmount <= 0) {
    return NextResponse.json({ error: "There is no remaining balance for this fee." }, { status: 409 });
  }

  const referenceNumber = [scheduleReference, reference].filter(Boolean).join("|") || null;
  const { error: paymentError } = await service.from("payments").insert({
    student_id: student.id,
    invoice_id: invoice.id,
    school_id: student.school_id,
    wing_id: student.wing_id,
    amount: remainingAmount,
    payment_type: invoice.fee_type,
    method,
    reference_number: referenceNumber,
    status: "pending",
    submitted_by: actor.id,
  });
  if (paymentError) return NextResponse.json({ error: paymentError.message }, { status: 409 });

  return NextResponse.json({ message: "Payment submitted for administrator review." });
}
