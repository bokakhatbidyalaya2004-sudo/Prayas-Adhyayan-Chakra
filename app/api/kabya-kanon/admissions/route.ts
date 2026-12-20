import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { KABYA_KANON_CLASS_OPTIONS } from "@/lib/kabya-kanon-classes";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const KABYA_KANON_WING_ID = "prayas-kabya-kanon";

export async function GET() {
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Applications are not configured." }, { status: 503 });

  const { data: wing, error } = await service.from("wings")
    .select("id")
    .eq("id", KABYA_KANON_WING_ID)
    .eq("kind", "program")
    .eq("active", true)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!wing) return NextResponse.json({ error: "Kabya Kanon applications are currently unavailable." }, { status: 503 });
  return NextResponse.json({ classes: KABYA_KANON_CLASS_OPTIONS }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid application form." }, { status: 400 });
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Invalid application form." }, { status: 400 });
  }

  const body = parsed as Record<string, unknown>;
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const dateOfBirth = typeof body.dateOfBirth === "string" ? body.dateOfBirth.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.replace(/\D/g, "") : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const className = typeof body.className === "string" ? body.className.trim() : "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)
    ? new Date(`${dateOfBirth}T00:00:00.000Z`)
    : null;

  if (fullName.length < 2 || fullName.length > 120) {
    return NextResponse.json({ error: "Enter a full name between 2 and 120 characters." }, { status: 400 });
  }
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateOfBirth || date.getTime() > Date.now()) {
    return NextResponse.json({ error: "Enter a valid date of birth." }, { status: 400 });
  }
  if (!/^\d{10,15}$/.test(phone)) return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (!KABYA_KANON_CLASS_OPTIONS.includes(className)) {
    return NextResponse.json({ error: "Choose a valid Kabya Kanon course." }, { status: 400 });
  }

  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Applications are not configured. Contact the PACB administrator." }, { status: 503 });
  const pepper = process.env.STUDENT_LOGIN_RATE_LIMIT_SECRET;
  if (!pepper) return NextResponse.json({ error: "Secure application submissions are not configured." }, { status: 503 });

  const forwardedIp = request.headers.get("x-real-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? "unknown";
  const ipHash = createHmac("sha256", pepper).update(forwardedIp).digest("hex");
  const { data: allowed, error: rateLimitError } = await service.rpc("consume_admission_submission_attempt", {
    p_ip_hash: ipHash,
  });
  if (rateLimitError) return NextResponse.json({ error: "Application submissions are temporarily unavailable." }, { status: 503 });
  if (!allowed) return NextResponse.json({ error: "Too many application attempts. Please wait 15 minutes and try again." }, { status: 429 });

  const { data: wing, error: wingError } = await service.from("wings")
    .select("id")
    .eq("id", KABYA_KANON_WING_ID)
    .eq("kind", "program")
    .eq("active", true)
    .maybeSingle();
  if (wingError) return NextResponse.json({ error: wingError.message }, { status: 500 });
  if (!wing) return NextResponse.json({ error: "Kabya Kanon applications are currently unavailable." }, { status: 503 });

  const { data: duplicate, error: duplicateError } = await service.from("admissions")
    .select("id")
    .eq("wing_id", KABYA_KANON_WING_ID)
    .eq("phone", phone)
    .eq("date_of_birth", dateOfBirth)
    .eq("requested_class", className)
    .eq("status", "pending")
    .limit(1)
    .maybeSingle();
  if (duplicateError) return NextResponse.json({ error: duplicateError.message }, { status: 500 });
  if (duplicate) return NextResponse.json({ error: "A pending application already exists for this phone number and course." }, { status: 409 });

  const { data: admission, error: admissionError } = await service.from("admissions")
    .insert({
      school_id: null,
      wing_id: KABYA_KANON_WING_ID,
      applicant_name: fullName,
      date_of_birth: dateOfBirth,
      phone,
      email,
      guardian_name: fullName,
      guardian_phone: phone,
      requested_class: className,
      status: "pending",
    })
    .select("id")
    .single();
  if (admissionError || !admission) {
    return NextResponse.json({ error: admissionError?.message ?? "The application could not be saved." }, { status: 500 });
  }
  return NextResponse.json({
    admissionId: admission.id,
    message: "Application submitted. There is no admission fee; the Kabya Kanon admin will create the student account after approval.",
  }, { status: 201 });
}