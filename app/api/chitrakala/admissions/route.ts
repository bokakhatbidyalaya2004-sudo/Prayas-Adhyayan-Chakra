import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const CHITRAKALA_WING_ID = "bokakhat-chitrakala-bidyalay";

type AdmissionFee = {
  id: string;
  fee_name: string;
  amount: number;
  academic_year: string;
  class_name: string | null;
};

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime())
    && date.toISOString().slice(0, 10) === value
    && date.getTime() <= Date.now();
}

async function getActiveAdmissionFees(service: NonNullable<ReturnType<typeof createSupabaseServiceClient>>) {
  const { data, error } = await service
    .from("fee_structures")
    .select("id, fee_name, amount, academic_year, class_name")
    .eq("wing_id", CHITRAKALA_WING_ID)
    .eq("fee_type", "admission")
    .eq("active", true)
    .order("academic_year", { ascending: false })
    .order("id", { ascending: false });
  if (error) return { fees: null, error };

  const latestFees = new Map<string, AdmissionFee>();
  for (const row of (data ?? []) as AdmissionFee[]) {
    if (!row.class_name || Number(row.amount) <= 0 || latestFees.has(row.class_name)) continue;
    latestFees.set(row.class_name, row);
  }
  return { fees: Array.from(latestFees.values()), error: null };
}

export async function GET() {
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Admission fees are not configured." }, { status: 503 });

  const { data: wing, error: wingError } = await service
    .from("wings")
    .select("id")
    .eq("id", CHITRAKALA_WING_ID)
    .eq("kind", "program")
    .eq("active", true)
    .maybeSingle();
  if (wingError) return NextResponse.json({ error: wingError.message }, { status: 500 });
  if (!wing) return NextResponse.json({ error: "Chitrakala admissions are currently unavailable." }, { status: 503 });

  const { fees, error } = await getActiveAdmissionFees(service);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({
    fees: (fees ?? []).map((fee) => ({
      className: fee.class_name,
      feeName: fee.fee_name,
      amount: Number(fee.amount),
      academicYear: fee.academic_year,
    })),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid admission form." }, { status: 400 });
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Invalid admission form." }, { status: 400 });
  }
  const body = parsed as Record<string, unknown>;
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const dateOfBirth = typeof body.dateOfBirth === "string" ? body.dateOfBirth.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.replace(/\D/g, "") : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const className = typeof body.className === "string" ? body.className.trim() : "";

  if (fullName.length < 2 || fullName.length > 120) {
    return NextResponse.json({ error: "Enter a full name between 2 and 120 characters." }, { status: 400 });
  }
  if (!validDate(dateOfBirth)) return NextResponse.json({ error: "Enter a valid date of birth." }, { status: 400 });
  if (!/^\d{10,15}$/.test(phone)) return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (!className || className.length > 80 || body.confirmCashPayment !== true) {
    return NextResponse.json({ error: "Choose a course and confirm the cash-payment submission." }, { status: 400 });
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
  if (rateLimitError) return NextResponse.json({ error: "Admission submissions are temporarily unavailable." }, { status: 503 });
  if (!allowed) {
    return NextResponse.json({ error: "Too many application attempts. Please wait 15 minutes and try again." }, { status: 429 });
  }

  const { data: wing, error: wingError } = await service
    .from("wings")
    .select("id")
    .eq("id", CHITRAKALA_WING_ID)
    .eq("kind", "program")
    .eq("active", true)
    .maybeSingle();
  if (wingError) return NextResponse.json({ error: wingError.message }, { status: 500 });
  if (!wing) return NextResponse.json({ error: "Chitrakala admissions are currently unavailable." }, { status: 503 });

  const { fees, error: feeError } = await getActiveAdmissionFees(service);
  if (feeError) return NextResponse.json({ error: feeError.message }, { status: 500 });
  const fee = fees?.find((item) => item.class_name === className);
  if (!fee) return NextResponse.json({ error: "No active admission fee is configured for that course." }, { status: 400 });

  const { data: duplicate, error: duplicateError } = await service
    .from("admissions")
    .select("id")
    .eq("wing_id", CHITRAKALA_WING_ID)
    .eq("phone", phone)
    .eq("date_of_birth", dateOfBirth)
    .eq("requested_class", className)
    .eq("status", "pending")
    .limit(1)
    .maybeSingle();
  if (duplicateError) return NextResponse.json({ error: duplicateError.message }, { status: 500 });
  if (duplicate) {
    return NextResponse.json({ error: "A pending application already exists for this phone number and course." }, { status: 409 });
  }

  const { data: admission, error: admissionError } = await service
    .from("admissions")
    .insert({
      school_id: null,
      wing_id: CHITRAKALA_WING_ID,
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

  const { error: paymentError } = await service.from("admission_payments").insert({
    admission_id: admission.id,
    school_id: null,
    wing_id: CHITRAKALA_WING_ID,
    fee_structure_id: fee.id,
    amount: Number(fee.amount),
    method: "cash",
    status: "pending",
  });
  if (paymentError) {
    const { error: cleanupError } = await service.from("admissions").delete().eq("id", admission.id);
    return NextResponse.json({
      error: cleanupError
        ? `Payment details could not be saved (${paymentError.message}); application cleanup also failed (${cleanupError.message}). Contact the PACB administrator.`
        : `Payment details could not be saved: ${paymentError.message}`,
    }, { status: 500 });
  }

  return NextResponse.json({
    admissionId: admission.id,
    message: "Application and cash admission-fee submission received. Chitrakala admin will verify the payment; the student account is created after approval.",
  }, { status: 201 });
}
