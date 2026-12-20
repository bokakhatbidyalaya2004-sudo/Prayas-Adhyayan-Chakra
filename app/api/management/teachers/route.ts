import { NextRequest, NextResponse } from "next/server";
import { getRequestActor } from "@/lib/auth/request-actor";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export async function POST(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (!["superadmin", "school_admin"].includes(actor.role)) {
    return NextResponse.json({ error: "Only school administrators can add teachers." }, { status: 403 });
  }
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Account provisioning is not configured." }, { status: 503 });

  let body: {
    employmentType?: "teacher" | "staff";
    fullName?: string;
    phone?: string;
    email?: string;
    password?: string;
    designation?: string;
    schoolId?: string;
    salary?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const schoolId = actor.role === "school_admin" ? actor.school_id : body.schoolId;
  if (!schoolId || !body.fullName?.trim() || !body.phone?.trim() || !body.designation?.trim()) {
    return NextResponse.json({ error: "Enter the person's name, phone, school, and designation." }, { status: 400 });
  }
  if (actor.role === "school_admin" && schoolId !== actor.school_id) {
    return NextResponse.json({ error: "You cannot add a teacher to another school." }, { status: 403 });
  }
  if (actor.role === "superadmin") {
    const { data: school, error: schoolError } = await service
      .from("schools")
      .select("id")
      .eq("id", schoolId)
      .maybeSingle();
    if (schoolError) return NextResponse.json({ error: schoolError.message }, { status: 500 });
    if (!school) return NextResponse.json({ error: "Choose a valid school." }, { status: 400 });
  }

  if (body.employmentType === "staff") {
    const salary = Number(body.salary ?? 0);
    if (!Number.isFinite(salary) || salary < 0) {
      return NextResponse.json({ error: "Salary must be zero or a positive amount." }, { status: 400 });
    }
    const { data: staff, error: staffError } = await service
      .from("staff")
      .insert({
        school_id: schoolId,
        full_name: body.fullName.trim(),
        phone: body.phone.trim(),
        email: body.email?.trim() || null,
        designation: body.designation.trim(),
        employment_type: "staff",
        approval_status: "approved",
        active: true,
      })
      .select("id")
      .single();
    if (staffError || !staff) {
      return NextResponse.json({ error: staffError?.message ?? "Staff record could not be created." }, { status: 409 });
    }
    const { error: compensationError } = await service.from("staff_compensation").insert({
      staff_id: staff.id,
      monthly_salary: salary,
      created_by: actor.id,
    });
    if (compensationError) {
      const { error: cleanupError } = await service.from("staff").delete().eq("id", staff.id);
      return NextResponse.json({
        error: cleanupError
          ? `${compensationError.message} Staff record cleanup failed; contact support.`
          : compensationError.message,
      }, { status: 500 });
    }
    return NextResponse.json({ staffId: staff.id, message: "Staff member added to the assigned school." }, { status: 201 });
  }

  if (!body.password || body.password.length < 10) {
    return NextResponse.json({ error: "Teacher password must be at least 10 characters." }, { status: 400 });
  }
  if (!body.email?.trim() || !body.email.includes("@")) {
    return NextResponse.json({ error: "Enter a valid teacher email so they can sign in if phone login is disabled." }, { status: 400 });
  }

  const { data: authData, error: authError } = await service.auth.admin.createUser({
    phone: body.phone.trim(),
    phone_confirm: true,
    email: body.email.trim(),
    email_confirm: true,
    password: body.password,
    user_metadata: { account_type: "teacher", school_id: schoolId },
  });
  if (authError || !authData.user) {
    return NextResponse.json({ error: authError?.message ?? "Teacher account could not be created." }, { status: 409 });
  }

  const { data: staff, error: staffError } = await service
    .from("staff")
    .insert({
      user_id: authData.user.id,
      school_id: schoolId,
      full_name: body.fullName.trim(),
      phone: body.phone.trim(),
      email: body.email?.trim() || null,
      designation: body.designation.trim(),
      employment_type: "teacher",
      approval_status: "approved",
      active: true,
    })
    .select("id")
    .single();
  if (staffError || !staff) {
    const cleanup = await service.auth.admin.deleteUser(authData.user.id);
    if (cleanup.error) {
      return NextResponse.json({ error: `${staffError?.message ?? "Teacher record could not be created."} Account cleanup failed; contact support.` }, { status: 500 });
    }
    return NextResponse.json({ error: staffError?.message ?? "Teacher record could not be created." }, { status: 409 });
  }

  const salary = Number(body.salary ?? 0);
  if (!Number.isFinite(salary) || salary < 0) {
    const staffCleanup = await service.from("staff").delete().eq("id", staff.id);
    const authCleanup = await service.auth.admin.deleteUser(authData.user.id);
    if (staffCleanup.error || authCleanup.error) {
      return NextResponse.json({ error: "Salary was invalid and account cleanup failed; contact support." }, { status: 500 });
    }
    return NextResponse.json({ error: "Salary must be zero or a positive amount." }, { status: 400 });
  }
  const { error: compensationError } = await service.from("staff_compensation").insert({
    staff_id: staff.id,
    monthly_salary: salary,
  });
  if (compensationError) {
    const staffCleanup = await service.from("staff").delete().eq("id", staff.id);
    const authCleanup = await service.auth.admin.deleteUser(authData.user.id);
    if (staffCleanup.error || authCleanup.error) {
      return NextResponse.json({ error: `${compensationError.message} Account cleanup failed; contact support.` }, { status: 500 });
    }
    return NextResponse.json({ error: compensationError.message }, { status: 409 });
  }

  const { error: profileError } = await service.from("profiles").insert({
    id: authData.user.id,
    role: "teacher",
    school_id: schoolId,
    staff_id: staff.id,
    active: true,
  });
  if (profileError) {
    const salaryCleanup = await service.from("staff_compensation").delete().eq("staff_id", staff.id);
    const staffCleanup = await service.from("staff").delete().eq("id", staff.id);
    const authCleanup = await service.auth.admin.deleteUser(authData.user.id);
    if (salaryCleanup.error || staffCleanup.error || authCleanup.error) {
      return NextResponse.json({ error: `${profileError.message} Account cleanup failed; contact support.` }, { status: 500 });
    }
    return NextResponse.json({ error: profileError.message }, { status: 409 });
  }

  return NextResponse.json({
    staffId: staff.id,
    message: "Teacher account created and enabled.",
  });
}

export async function PATCH(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (!["superadmin", "school_admin"].includes(actor.role)) {
    return NextResponse.json({ error: "Only school administrators can manage teacher accounts." }, { status: 403 });
  }
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Account provisioning is not configured." }, { status: 503 });

  let body: {
    action?: "decision" | "update";
    staffId?: string;
    decision?: "approved" | "declined";
    fullName?: string;
    phone?: string;
    email?: string;
    designation?: string;
    salary?: number;
    password?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!body.staffId) {
    return NextResponse.json({ error: "Choose a teacher account." }, { status: 400 });
  }
  if (body.action === "update") {
    const salary = Number(body.salary);
    if (!body.fullName?.trim() || !body.phone?.trim() || !body.designation?.trim() || !Number.isFinite(salary) || salary < 0) {
      return NextResponse.json({ error: "Enter the person's name, phone, designation, and a valid salary." }, { status: 400 });
    }
    let updateQuery = service.from("staff")
      .select("id, user_id, school_id, employment_type, phone")
      .eq("id", body.staffId);
    if (actor.role === "school_admin") updateQuery = updateQuery.eq("school_id", actor.school_id);
    const { data: person, error: lookupError } = await updateQuery.maybeSingle();
    if (lookupError) return NextResponse.json({ error: lookupError.message }, { status: 500 });
    if (!person) return NextResponse.json({ error: "Person not found in your school." }, { status: 404 });

    if (person.employment_type === "teacher") {
      if (!person.user_id) return NextResponse.json({ error: "Teacher account is not linked to an active user." }, { status: 409 });
      if (!body.email?.trim() || !body.email.includes("@")) {
        return NextResponse.json({ error: "Enter a valid teacher email to keep email sign-in available." }, { status: 400 });
      }
      if (body.password && body.password.length < 10) {
        return NextResponse.json({ error: "A new teacher password must be at least 10 characters." }, { status: 400 });
      }
      if (body.password) {
        const { error: passwordError } = await service.auth.admin.updateUserById(person.user_id, { password: body.password });
        if (passwordError) return NextResponse.json({ error: passwordError.message }, { status: 500 });
      }
      const authUpdate: { phone?: string; phone_confirm?: boolean; email?: string; email_confirm?: boolean } = {
        email: body.email.trim(),
        email_confirm: true,
        ...(body.phone.trim() !== person.phone
          ? { phone: body.phone.trim(), phone_confirm: true }
          : {}),
      };
      const { error: authIdentityError } = await service.auth.admin.updateUserById(person.user_id, authUpdate);
      if (authIdentityError) return NextResponse.json({ error: authIdentityError.message }, { status: 500 });
    }

    const { error: updateError } = await service.from("staff").update({
      full_name: body.fullName.trim(),
      phone: body.phone.trim(),
      email: body.email?.trim() || null,
      designation: body.designation.trim(),
    }).eq("id", person.id);
    if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });
    const { error: salaryError } = await service.from("staff_compensation").upsert({
      staff_id: person.id,
      monthly_salary: salary,
      effective_from: new Date().toISOString().slice(0, 10),
    }, { onConflict: "staff_id,effective_from" });
    if (salaryError) return NextResponse.json({ error: salaryError.message }, { status: 500 });
    return NextResponse.json({
      message: person.employment_type === "teacher"
        ? "Teacher account and salary record updated."
        : "Staff record and salary updated.",
    });
  }

  if (!["approved", "declined"].includes(body.decision ?? "")) {
    return NextResponse.json({ error: "Choose an approval decision." }, { status: 400 });
  }
  let decisionQuery = service
    .from("staff")
    .select("id, user_id, school_id, approval_status")
    .eq("id", body.staffId)
    .eq("employment_type", "teacher");
  if (actor.role === "school_admin") {
    if (!actor.school_id) return NextResponse.json({ error: "Your account has no assigned school." }, { status: 403 });
    decisionQuery = decisionQuery.eq("school_id", actor.school_id);
  }
  const { data: staff, error: staffError } = await decisionQuery.maybeSingle();
  if (staffError) return NextResponse.json({ error: staffError.message }, { status: 500 });
  if (!staff?.user_id || staff.approval_status !== "pending") {
    return NextResponse.json({ error: "This teacher is not awaiting approval." }, { status: 409 });
  }

  const approved = body.decision === "approved";
  const { error: updateError } = await service
    .from("staff")
    .update({ approval_status: body.decision, active: approved })
    .eq("id", staff.id)
    .eq("approval_status", "pending");
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });

  const { error: profileError } = await service
    .from("profiles")
    .update({ active: approved })
    .eq("id", staff.user_id)
    .eq("role", "teacher");
  if (profileError) return NextResponse.json({ error: profileError.message }, { status: 500 });

  return NextResponse.json({ message: approved ? "Teacher approved; account access is now active." : "Teacher application declined." });
}

