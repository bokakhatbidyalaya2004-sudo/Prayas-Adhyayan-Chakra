import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getRequestActor, type RequestActor } from "@/lib/auth/request-actor";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const CHITRAKALA_WING_ID = "bokakhat-chitrakala-bidyalay";
const ARTWORK_BUCKET = "chitrakala-artworks";
const MAX_IMAGE_SIZE = 8 * 1024 * 1024;
const IMAGE_TYPES = {
  "image/jpeg": { extension: "jpg", matches: (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  "image/png": { extension: "png", matches: (bytes: Uint8Array) => bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a },
  "image/webp": { extension: "webp", matches: (bytes: Uint8Array) => bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50 },
} as const;

function canManage(actor: RequestActor): boolean {
  return actor.role === "superadmin"
    || (actor.role === "wing_admin" && actor.wing_id === CHITRAKALA_WING_ID);
}

async function authorize(request: NextRequest) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return { response: NextResponse.json({ error }, { status }), actor: null, service: null };
  if (!canManage(actor)) {
    return {
      response: NextResponse.json({ error: "You cannot manage Chitrakala artworks." }, { status: 403 }),
      actor: null,
      service: null,
    };
  }
  const service = createSupabaseServiceClient();
  if (!service) {
    return {
      response: NextResponse.json({ error: "Artwork management is not configured." }, { status: 503 }),
      actor: null,
      service: null,
    };
  }
  return { response: null, actor, service };
}

function artworkImageUrl(service: NonNullable<ReturnType<typeof createSupabaseServiceClient>>, storagePath: string): string {
  return service.storage.from(ARTWORK_BUCKET).getPublicUrl(storagePath).data.publicUrl;
}

export async function GET(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service) return access.response;

  const { data, error } = await access.service
    .from("chitrakala_artworks")
    .select("id, title, artist_name, storage_path, created_at")
    .eq("wing_id", CHITRAKALA_WING_ID)
    .eq("active", true)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Unable to load Chitrakala artwork administration:", error);
    return NextResponse.json({ error: "Published artworks could not be loaded." }, { status: 500 });
  }

  return NextResponse.json({
    artworks: (data ?? []).map((artwork) => ({
      id: artwork.id,
      title: artwork.title,
      artistName: artwork.artist_name,
      imageUrl: artworkImageUrl(access.service, artwork.storage_path),
      createdAt: artwork.created_at,
    })),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service || !access.actor) return access.response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid artwork upload." }, { status: 400 });
  }

  const artistName = formData.get("artistName");
  const title = formData.get("title");
  const image = formData.get("image");
  if (typeof artistName !== "string" || !artistName.trim() || artistName.trim().length > 120) {
    return NextResponse.json({ error: "Enter an artist name between 1 and 120 characters." }, { status: 400 });
  }
  if (typeof title !== "string" || title.trim().length > 120) {
    return NextResponse.json({ error: "Artwork titles must be 120 characters or fewer." }, { status: 400 });
  }
  if (!image || typeof image === "string" || image.size === 0 || image.size > MAX_IMAGE_SIZE) {
    return NextResponse.json({ error: "Choose an image file that is no larger than 8 MB." }, { status: 400 });
  }

  const imageType = IMAGE_TYPES[image.type as keyof typeof IMAGE_TYPES];
  if (!imageType) {
    return NextResponse.json({ error: "Only JPEG, PNG, and WebP images are supported." }, { status: 400 });
  }
  const signature = new Uint8Array(await image.slice(0, 12).arrayBuffer());
  if (!imageType.matches(signature)) {
    return NextResponse.json({ error: "The uploaded file does not match its image type." }, { status: 400 });
  }

  const storagePath = `${randomUUID()}.${imageType.extension}`;
  const { error: uploadError } = await access.service.storage
    .from(ARTWORK_BUCKET)
    .upload(storagePath, image, { contentType: image.type, upsert: false, cacheControl: "31536000" });
  if (uploadError) {
    console.error("Unable to store Chitrakala artwork:", uploadError);
    return NextResponse.json({ error: "The artwork image could not be uploaded." }, { status: 500 });
  }

  const { data: artwork, error: insertError } = await access.service
    .from("chitrakala_artworks")
    .insert({
      wing_id: CHITRAKALA_WING_ID,
      title: title.trim() || "Untitled artwork",
      artist_name: artistName.trim(),
      storage_path: storagePath,
      uploaded_by: access.actor.id,
    })
    .select("id, title, artist_name, storage_path, created_at")
    .single();
  if (insertError) {
    const { error: cleanupError } = await access.service.storage.from(ARTWORK_BUCKET).remove([storagePath]);
    if (cleanupError) console.error("Unable to clean up an unlisted Chitrakala artwork:", cleanupError);
    console.error("Unable to publish Chitrakala artwork:", insertError);
    return NextResponse.json({ error: "The artwork could not be published." }, { status: 500 });
  }

  return NextResponse.json({
    message: "Artwork uploaded and published.",
    artwork: {
      id: artwork.id,
      title: artwork.title,
      artistName: artwork.artist_name,
      imageUrl: artworkImageUrl(access.service, artwork.storage_path),
      createdAt: artwork.created_at,
    },
  }, { status: 201 });
}
