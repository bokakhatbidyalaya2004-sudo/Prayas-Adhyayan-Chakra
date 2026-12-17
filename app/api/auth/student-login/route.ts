import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

function failure() {
  return NextResponse.json(
    { error: "The login details could not be verified. Check them and try again." },
    { status: 401 },
  );
}

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || process.env.SUPABASE_PUBLISHABLE_KEY;
  const pepper = process.env.STUDENT_LOGIN_RATE_LIMIT_SECRET;
  const service = createSupabaseServiceClient();
  if (!url || !anonKey || !pepper || !service) {
    return NextResponse.json(
      { error: "Student sign-in is not configured. Contact the PACB administrator." },
      { status: 503 },
    );
  }

  let body: { identifier?: string; dob?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const identifier = body.identifier?.trim();
  if (!identifier || identifier.length > 120) {
    return NextResponse.json({ error: "Enter your student ID or registered phone number." }, { status: 400 });
  }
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

  if (profile.must_change_password) {
    if (!body.dob || !/^\d{4}-\d{2}-\d{2}$/.test(body.dob) || student.date_of_birth !== body.dob) {
      return failure();
    }
    const { data: linkData, error: linkError } = await service.auth.admin.generateLink({
      type: "magiclink",
      email: student.auth_email,
    });
    const tokenHash = linkData?.properties?.hashed_token;
    if (linkError || !tokenHash) {
      return NextResponse.json({ error: "Could not start secure student sign-in." }, { status: 503 });
    }
    return NextResponse.json({ mode: "initial", tokenHash });
  }

  if (!body.password || body.password.length > 256) return failure();
  const authClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: sessionData, error: signInError } = await authClient.auth.signInWithPassword({
    email: student.auth_email,
    password: body.password,
  });
  if (signInError || !sessionData.session) return failure();
  return NextResponse.json({ mode: "password", session: sessionData.session });
}
