import { NextRequest, NextResponse } from "next/server";
import { getRequestActor } from "@/lib/auth/request-actor";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const adminRoles = ["school_admin", "wing_admin", "commerce_admin"];

export async function GET(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (actor.role !== "superadmin") {
    return NextResponse.json({ error: "Only a superadmin can view administrator accounts." }, { status: 403 });
  }
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Account management is not configured." }, { status: 503 });
  const { data, error } = await service
    .from("profiles")
    .select("id, role, school_id, wing_id, active, created_at")
    .in("role", adminRoles)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ admins: data ?? [] });
}

export async function POST(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (actor.role !== "superadmin") {
    return NextResponse.json({ error: "Only a superadmin can create administrator accounts." }, { status: 403 });
  }
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Account provisioning is not configured." }, { status: 503 });

  let body: { email?: string; phone?: string; password?: string; role?: string; schoolId?: string; wingId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const role = body.role;
  if (typeof role !== "string" || !adminRoles.includes(role) || !body.password || body.password.length < 10) {
    return NextResponse.json({ error: "Choose a supported admin role and a password of at least 10 characters." }, { status: 400 });
  }
  if (role === "school_admin" && !body.schoolId) {
    return NextResponse.json({ error: "Choose a school for this admin." }, { status: 400 });
  }
  if (["wing_admin", "commerce_admin"].includes(role) && !body.wingId) {
    return NextResponse.json({ error: "Choose a wing or initiative for this admin." }, { status: 400 });
  }
  const authIdentity = body.email?.trim()
    ? { email: body.email.trim(), email_confirm: true }
    : body.phone?.trim()
      ? { phone: body.phone.trim(), phone_confirm: true }
      : null;
  if (!authIdentity) {
    return NextResponse.json({ error: "Enter an email address or phone number." }, { status: 400 });
  }

  const { data: authData, error: authError } = await service.auth.admin.createUser({
    ...authIdentity,
    password: body.password,
    user_metadata: { account_type: role },
  });
  if (authError || !authData.user) {
    return NextResponse.json({ error: authError?.message ?? "Admin account could not be created." }, { status: 409 });
  }
  const { error: profileError } = await service.from("profiles").insert({
    id: authData.user.id,
    role,
    school_id: role === "school_admin" ? body.schoolId : null,
    wing_id: ["wing_admin", "commerce_admin"].includes(role) ? body.wingId : null,
    active: true,
  });
  if (profileError) {
    const cleanup = await service.auth.admin.deleteUser(authData.user.id);
    if (cleanup.error) {
      return NextResponse.json({ error: `${profileError.message} Account cleanup failed; contact support.` }, { status: 500 });
    }
    return NextResponse.json({ error: profileError.message }, { status: 409 });
  }
  return NextResponse.json({ message: `${role.replace("_", " ")} account created.` });
}

export async function PATCH(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (actor.role !== "superadmin") {
    return NextResponse.json({ error: "Only a superadmin can update administrator accounts." }, { status: 403 });
  }
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Account management is not configured." }, { status: 503 });
  let body: { userId?: string; role?: string; schoolId?: string; wingId?: string; active?: boolean; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!body.userId || body.userId === actor.id) {
    return NextResponse.json({ error: "Choose another administrator account." }, { status: 400 });
  }
  const { data: target, error: targetError } = await service.from("profiles")
    .select("id, role").eq("id", body.userId).in("role", adminRoles).maybeSingle();
  if (targetError) return NextResponse.json({ error: targetError.message }, { status: 500 });
  if (!target) return NextResponse.json({ error: "Administrator account was not found." }, { status: 404 });

  if (body.password !== undefined) {
    if (typeof body.password !== "string" || body.password.length < 10 || body.password.length > 256) {
      return NextResponse.json({ error: "A new password must be between 10 and 256 characters." }, { status: 400 });
    }
    const { error: passwordError } = await service.auth.admin.updateUserById(body.userId, { password: body.password });
    if (passwordError) return NextResponse.json({ error: passwordError.message }, { status: 500 });
  }

  if (body.role !== undefined || typeof body.active === "boolean") {
    if (!adminRoles.includes(body.role ?? target.role)) {
      return NextResponse.json({ error: "Choose a supported administrator role." }, { status: 400 });
    }
    const role = body.role ?? target.role;
    if ((role === "school_admin" && body.schoolId === undefined) ||
        (["wing_admin", "commerce_admin"].includes(role) && body.wingId === undefined)) {
      return NextResponse.json({ error: "The selected admin role requires a school or wing assignment." }, { status: 400 });
    }
    const { error } = await service.from("profiles").update({
      role,
      school_id: role === "school_admin" ? body.schoolId : null,
      wing_id: ["wing_admin", "commerce_admin"].includes(role) ? body.wingId : null,
      ...(typeof body.active === "boolean" ? { active: body.active } : {}),
    }).eq("id", body.userId).in("role", adminRoles);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ message: body.password !== undefined ? "Administrator account updated and password reset." : "Administrator account updated." });
}

export async function DELETE(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (actor.role !== "superadmin") {
    return NextResponse.json({ error: "Only a superadmin can deactivate administrators." }, { status: 403 });
  }
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Account management is not configured." }, { status: 503 });
  const userId = new URL(request.url).searchParams.get("userId");
  if (!userId || userId === actor.id) {
    return NextResponse.json({ error: "Choose another administrator account to deactivate." }, { status: 400 });
  }
  const { error } = await service
    .from("profiles")
    .update({ active: false })
    .eq("id", userId)
    .in("role", adminRoles);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ message: "Administrator account deactivated." });
}
