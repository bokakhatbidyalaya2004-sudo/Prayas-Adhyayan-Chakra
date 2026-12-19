import { NextRequest, NextResponse } from "next/server";
import { getRequestActor } from "@/lib/auth/request-actor";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const KABYA_KANON_WING_ID = "prayas-kabya-kanon";

export async function GET(request: NextRequest) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error }, { status });
  if (actor.role !== "student" || actor.wing_id !== KABYA_KANON_WING_ID) {
    return NextResponse.json({ error: "You cannot access Kabya Kanon fees." }, { status: 403 });
  }

  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Kabya Kanon fees are not configured." }, { status: 503 });
  const { data: feeStructures, error: feeError } = await service.from("fee_structures")
    .select("id, school_id, wing_id, class_name, fee_name, fee_type, amount, annual_fee_amount, academic_year, active")
    .eq("wing_id", KABYA_KANON_WING_ID)
    .eq("fee_name", "Monthly fee")
    .eq("fee_type", "monthly")
    .eq("active", true)
    .order("academic_year", { ascending: false })
    .order("id");
  if (feeError) return NextResponse.json({ error: feeError.message }, { status: 500 });
  return NextResponse.json({ feeStructures: feeStructures ?? [] }, {
    headers: { "Cache-Control": "no-store" },
  });
}