export async function DELETE(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (!["superadmin", "school_admin"].includes(actor.role)) {
    return NextResponse.json({ error: "Only school administrators can deactivate teachers and staff." }, { status: 403 });
  }
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Account management is not configured." }, { status: 503 });
  const staffId = new URL(request.url).searchParams.get("staffId");
  if (!staffId) return NextResponse.json({ error: "A teacher or staff record is required." }, { status: 400 });

  let query = service.from("staff").select("id, school_id, user_id").eq("id", staffId);
  if (actor.role === "school_admin") query = query.eq("school_id", actor.school_id);
  const { data: staff, error: staffError } = await query.maybeSingle();
  if (staffError) return NextResponse.json({ error: staffError.message }, { status: 500 });
  if (!staff) return NextResponse.json({ error: "Person not found in your school." }, { status: 404 });

  const { error: staffUpdateError } = await service.from("staff").update({ active: false }).eq("id", staff.id);
  if (staffUpdateError) return NextResponse.json({ error: staffUpdateError.message }, { status: 500 });
  if (staff.user_id) {
    const { error: profileError } = await service.from("profiles").update({ active: false }).eq("id", staff.user_id);
    if (profileError) return NextResponse.json({ error: profileError.message }, { status: 500 });
  }
  return NextResponse.json({ message: "Account deactivated. Historical records were retained." });
}
