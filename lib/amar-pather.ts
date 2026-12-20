export type AmarPatherProduct = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  price: number;
  compare_at_price: number | null;
  image_url: string | null;
  stock_quantity: number;
  is_active: boolean;
  is_featured: boolean;
};

export type AmarPatherSettings = {
  upi_id: string;
  support_phone: string;
};

export const AMAR_PATHER_WING_ID = "amar-pathar";

export const AMAR_PATHER_DEMO_PRODUCTS: AmarPatherProduct[] = [
  {
    id: "demo-gamusa",
    name: "Handwoven Assamese Gamusa",
    slug: "handwoven-assamese-gamusa",
    description: "A traditional cotton gamusa woven by skilled Assamese artisans.",
    category: "Handloom",
    price: 450,
    compare_at_price: 550,
    image_url: null,
    stock_quantity: 18,
    is_active: true,
    is_featured: true,
  },
  {
    id: "demo-tea",
    name: "Assam Orthodox Tea",
    slug: "assam-orthodox-tea",
    description: "A fragrant loose-leaf tea grown in the gardens of Assam.",
    category: "Food & Tea",
    price: 320,
    compare_at_price: null,
    image_url: null,
    stock_quantity: 24,
    is_active: true,
    is_featured: true,
  },
  {
    id: "demo-rice",
    name: "Joha Rice",
    slug: "joha-rice",
    description: "Aromatic indigenous rice from Assam, prized for its delicate fragrance.",
    category: "Food & Tea",
    price: 280,
    compare_at_price: null,
    image_url: null,
    stock_quantity: 16,
    is_active: true,
    is_featured: true,
  },
  {
    id: "demo-basket",
    name: "Bamboo Woven Basket",
    slug: "bamboo-woven-basket",
    description: "A lightweight, handwoven bamboo basket made using local craft techniques.",
    category: "Handicrafts",
    price: 650,
    compare_at_price: null,
    image_url: null,
    stock_quantity: 8,
    is_active: true,
    is_featured: false,
  },
  {
    id: "demo-scarf",
    name: "Eri Silk Scarf",
    slug: "eri-silk-scarf",
    description: "A soft eri silk scarf, naturally textured and finished by hand.",
    category: "Handloom",
    price: 1450,
    compare_at_price: 1650,
    image_url: null,
    stock_quantity: 6,
    is_active: true,
    is_featured: true,
  },
  {
    id: "demo-oil",
    name: "Assamese Mustard Oil",
    slug: "assamese-mustard-oil",
    description: "Small-batch mustard oil with a bold, earthy aroma.",
    category: "Food & Tea",
    price: 240,
    compare_at_price: null,
    image_url: null,
    stock_quantity: 20,
    is_active: true,
    is_featured: false,
  },
];
