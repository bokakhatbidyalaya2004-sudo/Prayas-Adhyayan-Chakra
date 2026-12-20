import { NextRequest, NextResponse } from "next/server";
import { getRequestActor } from "@/lib/auth/request-actor";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const MANUSCRIPT_BUCKET = "prayas-book-rally-manuscripts";
const MAX_MANUSCRIPT_SIZE = 10 * 1024 * 1024;
const uuidSource = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const manuscriptPathPattern = new RegExp(`^(${uuidSource})/(${uuidSource})\\.pdf$`, "i");

type RequestBody = {
  title?: unknown;
  authorName?: unknown;
  email?: unknown;
  phone?: unknown;
  category?: unknown;
  synopsis?: unknown;
  sampleText?: unknown;
  manuscriptPath?: unknown;
};

function trimmed(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function GET(request: NextRequest) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error }, { status });
  if (actor.role !== "customer") {
    return NextResponse.json({ isCustomer: false, requests: [] }, { headers: { "Cache-Control": "no-store" } });
  }
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Book proposal records are not configured." }, { status: 503 });

  const { data, error: loadError } = await service
    .from("prayas_book_rally_publication_requests")
    .select("id, title, author_name, category, status, created_at")
    .eq("customer_id", actor.id)
    .order("created_at", { ascending: false });
  if (loadError) {
    console.error("Unable to load a customer's Prayas Book Rally proposals:", loadError.code);
    return NextResponse.json({ error: "Your proposals could not be loaded." }, { status: 500 });
  }
  return NextResponse.json({ isCustomer: true, requests: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error }, { status });
  if (actor.role !== "customer") {
    return NextResponse.json({ error: "Sign in with a customer account to submit a book proposal." }, { status: 403 });
  }

  const service = createSupabaseServiceClient();
  if (!service) {
    return NextResponse.json({ error: "Book proposal submissions are not configured." }, { status: 503 });
  }

  let body: RequestBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Enter valid book proposal details." }, { status: 400 });
    }
    body = parsed as RequestBody;
  } catch {
    return NextResponse.json({ error: "Enter valid book proposal details." }, { status: 400 });
  }

  const title = trimmed(body.title);
  const authorName = trimmed(body.authorName);
  const email = trimmed(body.email).toLowerCase();
  const phone = trimmed(body.phone);
  const category = trimmed(body.category);
  const synopsis = trimmed(body.synopsis);
  const sampleText = trimmed(body.sampleText);
  const manuscriptPath = trimmed(body.manuscriptPath);
  if (title.length < 2 || title.length > 160
    || authorName.length < 2 || authorName.length > 120
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254
    || !/^[+()\d\s-]{7,20}$/.test(phone)
    || category.length < 2 || category.length > 80
    || synopsis.length < 20 || synopsis.length > 4000
    || sampleText.length > 12000
    || (manuscriptPath && manuscriptPathPattern.exec(manuscriptPath)?.[1].toLowerCase() !== actor.id.toLowerCase())) {
    return NextResponse.json({ error: "Check the title, author, contact details, category, synopsis, and sample length." }, { status: 400 });
  }

  if (manuscriptPath) {
    const { data: bucket, error: bucketError } = await service.storage.getBucket(MANUSCRIPT_BUCKET);
    if (bucketError) {
      console.error("Unable to verify Prayas Book Rally manuscript storage:", bucketError);
      const bucketMissing = /bucket not found/i.test(bucketError.message);
      return NextResponse.json({
        error: bucketMissing
          ? "Private manuscript storage is not set up. Apply supabase/prayas_book_rally_migration.sql, then retry."
          : "Private manuscript storage could not be verified.",
      }, { status: bucketMissing ? 503 : 500 });
    }
    if (bucket.public) {
      return NextResponse.json({ error: "Manuscript storage must remain private. Apply the Prayas Book Rally migration." }, { status: 503 });
    }

    const { data: manuscript, error: downloadError } = await service.storage.from(MANUSCRIPT_BUCKET).download(manuscriptPath);
    if (downloadError || !manuscript) {
      if (downloadError) console.error("Unable to verify an uploaded book manuscript:", downloadError);
      return NextResponse.json({ error: "The uploaded PDF could not be verified. Please upload it again." }, { status: 400 });
    }
    const signature = new Uint8Array(await manuscript.slice(0, 5).arrayBuffer());
    if (manuscript.size === 0 || manuscript.size > MAX_MANUSCRIPT_SIZE
      || manuscript.type !== "application/pdf"
      || String.fromCharCode(...signature) !== "%PDF-") {
      return NextResponse.json({ error: "Upload a valid PDF file no larger than 10 MB." }, { status: 400 });
    }
  }

  const { data, error: insertError } = await service
    .from("prayas_book_rally_publication_requests")
    .insert({
      customer_id: actor.id,
      title,
      author_name: authorName,
      email,
      phone,
      category,
      synopsis,
      sample_text: sampleText || null,
      manuscript_path: manuscriptPath || null,
    })
    .select("id, title, status, created_at")
    .single();

  if (insertError) {
    console.error("Unable to save a Prayas Book Rally publication request:", insertError.code);
    return NextResponse.json({ error: "Your proposal could not be submitted. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ request: data, message: "Your book proposal has been submitted for review." }, { status: 201 });
}
