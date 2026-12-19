import { randomBytes, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getRequestActor, type RequestActor } from "@/lib/auth/request-actor";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const CHITRAKALA_WING_ID = "bokakhat-chitrakala-bidyalay";

function canManage(actor: RequestActor): boolean {
  return actor.role === "superadmin"
    || (actor.role === "wing_admin" && actor.wing_id === CHITRAKALA_WING_ID);
}

async function authorize(request: NextRequest) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return { response: NextResponse.json({ error }, { status }), actor: null, service: null };
  if (!canManage(actor)) {
    return {
      response: NextResponse.json({ error: "You cannot manage Chitrakala admissions." }, { status: 403 }),
      actor: null,
      service: null,
    };
  }
  const service = createSupabaseServiceClient();
  if (!service) {
    return {
      response: NextResponse.json({ error: "Admission management is not configured." }, { status: 503 }),
      actor: null,
      service: null,
    };
  }
  return { response: null, actor, service };
}

export async function GET(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service) return access.response;

  const { data: admissions, error: admissionsError } = await access.service
    .from("admissions")
    .select("id, applicant_name, date_of_birth, phone, email, requested_class, status, created_at")
    .eq("wing_id", CHITRAKALA_WING_ID)
    .order("created_at", { ascending: false });
  if (admissionsError) return NextResponse.json({ error: admissionsError.message }, { status: 500 });

  const admissionIds = (admissions ?? []).map((admission) => admission.id);
  if (!admissionIds.length) return NextResponse.json({ admissions: [] }, { headers: { "Cache-Control": "no-store" } });

  const [paymentsResult, studentsResult] = await Promise.all([
    access.service
      .from("admission_payments")
      .select("admission_id, amount, method, status, created_at")
      .eq("wing_id", CHITRAKALA_WING_ID)
      .in("admission_id", admissionIds),
    access.service
      .from("students")
      .select("admission_id, student_code")
      .in("admission_id", admissionIds),
  ]);
  if (paymentsResult.error) return NextResponse.json({ error: paymentsResult.error.message }, { status: 500 });
  if (studentsResult.error) return NextResponse.json({ error: studentsResult.error.message }, { status: 500 });

  const paymentByAdmission = new Map((paymentsResult.data ?? []).map((payment) => [payment.admission_id, payment]));
  const studentCodeByAdmission = new Map((studentsResult.data ?? []).map((student) => [student.admission_id, student.student_code]));
  return NextResponse.json({
    admissions: (admissions ?? []).map((admission) => ({
      ...admission,
      payment: paymentByAdmission.get(admission.id) ?? null,
      studentCode: studentCodeByAdmission.get(admission.id) ?? null,
    })),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service || !access.actor) return access.response;

  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid admission review request." }, { status: 400 });
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Invalid admission review request." }, { status: 400 });
  }
  const body = parsed as Record<string, unknown>;
  const admissionId = typeof body.admissionId === "string" ? body.admissionId : "";
  const decision = body.decision;
  if (!admissionId || !["approved", "declined"].includes(String(decision))) {
    return NextResponse.json({ error: "Choose an application and a valid decision." }, { status: 400 });
  }

  const { data: admission, error: admissionError } = await access.service
    .from("admissions")
    .select("id, applicant_name, date_of_birth, phone, requested_class, status, wing_id")
    .eq("id", admissionId)
    .eq("wing_id", CHITRAKALA_WING_ID)
    .maybeSingle();
  if (admissionError) return NextResponse.json({ error: admissionError.message }, { status: 500 });
  if (!admission || admission.status !== "pending") {
    return NextResponse.json({ error: "This application is no longer pending." }, { status: 409 });
  }

  const { data: admissionPayment, error: paymentLookupError } = await access.service
    .from("admission_payments")
    .select("id, amount, method, status, payment_id")
    .eq("admission_id", admission.id)
    .eq("wing_id", CHITRAKALA_WING_ID)
    .maybeSingle();
  if (paymentLookupError) return NextResponse.json({ error: paymentLookupError.message }, { status: 500 });
  if (!admissionPayment || admissionPayment.status !== "pending" || admissionPayment.payment_id) {
    return NextResponse.json({ error: "A pending, unreviewed admission-fee submission was not found." }, { status: 409 });
  }

  if (decision === "declined") {
    const reviewedAt = new Date().toISOString();
    const { data: declinedPayment, error: declinePaymentError } = await access.service
      .from("admission_payments")
      .update({ status: "declined", reviewed_by: access.actor.id, reviewed_at: reviewedAt })
      .eq("id", admissionPayment.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (declinePaymentError || !declinedPayment) {
      return NextResponse.json({ error: declinePaymentError?.message ?? "The fee submission was processed concurrently." }, { status: 409 });
    }
    const { data: declinedAdmission, error: declineAdmissionError } = await access.service
      .from("admissions")
      .update({ status: "declined", decided_by: access.actor.id, decided_at: reviewedAt })
      .eq("id", admission.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (declineAdmissionError || !declinedAdmission) {
      const { error: restoreError } = await access.service
        .from("admission_payments")
        .update({ status: "pending", reviewed_by: null, reviewed_at: null })
        .eq("id", admissionPayment.id)
        .eq("status", "declined");
      return NextResponse.json({
        error: restoreError
          ? `Could not decline the application (${declineAdmissionError?.message ?? "application was processed concurrently"}); payment status rollback failed (${restoreError.message}).`
          : declineAdmissionError?.message ?? "The application was processed concurrently.",
      }, { status: 409 });
    }
    return NextResponse.json({ message: "Admission-fee submission and application declined." });
  }

  const authEmail = `student-${randomUUID()}@students.pacb.invalid`;
  const studentCode = `PAC-CKB-${randomBytes(3).toString("hex").toUpperCase()}`;
  const { data: authData, error: authError } = await access.service.auth.admin.createUser({
    email: authEmail,
    email_confirm: true,
    user_metadata: { account_type: "student", student_code: studentCode },
  });
  if (authError || !authData.user) {
    return NextResponse.json({ error: authError?.message ?? "Student account could not be created." }, { status: 500 });
  }

  let studentId: string | null = null;
  let paymentId: string | null = null;
  let enrollmentId: string | null = null;
  let admissionPaymentUpdated = false;
  const rollbackProvisioning = async () => {
    const errors: string[] = [];
    if (admissionPaymentUpdated) {
      const { error } = await access.service.from("admission_payments")
        .update({ status: "pending", payment_id: null, reviewed_by: null, reviewed_at: null })
        .eq("id", admissionPayment.id);
      if (error) errors.push(`admission payment: ${error.message}`);
    }
    if (paymentId) {
      const { error } = await access.service.from("payments").delete().eq("id", paymentId);
      if (error) errors.push(`payment: ${error.message}`);
    }
    if (enrollmentId) {
      const { error } = await access.service.from("wing_enrollments").delete().eq("id", enrollmentId);
      if (error) errors.push(`enrollment: ${error.message}`);
    }
    if (studentId) {
      const { error } = await access.service.from("students").delete().eq("id", studentId);
      if (error) errors.push(`student: ${error.message}`);
    }
    const { error: authCleanupError } = await access.service.auth.admin.deleteUser(authData.user.id);
    if (authCleanupError) errors.push(`auth account: ${authCleanupError.message}`);
    return errors;
  };
  const failProvisioning = async (message: string, status = 500) => {
    const rollbackErrors = await rollbackProvisioning();
    return NextResponse.json({
      error: rollbackErrors.length
        ? `${message} Cleanup also failed (${rollbackErrors.join("; ")}). Contact the PACB administrator.`
        : message,
    }, { status });
  };

  const { data: student, error: studentError } = await access.service.from("students")
    .insert({
      user_id: authData.user.id,
      admission_id: admission.id,
      auth_email: authEmail,
      student_code: studentCode,
      full_name: admission.applicant_name,
      phone: admission.phone,
      date_of_birth: admission.date_of_birth,
      guardian_name: admission.applicant_name,
      guardian_phone: admission.phone,
      school_id: null,
      wing_id: CHITRAKALA_WING_ID,
      class_section_id: null,
      class_name: admission.requested_class,
      roll_number: studentCode,
    })
    .select("id")
    .single();
  if (studentError || !student) {
    return failProvisioning(studentError?.message ?? "Student record could not be created.", 409);
  }
  studentId = student.id;

  const { error: profileError } = await access.service.from("profiles").insert({
    id: authData.user.id,
    role: "student",
    school_id: null,
    wing_id: CHITRAKALA_WING_ID,
    student_id: student.id,
    must_change_password: false,
    active: true,
  });
  if (profileError) return failProvisioning(profileError.message, 409);

  const { data: enrollment, error: enrollmentError } = await access.service.from("wing_enrollments")
    .insert({ wing_id: CHITRAKALA_WING_ID, student_id: student.id, status: "active" })
    .select("id")
    .single();
  if (enrollmentError || !enrollment) {
    return failProvisioning(enrollmentError?.message ?? "Program enrollment could not be created.", 409);
  }
  enrollmentId = enrollment.id;

  const { data: recordedPayment, error: recordedPaymentError } = await access.service.from("payments")
    .insert({
      student_id: student.id,
      school_id: null,
      wing_id: CHITRAKALA_WING_ID,
      amount: admissionPayment.amount,
      payment_type: "admission",
      method: "cash",
      status: "approved",
      submitted_by: access.actor.id,
      reviewed_by: access.actor.id,
      reviewed_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (recordedPaymentError || !recordedPayment) {
    return failProvisioning(recordedPaymentError?.message ?? "Admission payment could not be recorded.");
  }
  paymentId = recordedPayment.id;

  const reviewedAt = new Date().toISOString();
  const { data: updatedAdmissionPayment, error: updatePaymentError } = await access.service
    .from("admission_payments")
    .update({
      status: "approved",
      payment_id: recordedPayment.id,
      reviewed_by: access.actor.id,
      reviewed_at: reviewedAt,
    })
    .eq("id", admissionPayment.id)
    .eq("status", "pending")
    .is("payment_id", null)
    .select("id")
    .maybeSingle();
  if (updatePaymentError || !updatedAdmissionPayment) {
    return failProvisioning(updatePaymentError?.message ?? "The fee submission was processed concurrently.", 409);
  }
  admissionPaymentUpdated = true;

  const { data: approvedAdmission, error: approveAdmissionError } = await access.service
    .from("admissions")
    .update({ status: "approved", decided_by: access.actor.id, decided_at: reviewedAt })
    .eq("id", admission.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (approveAdmissionError || !approvedAdmission) {
    return failProvisioning(approveAdmissionError?.message ?? "The application was processed concurrently.", 409);
  }

  return NextResponse.json({
    studentCode,
    message: `Admission payment approved and student account created. Student ID: ${studentCode}. Sign in using this ID and the student's date of birth.`,
  });
}
