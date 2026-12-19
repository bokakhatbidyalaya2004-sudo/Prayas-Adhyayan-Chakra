import { NextRequest, NextResponse } from "next/server";
import { decryptAadhaar, getAadhaarEncryptionKey } from "@/lib/aadhaar-crypto";
import { getRequestActor } from "@/lib/auth/request-actor";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ admissionId: string }> },
) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (!["superadmin", "school_admin"].includes(actor.role)) {
    return NextResponse.json({ error: "Only school administrators can access an applicant's Aadhaar number." }, { status: 403 });
  }

  const { admissionId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(admissionId)) {
    return NextResponse.json({ error: "The application reference is invalid." }, { status: 400 });
  }

  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Admission records are not configured." }, { status: 503 });
  const { data: admission, error } = await service
    .from("admissions")
    .select("school_id, aadhaar_encrypted")
    .eq("id", admissionId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "The application Aadhaar could not be loaded." }, { status: 500 });
  if (!admission) return NextResponse.json({ error: "The application was not found." }, { status: 404 });
  if (actor.role === "school_admin" && actor.school_id !== admission.school_id) {
    return NextResponse.json({ error: "You cannot access an application for another school." }, { status: 403 });
  }
  if (!admission.aadhaar_encrypted) {
    return NextResponse.json({ error: "The full Aadhaar number is not available for this application." }, { status: 404 });
  }

  const key = getAadhaarEncryptionKey();
  if (!key) return NextResponse.json({ error: "Aadhaar decryption is not configured." }, { status: 503 });

  let aadhaarNumber: string;
  try {
    aadhaarNumber = decryptAadhaar(admission.aadhaar_encrypted, key);
  } catch {
    return NextResponse.json({ error: "The stored Aadhaar number could not be decrypted." }, { status: 500 });
  }
  return NextResponse.json(
    { aadhaarNumber },
    { headers: { "Cache-Control": "no-store, private" } },
  );
}
