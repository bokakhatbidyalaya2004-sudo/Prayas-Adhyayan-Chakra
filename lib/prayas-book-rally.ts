export const PRAYAS_BOOK_RALLY_WING_ID = "prayas-book-rally";

export type PrayasBook = {
  id: string;
  name: string;
  slug: string;
  author_name: string;
  description: string;
  category: string;
  language: string;
  isbn: string | null;
  page_count: number | null;
  price: number;
  compare_at_price: number | null;
  cover_image_url: string | null;
  stock_quantity: number;
  is_active: boolean;
  is_featured: boolean;
};

export type PublicationRequest = {
  id: string;
  title: string;
  author_name: string;
  email: string;
  phone: string;
  category: string;
  synopsis: string;
  sample_text: string | null;
  manuscript_path: string | null;
  status: "pending" | "reviewing" | "accepted" | "declined";
  admin_note: string | null;
  created_at: string;
};
