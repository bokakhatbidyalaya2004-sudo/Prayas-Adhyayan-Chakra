import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

function failure() {
  return NextResponse.json(
    { error: "The login details could not be verified. Check them and try again." },
    { status: 401 },
  );
}

export async function POST(request: NextRequest) {
  const pepper = process.env.STUDENT_LOGIN_RATE_LIMIT_SECRET;
  const service = createSupabaseServiceClient();
  if (!pepper || !service) {
    return NextResponse.json(
      { error: "Student sign-in is not configured. Contact the PACB administrator." },
      { status: 503 },
    );
  }

  let body: { identifier?: string; dob?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
  if (!identifier || identifier.length > 120) {
    return NextResponse.json({ error: "Enter your student ID or registered phone number." }, { status: 400 });
  }
  const dateOfBirth = typeof body.dob === "string" ? body.dob : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return failure();
  const ip = request.headers.get("x-real-ip") ?? "unknown";
  const hash = (value: string) =>
    createHmac("sha256", pepper).update(value).digest("hex");
  const identifierHash = hash(identifier.toLowerCase());
  const ipHash = hash(ip);
  const { data: allowed, error: rateError } = await service.rpc(
    "consume_student_login_attempt",
    { p_identifier_hash: identifierHash, p_ip_hash: ipHash },
  );
  if (rateError) {
    return NextResponse.json({ error: "Student sign-in is temporarily unavailable." }, { status: 503 });
  }
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Wait 15 minutes and try again." },
      { status: 429 },
    );
  }

  const query = service
    .from("students")
    .select("id, user_id, student_code, phone, date_of_birth, status, auth_email")
    .eq("student_code", identifier)
    .limit(1);
  const { data: students, error: studentError } = await query;
  if (studentError) {
    return NextResponse.json({ error: "Student sign-in is temporarily unavailable." }, { status: 503 });
  }
  let student = students?.[0];
  if (!student) {
    const phoneResult = await service
      .from("students")
      .select("id, user_id, student_code, phone, date_of_birth, status, auth_email")
      .eq("phone", identifier)
      .eq("status", "active")
      .eq("date_of_birth", dateOfBirth)
      .limit(2);
    if (phoneResult.error) {
      return NextResponse.json({ error: "Student sign-in is temporarily unavailable." }, { status: 503 });
    }
    if (phoneResult.data?.length === 1) student = phoneResult.data[0];
  }
  if (!student || student.status !== "active" || !student.user_id || !student.auth_email) {
    return failure();
  }

  const { data: profile, error: profileError } = await service
    .from("profiles")
    .select("role, active, must_change_password")
    .eq("id", student.user_id)
    .maybeSingle();
  if (profileError) {
    return NextResponse.json({ error: "Student sign-in is temporarily unavailable." }, { status: 503 });
  }
  if (!profile || !profile.active || profile.role !== "student") return failure();

  if (student.date_of_birth !== dateOfBirth) {
    return failure();
  }

  if (profile.must_change_password) {
    const { error: updateError } = await service
      .from("profiles")
      .update({ must_change_password: false })
      .eq("id", student.user_id)
      .eq("role", "student")
      .eq("active", true);
    if (updateError) {
      return NextResponse.json({ error: "Student sign-in is temporarily unavailable." }, { status: 503 });
    }
  }

  const { data: linkData, error: linkError } = await service.auth.admin.generateLink({
    type: "magiclink",
    email: student.auth_email,
  });
  const tokenHash = linkData?.properties?.hashed_token;
  if (linkError || !tokenHash) {
    return NextResponse.json({ error: "Could not start secure student sign-in." }, { status: 503 });
  }
  return NextResponse.json({ tokenHash });
}
