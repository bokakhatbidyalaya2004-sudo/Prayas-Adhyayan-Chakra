import { randomUUID, createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { isValidCustomerDob, normalizeCustomerPhone } from "@/lib/customer-auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

type CustomerSignupBody = {
  fullName?: unknown;
  phone?: unknown;
  email?: unknown;
  dob?: unknown;
};

export async function POST(request: NextRequest) {
  const service = createSupabaseServiceClient();
  const pepper = process.env.STUDENT_LOGIN_RATE_LIMIT_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!service || !pepper || !url || !publicKey) {
    return NextResponse.json(
      { error: "Customer registration is not configured. Contact the PACB administrator." },
      { status: 503 },
    );
  }

  let body: CustomerSignupBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Enter valid customer details." }, { status: 400 });
    }
    body = parsed as CustomerSignupBody;
  } catch {
    return NextResponse.json({ error: "Enter valid customer details." }, { status: 400 });
  }

  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const phone = typeof body.phone === "string" ? normalizeCustomerPhone(body.phone) : null;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const dob = typeof body.dob === "string" ? body.dob : "";
  if (fullName.length < 2 || fullName.length > 120 || !phone || !isValidCustomerDob(dob)) {
    return NextResponse.json({ error: "Enter a name, valid phone number, and valid date of birth." }, { status: 400 });
  }
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return NextResponse.json({ error: "Enter a valid email address or leave it blank." }, { status: 400 });
  }

  const hash = (value: string) => createHmac("sha256", pepper).update(value).digest("hex");
  const ip = request.headers.get("x-real-ip") ?? "unknown";
  const { data: allowed, error: rateError } = await service.rpc("consume_student_login_attempt", {
    p_identifier_hash: hash(`customer-signup:${phone}`),
    p_ip_hash: hash(`customer-signup-ip:${ip}`),
  });
  if (rateError) {
    console.error("Customer registration rate limiting is unavailable:", rateError.code);
    return NextResponse.json({ error: "Customer registration is temporarily unavailable." }, { status: 503 });
  }
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Wait 15 minutes and try again." },
      { status: 429 },
    );
  }

  const { data: existingPhone, error: existingPhoneError } = await service
    .from("customer_auth_identities")
    .select("user_id")
    .eq("phone", phone)
    .maybeSingle();
  if (existingPhoneError) {
    console.error("Customer identity lookup failed:", existingPhoneError.code);
    return NextResponse.json(
      { error: "Customer registration is not configured. Apply the customer account migration." },
      { status: 503 },
    );
  }
  if (existingPhone) {
    return NextResponse.json(
      { error: "An account already exists with these details. Sign in with your phone or email and date of birth." },
      { status: 409 },
    );
  }

  if (email) {
    const { data: existingEmail, error: existingEmailError } = await service
      .from("customer_auth_identities")
      .select("user_id")
      .eq("email", email)
      .maybeSingle();
    if (existingEmailError) {
      console.error("Customer email lookup failed:", existingEmailError.code);
      return NextResponse.json(
        { error: "Customer registration is not configured. Apply the customer account migration." },
        { status: 503 },
      );
    }
    if (existingEmail) {
      return NextResponse.json(
        { error: "An account already exists with these details. Sign in with your phone or email and date of birth." },
        { status: 409 },
      );
    }
  }

  const { data: legacyUsers, error: legacyLookupError } = await service.rpc("find_legacy_customer_by_phone", {
    p_phone: phone,
  });
  if (legacyLookupError) {
    console.error("Legacy customer account lookup failed:", legacyLookupError.code);
    return NextResponse.json(
      { error: "Customer registration is not configured. Apply the customer account migration." },
      { status: 503 },
    );
  }
  if (legacyUsers?.length) {
    return NextResponse.json(
      { error: "An account already exists with this phone number. Sign in with your phone or email and date of birth." },
      { status: 409 },
    );
  }

  const authEmail = `customer-${randomUUID()}@login.customers.invalid`;
  const { data, error } = await service.auth.admin.createUser({
    email: authEmail,
    email_confirm: true,
    password: dob,
    user_metadata: { account_type: "customer", full_name: fullName },
  });
  if (error || !data.user) {
    if (error?.code === "user_already_exists" || error?.code === "email_exists") {
      return NextResponse.json(
        { error: "An account could not be created with those details. Sign in if you already registered." },
        { status: 409 },
      );
    }
    console.error("Customer account creation failed:", error?.code ?? "missing_user");
    return NextResponse.json({ error: "Customer account could not be created. Please try again." }, { status: 500 });
  }

  const { data: profile, error: profileError } = await service.from("profiles")
    .select("id, role, active")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profileError || !profile || profile.role !== "customer" || !profile.active) {
    const { error: cleanupError } = await service.auth.admin.deleteUser(data.user.id);
    if (cleanupError) console.error("Unable to clean up incomplete customer account:", cleanupError.code);
    console.error("Customer profile trigger did not create an active customer profile:", profileError?.code ?? "missing_profile");
    return NextResponse.json(
      { error: "Customer registration is not fully configured. Contact the PACB administrator." },
      { status: 503 },
    );
  }

  const { error: identityError } = await service.from("customer_auth_identities").insert({
    user_id: data.user.id,
    phone,
    email: email || null,
    auth_email: authEmail,
  });
  if (identityError) {
    const { error: cleanupError } = await service.auth.admin.deleteUser(data.user.id);
    if (cleanupError) console.error("Unable to clean up customer account without identity mapping:", cleanupError.code);
    if (identityError.code === "23505") {
      return NextResponse.json(
        { error: "An account already exists with these details. Sign in with your phone or email and date of birth." },
        { status: 409 },
      );
    }
    console.error("Customer identity mapping could not be saved:", identityError.code);
    return NextResponse.json(
      { error: "Customer registration is temporarily unavailable." },
      { status: 503 },
    );
  }

  const auth = createClient(url, publicKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: authData, error: authError } = await auth.auth.signInWithPassword({
    email: authEmail,
    password: dob,
  });
  if (authError || !authData.session || !authData.user || authData.user.id !== data.user.id) {
    const { error: cleanupError } = await service.auth.admin.deleteUser(data.user.id);
    if (cleanupError) console.error("Unable to clean up customer account after automatic sign-in failed:", cleanupError.code);
    console.error("Automatic customer sign-in failed:", authError?.code ?? "missing_session");
    return NextResponse.json(
      { error: "Customer account sign-in could not be completed. Please try again or contact the PACB administrator." },
      { status: 503 },
    );
  }

  return NextResponse.json({
    accessToken: authData.session.access_token,
    refreshToken: authData.session.refresh_token,
  }, {
    status: 201,
    headers: { "Cache-Control": "no-store, private" },
  });
}
