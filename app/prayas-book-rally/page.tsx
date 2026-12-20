import type { Metadata } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { PrayasBook } from "@/lib/prayas-book-rally";
import { PrayasBookRallyStorefront } from "@/components/prayas-book-rally-storefront";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Prayas Book Rally | Books, ideas, and new voices",
  description: "Discover progressive literature and submit a proposal to publish your book with Prayas.",
};

export default async function PrayasBookRallyPage() {
  const supabase = await createSupabaseServerClient();
  let books: PrayasBook[] = [];
  let setupMessage: string | null = supabase
    ? null
    : "The live book catalog is unavailable until Supabase is configured.";

  if (supabase) {
    const { data, error } = await supabase
      .from("prayas_book_rally_books")
      .select("id, name, slug, author_name, description, category, language, isbn, page_count, price, compare_at_price, cover_image_url, stock_quantity, is_active, is_featured")
      .eq("is_active", true)
      .order("is_featured", { ascending: false })
      .order("name");

    if (error) {
      if (["PGRST205", "42P01"].includes(error.code)) {
        setupMessage = "The book catalog is being prepared. The PACB administrator must apply the Prayas Book Rally database migration.";
      } else {
        console.error("Unable to load Prayas Book Rally books:", error);
        setupMessage = "The book catalog could not be loaded. Please try again later.";
      }
    } else {
      books = (data ?? []) as PrayasBook[];
    }
  }

  return <PrayasBookRallyStorefront books={books} setupMessage={setupMessage} />;
}
