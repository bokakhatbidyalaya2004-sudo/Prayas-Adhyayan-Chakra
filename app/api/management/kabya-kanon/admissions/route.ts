import { randomBytes, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getRequestActor, type RequestActor } from "@/lib/auth/request-actor";
import { KABYA_KANON_CLASS_OPTIONS } from "@/lib/kabya-kanon-classes";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const KABYA_KANON_WING_ID = "prayas-kabya-kanon";

function canManage(actor: RequestActor): boolean {
  return actor.role === "superadmin"
    || (actor.role === "wing_admin" && actor.wing_id === KABYA_KANON_WING_ID);
}

async function authorize(request: NextRequest) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return { response: NextResponse.json({ error }, { status }), actor: null, service: null };
  if (!canManage(actor)) {
    return {
      response: NextResponse.json({ error: "You cannot manage Kabya Kanon." }, { status: 403 }),
      actor: null,
      service: null,
    };
  }
  const service = createSupabaseServiceClient();
  if (!service) {
    return {
      response: NextResponse.json({ error: "Kabya Kanon management is not configured." }, { status: 503 }),
      actor: null,
      service: null,
    };
  }
  return { response: null, actor, service };
}

export async function GET(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service) return access.response;

  const { data: admissions, error } = await access.service.from("admissions")
    .select("id, wing_id, applicant_name, date_of_birth, phone, email, requested_class, status, created_at")
    .eq("wing_id", KABYA_KANON_WING_ID)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: students, error: studentsError } = await access.service.from("students")
    .select("id, user_id, admission_id, student_code, full_name, phone, date_of_birth, guardian_name, guardian_phone, school_id, wing_id, class_section_id, class_name, instrument, roll_number, admission_year, status, created_at")
    .eq("wing_id", KABYA_KANON_WING_ID)
    .order("full_name")
    .order("id");
  if (studentsError) return NextResponse.json({ error: studentsError.message }, { status: 500 });

  const { data: payments, error: paymentsError } = await access.service.from("payments")
    .select("id, student_id, invoice_id, school_id, wing_id, amount, payment_type, method, reference_number, status, payment_date, submitted_by, created_at")
    .eq("wing_id", KABYA_KANON_WING_ID)
    .order("created_at", { ascending: false });
  if (paymentsError) return NextResponse.json({ error: paymentsError.message }, { status: 500 });

  const { data: feeStructures, error: feeError } = await access.service.from("fee_structures")
    .select("id, school_id, wing_id, class_name, fee_name, fee_type, amount, annual_fee_amount, academic_year, active")
    .eq("wing_id", KABYA_KANON_WING_ID)
    .order("academic_year", { ascending: false })
    .order("id");
  if (feeError) return NextResponse.json({ error: feeError.message }, { status: 500 });

  const { data: expenses, error: expensesError } = await access.service.from("expenses")
    .select("id, school_id, wing_id, description, category, amount, method, expense_date, created_at")
    .eq("wing_id", KABYA_KANON_WING_ID)
    .order("expense_date", { ascending: false });
  if (expensesError) console.error("Unable to load Kabya Kanon expenses:", expensesError);

  const { data: wingEnrollments, error: enrollmentsError } = await access.service.from("wing_enrollments")
    .select("id, wing_id, student_id, status")
    .eq("wing_id", KABYA_KANON_WING_ID);
  if (enrollmentsError) return NextResponse.json({ error: enrollmentsError.message }, { status: 500 });

  return NextResponse.json({
    admissions: admissions ?? [],
    students: students ?? [],
    payments: payments ?? [],
    feeStructures: feeStructures ?? [],
    expenses: expenses ?? [],
    ...(expensesError ? { warnings: [`Expenses could not be loaded: ${expensesError.message}`] } : {}),
    wingEnrollments: wingEnrollments ?? [],
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service || !access.actor) return access.response;

  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid application review request." }, { status: 400 });
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Invalid application review request." }, { status: 400 });
  }
  const body = parsed as Record<string, unknown>;
  const admissionId = typeof body.admissionId === "string" ? body.admissionId : "";
  const decision = body.decision;
  if (!admissionId || !["approved", "declined"].includes(String(decision))) {
    return NextResponse.json({ error: "Choose an application and a valid decision." }, { status: 400 });
  }

  const { data: admission, error: admissionError } = await access.service.from("admissions")
    .select("id, applicant_name, date_of_birth, phone, requested_class, status, wing_id")
    .eq("id", admissionId)
    .eq("wing_id", KABYA_KANON_WING_ID)
    .maybeSingle();
  if (admissionError) return NextResponse.json({ error: admissionError.message }, { status: 500 });
  if (!admission || admission.status !== "pending") {
    return NextResponse.json({ error: "This application is no longer pending." }, { status: 409 });
  }
  if (!KABYA_KANON_CLASS_OPTIONS.includes(admission.requested_class ?? "")) {
    return NextResponse.json({ error: "This application does not have a valid course selected." }, { status: 409 });
  }

  const reviewedAt = new Date().toISOString();
  if (decision === "declined") {
    const { data: declined, error: declineError } = await access.service.from("admissions")
      .update({ status: "declined", decided_by: access.actor.id, decided_at: reviewedAt })
      .eq("id", admission.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (declineError || !declined) {
      return NextResponse.json({ error: declineError?.message ?? "The application was processed concurrently." }, { status: 409 });
    }
    return NextResponse.json({ message: "Application declined." });
  }

  const authEmail = `student-${randomUUID()}@students.pacb.invalid`;
  const studentCode = `PAC-PKK-${randomBytes(3).toString("hex").toUpperCase()}`;
  const { data: authData, error: authError } = await access.service.auth.admin.createUser({
    email: authEmail,
    email_confirm: true,
    user_metadata: { account_type: "student", student_code: studentCode },
  });
  if (authError || !authData.user) {
    return NextResponse.json({ error: authError?.message ?? "Student account could not be created." }, { status: 500 });
  }

  let studentId: string | null = null;
  let enrollmentId: string | null = null;
  const rollbackProvisioning = async () => {
    const errors: string[] = [];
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
  const failProvisioning = async (message: string) => {
    const rollbackErrors = await rollbackProvisioning();
    return NextResponse.json({
      error: rollbackErrors.length
        ? `${message} Cleanup also failed (${rollbackErrors.join("; ")}). Contact the PACB administrator.`
        : message,
    }, { status: 500 });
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
      wing_id: KABYA_KANON_WING_ID,
      class_section_id: null,
      class_name: admission.requested_class,
      roll_number: studentCode,
    })
    .select("id")
    .single();
  if (studentError || !student) return failProvisioning(studentError?.message ?? "Student record could not be created.");
  studentId = student.id;

  const { error: profileError } = await access.service.from("profiles").insert({
    id: authData.user.id,
    role: "student",
    school_id: null,
    wing_id: KABYA_KANON_WING_ID,
    student_id: student.id,
    must_change_password: false,
    active: true,
  });
  if (profileError) return failProvisioning(profileError.message);

  const { data: enrollment, error: enrollmentError } = await access.service.from("wing_enrollments")
    .insert({ wing_id: KABYA_KANON_WING_ID, student_id: student.id, status: "active" })
    .select("id")
    .single();
  if (enrollmentError || !enrollment) {
    return failProvisioning(enrollmentError?.message ?? "Program enrollment could not be created.");
  }
  enrollmentId = enrollment.id;

  const { data: approved, error: approveError } = await access.service.from("admissions")
    .update({ status: "approved", decided_by: access.actor.id, decided_at: reviewedAt })
    .eq("id", admission.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (approveError || !approved) {
    return failProvisioning(approveError?.message ?? "The application was processed concurrently.");
  }

  return NextResponse.json({
    studentCode,
    message: `Application approved and student account created. No admission fee was collected. Student ID: ${studentCode}. Sign in using this ID and the student's date of birth.`,
  });
}