import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { isValidCustomerDob, normalizeCustomerPhone } from "@/lib/customer-auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

type CustomerLoginBody = {
  identifier?: unknown;
  dob?: unknown;
};

type CustomerIdentity = {
  user_id: string;
  phone: string;
  email: string | null;
  auth_email: string;
};

function loginFailure() {
  return NextResponse.json(
    { error: "Customer sign-in failed. Check your phone/email and date of birth, then try again." },
    { status: 401 },
  );
}

export async function POST(request: NextRequest) {
  const service = createSupabaseServiceClient();
  const pepper = process.env.STUDENT_LOGIN_RATE_LIMIT_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!service || !pepper || !url || !publicKey) {
    return NextResponse.json(
      { error: "Customer sign-in is not configured. Contact the PACB administrator." },
      { status: 503 },
    );
  }

  let body: CustomerLoginBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Enter valid customer sign-in details." }, { status: 400 });
    }
    body = parsed as CustomerLoginBody;
  } catch {
    return NextResponse.json({ error: "Enter valid customer sign-in details." }, { status: 400 });
  }

  const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
  const dob = typeof body.dob === "string" ? body.dob : "";
  if (!identifier || identifier.length > 254 || !isValidCustomerDob(dob)) {
    return NextResponse.json({ error: "Enter a valid phone/email and date of birth." }, { status: 400 });
  }

  const isEmail = identifier.includes("@");
  const email = isEmail ? identifier.toLowerCase() : null;
  const phone = isEmail ? null : normalizeCustomerPhone(identifier);
  if ((isEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? "")) || (!isEmail && !phone)) {
    return NextResponse.json({ error: "Enter a valid phone number or email address." }, { status: 400 });
  }

  const hash = (value: string) => createHmac("sha256", pepper).update(value).digest("hex");
  const ip = request.headers.get("x-real-ip") ?? "unknown";
  const identifierHash = hash(`customer-login:${email ?? phone}`);
  const { data: allowed, error: rateError } = await service.rpc("consume_student_login_attempt", {
    p_identifier_hash: identifierHash,
    p_ip_hash: hash(`customer-login-ip:${ip}`),
  });
  if (rateError) {
    console.error("Customer login rate limiting is unavailable:", rateError.code);
    return NextResponse.json({ error: "Customer sign-in is temporarily unavailable." }, { status: 503 });
  }
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Wait 15 minutes and try again." },
      { status: 429 },
    );
  }

  let identity: CustomerIdentity | null = null;
  let isLegacyIdentity = false;
  if (email) {
    const { data, error } = await service.from("customer_auth_identities")
      .select("user_id, phone, email, auth_email")
      .eq("email", email)
      .maybeSingle();
    if (error) {
      console.error("Customer email lookup failed:", error.code);
      return NextResponse.json(
        { error: "Customer sign-in is not configured. Apply the customer account migration." },
        { status: 503 },
      );
    }
    identity = data as CustomerIdentity | null;
  } else if (phone) {
    const { data, error } = await service.from("customer_auth_identities")
      .select("user_id, phone, email, auth_email")
      .eq("phone", phone)
      .maybeSingle();
    if (error) {
      console.error("Customer phone lookup failed:", error.code);
      return NextResponse.json(
        { error: "Customer sign-in is not configured. Apply the customer account migration." },
        { status: 503 },
      );
    }
    identity = data as CustomerIdentity | null;

    if (!identity) {
      const { data: legacyUsers, error: legacyError } = await service.rpc(
        "find_legacy_customer_by_phone",
        { p_phone: phone },
      );
      if (legacyError) {
        console.error("Legacy customer lookup failed:", legacyError.code);
        return NextResponse.json(
          { error: "Customer sign-in is not configured. Apply the customer account migration." },
          { status: 503 },
        );
      }
      if (legacyUsers?.length === 1) {
        const legacyUser = legacyUsers[0] as { user_id: string; auth_email: string | null };
        let authEmail = legacyUser.auth_email?.toLowerCase() ?? null;
        if (!authEmail) {
          authEmail = `customer-${legacyUser.user_id}@login.customers.invalid`;
          const { error: updateError } = await service.auth.admin.updateUserById(legacyUser.user_id, {
            email: authEmail,
            email_confirm: true,
          });
          if (updateError) {
            console.error("Legacy customer sign-in migration failed:", updateError.code);
            return NextResponse.json(
              { error: "Customer sign-in could not be migrated. Contact the PACB administrator." },
              { status: 503 },
            );
          }
        }
        identity = {
          user_id: legacyUser.user_id,
          phone,
          email: legacyUser.auth_email ? authEmail : null,
          auth_email: authEmail,
        };
        isLegacyIdentity = true;
      }
    }
  }

  const auth = createClient(url, publicKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: authData, error: authError } = await auth.auth.signInWithPassword({
    email: identity?.auth_email ?? email ?? "",
    password: dob,
  });
  if (authError || !authData.session || !authData.user) return loginFailure();
  if (identity && authData.user.id !== identity.user_id) return loginFailure();

  const { data: profile, error: profileError } = await service.from("profiles")
    .select("role, active")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (profileError) {
    console.error("Customer profile lookup failed:", profileError.code);
    return NextResponse.json({ error: "Customer sign-in is temporarily unavailable." }, { status: 503 });
  }
  if (!profile || !profile.active || profile.role !== "customer") return loginFailure();

  const loginPhone = identity?.phone ?? authData.user.phone;
  if (loginPhone && (isLegacyIdentity || !identity)) {
    const authEmail = identity?.auth_email ?? authData.user.email;
    if (authEmail) {
      const identityEmail = identity?.email
        ?? (authEmail.endsWith("@login.customers.invalid") ? null : authEmail.toLowerCase());
      const { error: identityError } = await service.from("customer_auth_identities").upsert({
        user_id: authData.user.id,
        phone: loginPhone,
        email: identityEmail,
        auth_email: authEmail.toLowerCase(),
      }, { onConflict: "user_id" });
      if (identityError) {
        console.error("Customer identity mapping could not be saved:", identityError.code);
        return NextResponse.json({ error: "Customer sign-in is temporarily unavailable." }, { status: 503 });
      }
    }
  }

  return NextResponse.json({
    accessToken: authData.session.access_token,
    refreshToken: authData.session.refresh_token,
  }, {
    headers: { "Cache-Control": "no-store, private" },
  });
}
