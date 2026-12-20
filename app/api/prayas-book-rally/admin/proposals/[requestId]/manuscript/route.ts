import { NextRequest, NextResponse } from "next/server";
import { getRequestActor, type RequestActor } from "@/lib/auth/request-actor";
import { PRAYAS_BOOK_RALLY_WING_ID } from "@/lib/prayas-book-rally";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const MANUSCRIPT_BUCKET = "prayas-book-rally-manuscripts";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function canManage(actor: RequestActor) {
  return actor.role === "superadmin"
    || (["commerce_admin", "wing_admin"].includes(actor.role) && actor.wing_id === PRAYAS_BOOK_RALLY_WING_ID);
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ requestId: string }> },
) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error }, { status });
  if (!canManage(actor)) {
    return NextResponse.json({ error: "You do not have permission to download book proposals." }, { status: 403 });
  }
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Prayas Book Rally administration is not configured." }, { status: 503 });

  const { requestId } = await params;
  if (!uuidPattern.test(requestId)) return NextResponse.json({ error: "Choose a valid proposal." }, { status: 400 });
  const { data: proposal, error: lookupError } = await service
    .from("prayas_book_rally_publication_requests")
    .select("title, manuscript_path")
    .eq("id", requestId)
    .maybeSingle();
  if (lookupError) {
    console.error("Unable to load a Prayas Book Rally manuscript record:", lookupError.code);
    return NextResponse.json({ error: "The proposal attachment could not be loaded." }, { status: 500 });
  }
  if (!proposal) return NextResponse.json({ error: "Proposal not found." }, { status: 404 });
  if (!proposal.manuscript_path) return NextResponse.json({ error: "This proposal has no PDF attachment." }, { status: 404 });

  const { data: bucket, error: bucketError } = await service.storage.getBucket(MANUSCRIPT_BUCKET);
  if (bucketError) {
    console.error("Unable to verify private Prayas Book Rally manuscript storage:", bucketError);
    return NextResponse.json({ error: "Private manuscript storage could not be verified." }, { status: 500 });
  }
  if (bucket.public) {
    return NextResponse.json({ error: "Manuscript storage must remain private." }, { status: 503 });
  }

  const { data: manuscript, error: downloadError } = await service.storage
    .from(MANUSCRIPT_BUCKET)
    .download(proposal.manuscript_path);
  if (downloadError || !manuscript) {
    if (downloadError) console.error("Unable to download a Prayas Book Rally manuscript:", downloadError);
    return NextResponse.json({ error: "The proposal PDF could not be downloaded." }, { status: 500 });
  }
  const signature = new Uint8Array(await manuscript.slice(0, 5).arrayBuffer());
  if (manuscript.type !== "application/pdf" || String.fromCharCode(...signature) !== "%PDF-") {
    console.error("Stored Prayas Book Rally manuscript failed PDF validation:", requestId);
    return NextResponse.json({ error: "The stored proposal attachment is not a valid PDF." }, { status: 500 });
  }

  const safeTitle = proposal.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "book-proposal";
  return new NextResponse(manuscript, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="${safeTitle}.pdf"`,
      "Content-Type": "application/pdf",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
