import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { getRequestActor, type RequestActor } from "@/lib/auth/request-actor";
import { PRAYAS_BOOK_RALLY_WING_ID } from "@/lib/prayas-book-rally";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;
const COVER_IMAGE_BUCKET = "prayas-book-rally-covers";
const MAX_COVER_IMAGE_SIZE = 8 * 1024 * 1024;
const COVER_IMAGE_TYPES: Record<string, { extension: string; matches: (bytes: Uint8Array) => boolean }> = {
  "image/jpeg": {
    extension: "jpg",
    matches: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  "image/png": {
    extension: "png",
    matches: (bytes) => bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
      && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a,
  },
  "image/webp": {
    extension: "webp",
    matches: (bytes) => bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
      && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50,
  },
};

function canManage(actor: RequestActor) {
  return actor.role === "superadmin"
    || (["commerce_admin", "wing_admin"].includes(actor.role) && actor.wing_id === PRAYAS_BOOK_RALLY_WING_ID);
}

async function authorize(request: NextRequest) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return { response: NextResponse.json({ error }, { status }), service: null };
  if (!canManage(actor)) {
    return {
      response: NextResponse.json({ error: "You do not have permission to manage Prayas Book Rally." }, { status: 403 }),
      service: null,
    };
  }
  const service = createSupabaseServiceClient();
  if (!service) {
    return {
      response: NextResponse.json({ error: "Prayas Book Rally administration is not configured." }, { status: 503 }),
      service: null,
    };
  }
  return { response: null, service, actor };
}

function reportLoadError(label: string, error: { message: string }) {
  console.error(`Unable to load Prayas Book Rally ${label}:`, error);
  const setupIssue = /permission denied|could not find the table|schema cache/i.test(error.message);
  return NextResponse.json({
    error: setupIssue
      ? "Prayas Book Rally database access is incomplete. Apply the portal, Amar Pather, customer-auth, and book-rally migrations."
      : `Unable to load ${label}. Please retry.`,
  }, { status: 500 });
}

