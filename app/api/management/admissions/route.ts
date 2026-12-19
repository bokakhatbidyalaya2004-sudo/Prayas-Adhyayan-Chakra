import { randomBytes, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getRequestActor } from "@/lib/auth/request-actor";
import { matchesAdmissionClass } from "@/lib/admissions";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export async function POST(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (!["superadmin", "school_admin"].includes(actor.role)) {
    return NextResponse.json({ error: "Only school administrators can approve applications." }, { status: 403 });
  }
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Account provisioning is not configured." }, { status: 503 });

  let body: { admissionId?: string; classSectionId?: string; rollNumber?: string; studentCode?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!body.admissionId || !body.classSectionId || !body.rollNumber?.trim()) {
    return NextResponse.json({ error: "Choose an application, class/section, and roll number." }, { status: 400 });
  }

  const { data: admission, error: admissionError } = await service
    .from("admissions")
    .select("*")
    .eq("id", body.admissionId)
    .maybeSingle();
  if (admissionError) return NextResponse.json({ error: admissionError.message }, { status: 500 });
  if (!admission || admission.status !== "pending") {
    return NextResponse.json({ error: "This application is no longer pending." }, { status: 409 });
  }
  if (actor.role === "school_admin" && actor.school_id !== admission.school_id) {
    return NextResponse.json({ error: "You cannot manage applications for another school." }, { status: 403 });
  }

  const { data: admissionPayment, error: paymentLookupError } = await service
    .from("admission_payments")
    .select("id, amount, method, reference_number, status, payment_id, review_note")
    .eq("admission_id", admission.id)
    .maybeSingle();
  if (paymentLookupError) return NextResponse.json({ error: paymentLookupError.message }, { status: 500 });
  if (admissionPayment && admissionPayment.status !== "approved") {
    return NextResponse.json({
      error: "Confirm the admission fee payment before approving the application. Admission is confirmed only after payment approval.",
    }, { status: 409 });
  }
  if (admissionPayment?.payment_id) {
    return NextResponse.json({ error: "The admission payment is already recorded. Reload and verify the application." }, { status: 409 });
  }

  const { data: classSection, error: sectionError } = await service
    .from("class_sections")
    .select("id, school_id, class_name, section_name")
    .eq("id", body.classSectionId)
    .maybeSingle();
  if (sectionError) return NextResponse.json({ error: sectionError.message }, { status: 500 });
  if (!classSection || classSection.school_id !== admission.school_id
    || !matchesAdmissionClass(classSection.class_name, admission.requested_class)) {
    return NextResponse.json({ error: "Select a section in the applicant's school and requested class." }, { status: 400 });
  }

  const schoolPrefix = admission.school_id
    .split("-")
    .map((part: string) => part[0])
    .join("")
    .toUpperCase();
  const studentCode = (body.studentCode?.trim() || `PAC-${schoolPrefix}-${randomBytes(3).toString("hex").toUpperCase()}`)
    .toUpperCase();
  if (!/^[A-Z0-9-]{3,30}$/.test(studentCode)) {
    return NextResponse.json({ error: "Student ID can contain only letters, numbers, and hyphens." }, { status: 400 });
  }
  const authEmail = `student-${randomUUID()}@students.pacb.invalid`;
  const { data: authData, error: authError } = await service.auth.admin.createUser({
    email: authEmail,
    email_confirm: true,
    user_metadata: { account_type: "student", student_code: studentCode },
  });
  if (authError || !authData.user) {
    return NextResponse.json({ error: authError?.message ?? "Student account could not be created." }, { status: 500 });
  }

  const { data: student, error: studentError } = await service
    .from("students")
    .insert({
      user_id: authData.user.id,
      admission_id: admission.id,
      auth_email: authEmail,
      student_code: studentCode,
      full_name: admission.applicant_name,
      phone: admission.phone,
      date_of_birth: admission.date_of_birth,
      guardian_name: admission.guardian_name,
      guardian_phone: admission.guardian_phone,
      school_id: admission.school_id,
      class_section_id: classSection.id,
      roll_number: body.rollNumber.trim(),
    })
    .select("id")
    .single();
  if (studentError || !student) {
    const cleanup = await service.auth.admin.deleteUser(authData.user.id);
    if (cleanup.error) {
      return NextResponse.json({ error: `${studentError?.message ?? "Student record could not be created."} Account cleanup failed; contact support.` }, { status: 500 });
    }
    return NextResponse.json({ error: studentError?.message ?? "Student record could not be created." }, { status: 409 });
  }

  const { error: profileError } = await service.from("profiles").insert({
    id: authData.user.id,
    role: "student",
    school_id: admission.school_id,
    student_id: student.id,
    must_change_password: false,
    active: true,
  });
  if (profileError) {
    const studentCleanup = await service.from("students").delete().eq("id", student.id);
    const authCleanup = await service.auth.admin.deleteUser(authData.user.id);
    if (studentCleanup.error || authCleanup.error) {
      return NextResponse.json({ error: `${profileError.message} Account cleanup failed; contact support.` }, { status: 500 });
    }
    return NextResponse.json({ error: profileError.message }, { status: 409 });
  }

  let recordedPaymentId: string | null = null;
  if (admissionPayment) {
    const storedMethod = admissionPayment.method === "cash"
      ? "cash"
      : ["bank", "upi", "card"].includes(admissionPayment.method)
        ? admissionPayment.method
        : "upi";
    const { data: recordedPayment, error: recordedPaymentError } = await service.from("payments").insert({
      student_id: student.id,
      school_id: admission.school_id,
      amount: admissionPayment.amount,
      payment_type: "admission",
      method: storedMethod,
      reference_number: admissionPayment.reference_number,
      status: "approved",
      submitted_by: actor.id,
      reviewed_by: actor.id,
      reviewed_at: new Date().toISOString(),
      review_note: admissionPayment.review_note,
    }).select("id").single();
    if (recordedPaymentError || !recordedPayment) {
      const studentCleanup = await service.from("students").delete().eq("id", student.id);
      const authCleanup = await service.auth.admin.deleteUser(authData.user.id);
      if (studentCleanup.error || authCleanup.error) {
        return NextResponse.json({ error: `${recordedPaymentError?.message ?? "Admission payment could not be recorded."} Account cleanup failed; contact support.` }, { status: 500 });
      }
      return NextResponse.json({ error: recordedPaymentError?.message ?? "Admission payment could not be recorded." }, { status: 500 });
    }
    recordedPaymentId = recordedPayment.id;

    const { error: linkPaymentError } = await service.from("admission_payments")
      .update({ payment_id: recordedPayment.id })
      .eq("id", admissionPayment.id)
      .is("payment_id", null);
    if (linkPaymentError) {
      const paymentCleanup = await service.from("payments").delete().eq("id", recordedPayment.id);
      const studentCleanup = await service.from("students").delete().eq("id", student.id);
      const authCleanup = await service.auth.admin.deleteUser(authData.user.id);
      if (paymentCleanup.error || studentCleanup.error || authCleanup.error) {
        return NextResponse.json({ error: `${linkPaymentError.message} Account cleanup failed; contact support.` }, { status: 500 });
      }
      return NextResponse.json({ error: linkPaymentError.message }, { status: 409 });
    }
  }

  const { data: decision, error: decisionError } = await service
    .from("admissions")
    .update({
      status: "approved",
      decided_by: actor.id,
      decided_at: new Date().toISOString(),
    })
    .eq("id", admission.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (decisionError || !decision) {
    const paymentUnlink = recordedPaymentId
      ? await service.from("admission_payments").update({ payment_id: null }).eq("id", admissionPayment?.id ?? "").eq("payment_id", recordedPaymentId)
      : { error: null };
    const paymentCleanup = recordedPaymentId
      ? await service.from("payments").delete().eq("id", recordedPaymentId)
      : { error: null };
    const studentCleanup = await service.from("students").delete().eq("id", student.id);
    const authCleanup = await service.auth.admin.deleteUser(authData.user.id);
    if (paymentUnlink.error || paymentCleanup.error || studentCleanup.error || authCleanup.error) {
      return NextResponse.json({ error: `${decisionError?.message ?? "Application was processed concurrently."} Account cleanup failed; contact support.` }, { status: 500 });
    }
    return NextResponse.json({ error: decisionError?.message ?? "Application was processed concurrently. Reload and verify its status." }, { status: 409 });
  }

  return NextResponse.json({
    studentCode,
    className: classSection.class_name,
    section: classSection.section_name,
    message: "Admission confirmed and student account created. Give the student their ID; they can sign in with their registered date of birth.",
  });
}
