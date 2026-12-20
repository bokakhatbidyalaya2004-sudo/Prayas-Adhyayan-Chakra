export const PRAYAS_PUBLICATION_WING_ID = "publications";

export type PrayasPublicationBook = {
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
