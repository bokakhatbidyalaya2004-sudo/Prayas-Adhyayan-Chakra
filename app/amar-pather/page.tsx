import type { Metadata } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  AMAR_PATHER_DEMO_PRODUCTS,
  type AmarPatherProduct,
  type AmarPatherSettings,
} from "@/lib/amar-pather";
import { AmarPatherStorefront } from "@/components/amar-pather-storefront";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Amar Pather | Assam, brought to your doorstep",
  description: "Shop handloom, food, tea, and handicrafts made by local Assam producers.",
};

const emptySettings: AmarPatherSettings = { upi_id: "", support_phone: "" };

export default async function AmarPatherPage() {
  const supabase = await createSupabaseServerClient();
  let products: AmarPatherProduct[] = AMAR_PATHER_DEMO_PRODUCTS;
  let settings = emptySettings;
  let setupMessage: string | null = supabase
    ? null
    : "Preview catalog only. Configure Supabase and apply the Amar Pather migration for the live catalog. Checkout is disabled until SBI Pay is integrated.";

  if (supabase) {
    const [{ data, error }, { data: storeSettings, error: settingsError }] = await Promise.all([
      supabase
        .from("amar_pather_products")
        .select("id, name, slug, description, category, price, compare_at_price, image_url, stock_quantity, is_active, is_featured")
        .eq("is_active", true)
        .order("is_featured", { ascending: false })
        .order("name"),
      supabase.from("amar_pather_settings").select("upi_id, support_phone").eq("id", 1).maybeSingle(),
    ]);

    if (error) {
      if (["PGRST205", "42P01"].includes(error.code)) {
        products = AMAR_PATHER_DEMO_PRODUCTS;
        setupMessage = "Showing sample listings. Apply supabase/amar_pather_migration.sql to enable the live catalog. Checkout remains disabled until SBI Pay is integrated.";
      } else {
        console.error("Unable to load Amar Pather products:", error);
        products = [];
        setupMessage = "The product catalog could not be loaded. Please try again later.";
      }
    } else {
      products = (data ?? []) as AmarPatherProduct[];
    }

    if (settingsError && !["PGRST205", "42P01"].includes(settingsError.code)) {
      console.error("Unable to load Amar Pather payment settings:", settingsError);
      setupMessage = setupMessage ?? "Some store settings could not be loaded.";
    } else if (storeSettings) {
      settings = storeSettings as AmarPatherSettings;
    }
  }

  return (
    <AmarPatherStorefront
      products={products}
      settings={settings}
      setupMessage={setupMessage}
    />
  );
}
