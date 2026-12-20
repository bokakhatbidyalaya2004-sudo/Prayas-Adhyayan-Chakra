import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { getRequestActor, type RequestActor } from "@/lib/auth/request-actor";
import { AMAR_PATHER_WING_ID } from "@/lib/amar-pather";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const PRODUCT_IMAGE_BUCKET = "amar-pather-products";
const MAX_PRODUCT_IMAGE_SIZE = 8 * 1024 * 1024;
const PRODUCT_IMAGE_TYPES = {
  "image/jpeg": {
    extension: "jpg",
    matches: (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  "image/png": {
    extension: "png",
    matches: (bytes: Uint8Array) => bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
      && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a,
  },
  "image/webp": {
    extension: "webp",
    matches: (bytes: Uint8Array) => bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
      && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50,
  },
} as const;

function canManage(actor: RequestActor) {
  return actor.role === "superadmin"
    || (["commerce_admin", "wing_admin"].includes(actor.role) && actor.wing_id === AMAR_PATHER_WING_ID);
}

function reportLoadError(label: string, error: { message: string }) {
  console.error(`Unable to load Amar Pather ${label}:`, error);
  const setupIssue = /permission denied|could not find the table|schema cache/i.test(error.message);
  return NextResponse.json({
    error: setupIssue
      ? "Amar Pather database access is incomplete. Apply supabase/amar_pather_migration.sql after portal_migration.sql, then retry."
      : `Unable to load Amar Pather ${label}. Please retry.`,
  }, { status: 500 });
}

async function authorize(request: NextRequest) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return { response: NextResponse.json({ error }, { status }), service: null };
  if (!canManage(actor)) {
    return {
      response: NextResponse.json({ error: "You do not have permission to manage Amar Pather." }, { status: 403 }),
      service: null,
    };
  }
  const service = createSupabaseServiceClient();
  if (!service) {
    return {
      response: NextResponse.json({ error: "Amar Pather administration is not configured." }, { status: 503 }),
      service: null,
    };
  }
  return { response: null, service };
}

export async function GET(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service) return access.response;
  const offsetParam = request.nextUrl.searchParams.get("offset") ?? "0";
  const offset = Number(offsetParam);
  if (!Number.isInteger(offset) || offset < 0 || offset > 1000000) {
    return NextResponse.json({ error: "Choose a valid order page." }, { status: 400 });
  }

  const [
    { data: products, error: productError },
    { data: orders, error: orderError },
    { data: settings, error: settingsError },
    { data: summary, error: summaryError },
  ] =
    await Promise.all([
      access.service.from("amar_pather_products").select("*").order("created_at", { ascending: false }),
      access.service.from("ecommerce_orders")
        .select("id, order_number, customer_name, customer_email, customer_phone, delivery_address, delivery_district, delivery_postal_code, payment_method, payment_reference, payment_status, order_status, total_amount, created_at, items:ecommerce_order_items(id, product_name, quantity, unit_price, line_total)")
        .eq("wing_id", AMAR_PATHER_WING_ID)
        .order("created_at", { ascending: false })
        .range(offset, offset + 249),
      access.service.from("amar_pather_settings").select("upi_id, support_phone").eq("id", 1).maybeSingle(),
      access.service.rpc("get_amar_pather_admin_summary"),
    ]);

  if (productError) return reportLoadError("product catalog", productError);
  if (orderError) return reportLoadError("orders", orderError);
  if (settingsError) return reportLoadError("store settings", settingsError);
  if (summaryError) return reportLoadError("sales summary", summaryError);
  return NextResponse.json({
    products: products ?? [],
    orders: orders ?? [],
    hasMoreOrders: (orders ?? []).length === 250,
    settings: settings ?? { upi_id: "", support_phone: "" },
    summary,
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
      return NextResponse.json({ error: "Invalid product image upload." }, { status: 400 });
    }

    const image = formData.get("image");
    if (!image || typeof image === "string" || image.size === 0 || image.size > MAX_PRODUCT_IMAGE_SIZE) {
      return NextResponse.json({ error: "Choose an image file no larger than 8 MB." }, { status: 400 });
    }
    const imageType = PRODUCT_IMAGE_TYPES[image.type as keyof typeof PRODUCT_IMAGE_TYPES];
    if (!imageType) {
      return NextResponse.json({ error: "Only JPEG, PNG, and WebP product images are supported." }, { status: 400 });
    }
    const signature = new Uint8Array(await image.slice(0, 12).arrayBuffer());
    if (!imageType.matches(signature)) {
      return NextResponse.json({ error: "The uploaded file does not match its image type." }, { status: 400 });
    }

    const { data: productImageBucket, error: bucketError } = await access.service.storage.getBucket(PRODUCT_IMAGE_BUCKET);
    if (bucketError) {
      console.error("Unable to verify Amar Pather product image storage:", bucketError);
      const bucketMissing = /bucket not found/i.test(bucketError.message);
      return NextResponse.json({
        error: bucketMissing
          ? "Product image storage is not set up. Apply supabase/amar_pather_product_images_migration.sql, then retry."
          : "Product image storage could not be verified.",
      }, { status: bucketMissing ? 503 : 500 });
    }
    if (!productImageBucket.public) {
      return NextResponse.json({
        error: "Product image storage is private. Apply supabase/amar_pather_product_images_migration.sql, then retry.",
      }, { status: 503 });
    }

    const storagePath = `${randomUUID()}.${imageType.extension}`;
    const { error: uploadError } = await access.service.storage.from(PRODUCT_IMAGE_BUCKET).upload(storagePath, image, {
      contentType: image.type,
      upsert: false,
      cacheControl: "31536000",
    });
    if (uploadError) {
      console.error("Unable to upload an Amar Pather product image:", uploadError);
      const bucketMissing = /bucket not found/i.test(uploadError.message);
      return NextResponse.json({
        error: bucketMissing
          ? "Product image storage is not set up. Apply supabase/amar_pather_product_images_migration.sql, then retry."
          : "The product image could not be uploaded.",
      }, { status: bucketMissing ? 503 : 500 });
    }

    const imageUrl = access.service.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(storagePath).data.publicUrl;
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

  if (body.action === "delete_product") {
    const productId = typeof body.id === "string" ? body.id : "";
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(productId)) {
      return NextResponse.json({ error: "Choose a valid product to delete." }, { status: 400 });
    }
    const { error } = await access.service.from("amar_pather_products")
      .delete()
      .eq("id", productId)
      .select("id")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 409 });
    revalidatePath("/amar-pather");
    return NextResponse.json({ message: "Product deleted. Existing order history is retained." });
  }

  if (body.action === "save_product") {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const slug = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const price = Number(body.price);
    const compareAtPrice = body.compareAtPrice === "" || body.compareAtPrice === null || body.compareAtPrice === undefined
      ? null
      : Number(body.compareAtPrice);
    const stockQuantity = Number(body.stockQuantity);
    const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
    if (!name || name.length > 120 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 160
      || !category || category.length > 60 || description.length > 1000
      || !Number.isFinite(price) || price <= 0 || price > 10000000
      || (compareAtPrice !== null && (!Number.isFinite(compareAtPrice) || compareAtPrice < price || compareAtPrice > 10000000))
      || !Number.isInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1000000
      || typeof body.isActive !== "boolean" || typeof body.isFeatured !== "boolean") {
      return NextResponse.json({ error: "Check the product name, slug, category, price, stock, and status." }, { status: 400 });
    }
    if (imageUrl) {
      try {
        const parsedUrl = new URL(imageUrl);
        if (!["http:", "https:"].includes(parsedUrl.protocol) || imageUrl.length > 2048) throw new Error();
      } catch {
        return NextResponse.json({ error: "Enter a valid http or https image URL." }, { status: 400 });
      }
    }
    const values = {
      name, slug, description, category, price,
      compare_at_price: compareAtPrice,
      stock_quantity: stockQuantity,
      image_url: imageUrl || null,
      is_active: body.isActive,
      is_featured: body.isFeatured,
      updated_at: new Date().toISOString(),
    };
    const productId = typeof body.id === "string" ? body.id : "";
    let savedProduct;
    if (productId) {
      if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(productId)) {
        return NextResponse.json({ error: "Choose a valid product to update." }, { status: 400 });
      }
      const { data: product, error } = await access.service.from("amar_pather_products")
        .update(values)
        .eq("id", productId)
        .select("*")
        .single();
      if (error) return NextResponse.json({
        error: error.code === "23505" ? "A product with this URL slug already exists. Choose a different slug." : error.message,
      }, { status: 409 });
      savedProduct = product;
    } else {
      const { data: product, error } = await access.service.from("amar_pather_products")
        .insert(values)
        .select("*")
        .single();
      if (error) return NextResponse.json({
        error: error.code === "23505" ? "A product with this URL slug already exists. Choose a different slug." : error.message,
      }, { status: 409 });
      savedProduct = product;
    }
    revalidatePath("/amar-pather");
    return NextResponse.json({ message: "Product saved.", product: savedProduct });
  }

  if (body.action === "update_order") {
    const orderId = typeof body.orderId === "string" ? body.orderId : "";
    const orderStatus = body.orderStatus;
    const paymentStatus = body.paymentStatus;
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(orderId)
      || !["placed", "processing", "shipped", "complete", "cancelled"].includes(String(orderStatus))
      || !["pending", "paid", "refunded"].includes(String(paymentStatus))) {
      return NextResponse.json({ error: "Choose a valid order and status." }, { status: 400 });
    }
    const { data: existingOrder, error: lookupError } = await access.service.from("ecommerce_orders")
      .select("order_status")
      .eq("id", orderId)
      .eq("wing_id", AMAR_PATHER_WING_ID)
      .maybeSingle();
    if (lookupError) return NextResponse.json({ error: lookupError.message }, { status: 500 });
    if (!existingOrder) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    if (existingOrder.order_status === "cancelled" && orderStatus !== "cancelled") {
      return NextResponse.json({ error: "Cancelled orders cannot be reopened." }, { status: 409 });
    }
    const { data, error } = await access.service.from("ecommerce_orders")
      .update({ order_status: orderStatus, payment_status: paymentStatus, updated_at: new Date().toISOString() })
      .eq("id", orderId)
      .eq("wing_id", AMAR_PATHER_WING_ID)
      .select("id")
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    return NextResponse.json({ message: "Order updated." });
  }

  if (body.action === "update_settings") {
    const upiId = typeof body.upiId === "string" ? body.upiId.trim() : "";
    const supportPhone = typeof body.supportPhone === "string" ? body.supportPhone.trim() : "";
    if (upiId.length > 100 || supportPhone.length > 30) {
      return NextResponse.json({ error: "UPI ID or support phone is too long." }, { status: 400 });
    }
    const { error } = await access.service.from("amar_pather_settings")
      .upsert({ id: 1, upi_id: upiId, support_phone: supportPhone, updated_at: new Date().toISOString() });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ message: "Store settings saved." });
  }

  return NextResponse.json({ error: "Choose a supported administration action." }, { status: 400 });
}