export async function GET(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service) return access.response;

  const offsetParam = request.nextUrl.searchParams.get("offset") ?? "0";
  const offset = Number(offsetParam);
  if (!Number.isInteger(offset) || offset < 0 || offset > 1000000) {
    return NextResponse.json({ error: "Choose a valid order page." }, { status: 400 });
  }

  const [{ data: books, error: booksError }, { data: requests, error: requestsError }, { data: orders, error: ordersError }] =
    await Promise.all([
      access.service.from("prayas_book_rally_books").select("*").order("created_at", { ascending: false }),
      access.service.from("prayas_book_rally_publication_requests").select("*").order("created_at", { ascending: false }).limit(250),
      access.service.from("ecommerce_orders")
        .select("id, order_number, customer_name, customer_email, customer_phone, delivery_address, delivery_district, delivery_postal_code, payment_method, payment_reference, payment_status, order_status, total_amount, created_at, items:prayas_book_rally_order_items(id, book_name, author_name, quantity, unit_price, line_total)")
        .eq("wing_id", PRAYAS_BOOK_RALLY_WING_ID)
        .order("created_at", { ascending: false })
        .range(offset, offset + 249),
    ]);

  if (booksError) return reportLoadError("book catalog", booksError);
  if (requestsError) return reportLoadError("publication requests", requestsError);
  if (ordersError) return reportLoadError("orders", ordersError);
  return NextResponse.json({
    books: books ?? [],
    requests: requests ?? [],
    orders: orders ?? [],
    hasMoreOrders: (orders ?? []).length === 250,
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service) return access.response;

  if (request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: "Invalid cover image upload." }, { status: 400 });
    }

    const image = formData.get("image");
    if (!image || typeof image === "string" || image.size === 0 || image.size > MAX_COVER_IMAGE_SIZE) {
      return NextResponse.json({ error: "Choose an image file no larger than 8 MB." }, { status: 400 });
    }
    const imageType = COVER_IMAGE_TYPES[image.type];
    if (!imageType) {
      return NextResponse.json({ error: "Only JPEG, PNG, and WebP cover images are supported." }, { status: 400 });
    }
    const signature = new Uint8Array(await image.slice(0, 12).arrayBuffer());
    if (!imageType.matches(signature)) {
      return NextResponse.json({ error: "The uploaded file does not match its image type." }, { status: 400 });
    }

    const { data: bucket, error: bucketError } = await access.service.storage.getBucket(COVER_IMAGE_BUCKET);
    if (bucketError) {
      console.error("Unable to verify Prayas Book Rally cover storage:", bucketError);
      const bucketMissing = /bucket not found/i.test(bucketError.message);
      return NextResponse.json({
        error: bucketMissing
          ? "Cover image storage is not set up. Run supabase/prayas_book_rally_cover_storage_migration.sql in Supabase SQL Editor, then retry."
          : "Cover image storage could not be verified.",
      }, { status: bucketMissing ? 503 : 500 });
    }
    if (!bucket.public) {
      return NextResponse.json({
        error: "Cover image storage is private. Apply supabase/prayas_book_rally_migration.sql, then retry.",
      }, { status: 503 });
    }

    const storagePath = `${randomUUID()}.${imageType.extension}`;
    const { error: uploadError } = await access.service.storage.from(COVER_IMAGE_BUCKET).upload(storagePath, image, {
      contentType: image.type,
      upsert: false,
      cacheControl: "31536000",
    });
    if (uploadError) {
      console.error("Unable to upload a Prayas Book Rally cover image:", uploadError);
      const bucketMissing = /bucket not found/i.test(uploadError.message);
      return NextResponse.json({
        error: bucketMissing
          ? "Cover image storage is not set up. Run supabase/prayas_book_rally_cover_storage_migration.sql in Supabase SQL Editor, then retry."
          : "The cover image could not be uploaded.",
      }, { status: bucketMissing ? 503 : 500 });
    }

    const imageUrl = access.service.storage.from(COVER_IMAGE_BUCKET).getPublicUrl(storagePath).data.publicUrl;
    return NextResponse.json({ imageUrl }, { status: 201 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid administration request." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid administration request." }, { status: 400 });
  }

  if (body.action === "save_book") {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const slug = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
    const authorName = typeof body.authorName === "string" ? body.authorName.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const language = typeof body.language === "string" ? body.language.trim() : "";
    const isbn = typeof body.isbn === "string" ? body.isbn.trim() : "";
    const price = Number(body.price);
    const compareAtPrice = body.compareAtPrice === "" || body.compareAtPrice === null || body.compareAtPrice === undefined
      ? null
      : Number(body.compareAtPrice);
    const stockQuantity = Number(body.stockQuantity);
    const pageCount = body.pageCount === "" || body.pageCount === null || body.pageCount === undefined
      ? null
      : Number(body.pageCount);
    const coverImageUrl = typeof body.coverImageUrl === "string" ? body.coverImageUrl.trim() : "";
    if (!name || name.length > 160 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 180
      || authorName.length < 2 || authorName.length > 120 || description.length > 4000
      || !category || category.length > 80 || !language || language.length > 60 || isbn.length > 32
      || !Number.isFinite(price) || price <= 0 || price > 10000000
      || (compareAtPrice !== null && (!Number.isFinite(compareAtPrice) || compareAtPrice < price || compareAtPrice > 10000000))
      || !Number.isInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1000000
      || (pageCount !== null && (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 10000))
      || typeof body.isActive !== "boolean" || typeof body.isFeatured !== "boolean") {
      return NextResponse.json({ error: "Check the book details, price, stock, and listing status." }, { status: 400 });
    }
    if (coverImageUrl) {
      if (coverImageUrl.length > 2048 || coverImageUrl.startsWith("//")) {
        return NextResponse.json({ error: "Enter a valid cover image URL." }, { status: 400 });
      }
      if (!coverImageUrl.startsWith("/")) {
        try {
          const parsedUrl = new URL(coverImageUrl);
          if (!["http:", "https:"].includes(parsedUrl.protocol)) throw new Error();
        } catch {
          return NextResponse.json({ error: "Enter a valid http or https cover image URL." }, { status: 400 });
        }
      }
    }

    const values = {
      name, slug, author_name: authorName, description, category, language,
      isbn: isbn || null, page_count: pageCount, price,
      compare_at_price: compareAtPrice,
      stock_quantity: stockQuantity,
      cover_image_url: coverImageUrl || null,
      is_active: body.isActive,
      is_featured: body.isFeatured,
      updated_at: new Date().toISOString(),
    };
    const bookId = typeof body.id === "string" ? body.id : "";
    const query = bookId
      ? uuidPattern.test(bookId)
        ? access.service.from("prayas_book_rally_books").update(values).eq("id", bookId)
        : null
      : access.service.from("prayas_book_rally_books").insert(values);
    if (!query) return NextResponse.json({ error: "Choose a valid book to update." }, { status: 400 });

    const { data, error } = await query.select("*").single();
    if (error) {
      return NextResponse.json({
        error: error.code === "23505" ? "A book with this URL slug already exists." : "The book could not be saved.",
      }, { status: error.code === "23505" ? 409 : 500 });
    }
    revalidatePath("/prayas-book-rally");
    return NextResponse.json({ message: "Book saved.", book: data });
  }

  if (body.action === "archive_book") {
    const bookId = typeof body.id === "string" ? body.id : "";
    if (!uuidPattern.test(bookId)) return NextResponse.json({ error: "Choose a valid book to archive." }, { status: 400 });
    const { data, error } = await access.service.from("prayas_book_rally_books")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", bookId)
      .select("id")
      .maybeSingle();
    if (error) return NextResponse.json({ error: "The book could not be archived." }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Book not found." }, { status: 404 });
    revalidatePath("/prayas-book-rally");
    return NextResponse.json({ message: "Book archived." });
  }

  if (body.action === "review_request") {
    const requestId = typeof body.id === "string" ? body.id : "";
    const status = body.status;
    const adminNote = typeof body.adminNote === "string" ? body.adminNote.trim() : "";
    if (!uuidPattern.test(requestId)
      || !["pending", "reviewing", "accepted", "declined"].includes(String(status))
      || adminNote.length > 2000) {
      return NextResponse.json({ error: "Choose a valid request status and note." }, { status: 400 });
    }
    const { data, error } = await access.service.from("prayas_book_rally_publication_requests")
      .update({
        status,
        admin_note: adminNote || null,
        reviewed_by: status === "pending" ? null : access.actor.id,
        reviewed_at: status === "pending" ? null : new Date().toISOString(),
      })
      .eq("id", requestId)
      .select("id")
      .maybeSingle();
    if (error) return NextResponse.json({ error: "The proposal review could not be saved." }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Publication request not found." }, { status: 404 });
    return NextResponse.json({ message: "Proposal review saved." });
  }

  if (body.action === "update_order") {
    const orderId = typeof body.orderId === "string" ? body.orderId : "";
    const orderStatus = body.orderStatus;
    if (!uuidPattern.test(orderId)
      || !["placed", "processing", "shipped", "complete", "cancelled"].includes(String(orderStatus))) {
      return NextResponse.json({ error: "Choose a valid order and order status." }, { status: 400 });
    }
    const { data: existingOrder, error: lookupError } = await access.service.from("ecommerce_orders")
      .select("order_status")
      .eq("id", orderId)
      .eq("wing_id", PRAYAS_BOOK_RALLY_WING_ID)
      .maybeSingle();
    if (lookupError) return NextResponse.json({ error: "Order status could not be checked." }, { status: 500 });
    if (!existingOrder) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    if (existingOrder.order_status === "cancelled" && orderStatus !== "cancelled") {
      return NextResponse.json({ error: "Cancelled orders cannot be reopened." }, { status: 409 });
    }
    const { data, error } = await access.service.from("ecommerce_orders")
      .update({ order_status: orderStatus, updated_at: new Date().toISOString() })
      .eq("id", orderId)
      .eq("wing_id", PRAYAS_BOOK_RALLY_WING_ID)
      .select("id")
      .maybeSingle();
    if (error) return NextResponse.json({ error: "Order status could not be updated." }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    return NextResponse.json({ message: "Order updated." });
  }

  return NextResponse.json({ error: "Choose a supported administration action." }, { status: 400 });
}
