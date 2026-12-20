import type { Metadata } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { PrayasPublicationBook } from "@/lib/prayas-publication";
import { PrayasPublicationStorefront } from "@/components/prayas-publication-storefront";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Prayas Publication | Books and ideas",
  description: "Explore books published by Prayas Adhyayan Chakra.",
};

export default async function PrayasPublicationPage() {
  const supabase = await createSupabaseServerClient();
  let books: PrayasPublicationBook[] = [];
  let setupMessage: string | null = supabase
    ? null
    : "The live book catalog is unavailable until Supabase is configured.";

  if (supabase) {
    const { data, error } = await supabase
      .from("prayas_publication_books")
      .select("id, name, slug, author_name, description, category, language, isbn, page_count, price, compare_at_price, cover_image_url, stock_quantity, is_active, is_featured")
      .eq("is_active", true)
      .order("is_featured", { ascending: false })
      .order("name");

    if (error) {
      if (["PGRST205", "42P01"].includes(error.code)) {
        setupMessage = "The book catalog is being prepared. The PACB administrator must apply the Prayas Publication database migration.";
      } else {
        console.error("Unable to load Prayas Publication books:", error);
        setupMessage = "The book catalog could not be loaded. Please try again later.";
      }
    } else {
      books = (data ?? []) as PrayasPublicationBook[];
    }
  }

  return <PrayasPublicationStorefront books={books} setupMessage={setupMessage} />;
}
