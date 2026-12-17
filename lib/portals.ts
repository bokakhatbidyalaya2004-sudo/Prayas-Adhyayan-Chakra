export type Portal = {
  slug: string;
  name: string;
  type: "school" | "wing" | "initiative";
  description: string;
  image: string;
  imageAlt?: string;
  imageFit?: "cover" | "contain";
  detail: string;
  meta?: string;
  facts?: { label: string; value: string }[];
  highlights?: string[];
};

export const portals: Portal[] = [
  {
    slug: "bokakhat-jatiya-bidyalay",
    name: "Bokakhat Jatiya Bidyalay",
    type: "school",
    description:
      "PACB's flagship school, offering academic streams, modern labs, residential support, and a strong co-curricular program.",
    image: "/images/SCHOOLS/home.jpeg",
    imageAlt: "Bokakhat Jatiya Bidyalay campus",
    imageFit: "cover",
    detail:
      "Established in 2004 near the Agaratoli range of Kaziranga National Park, Bokakhat Jatiya Bidyalay provides education from pre-primary through Class XII. Students can pursue Science, Humanities, and Commerce after matriculation.",
    meta: "Est. 2004 · Pre-primary to XII",
    facts: [
      { label: "Established", value: "2004" },
      { label: "Classes", value: "Pre-primary–XII" },
      { label: "Students", value: "580+" },
      { label: "Teachers", value: "32" },
    ],
    highlights: [
      "Science, Humanities, and Commerce streams after matriculation.",
      "Science and computer laboratories, with residential facilities.",
      "Co-curricular learning in Satriya dance, music, visual arts, and violin.",
      "Students have taken part in the National Children's Science Congress and other state and national competitions.",
    ],
  },
  {
    slug: "mohuramukh-jatiya-bidyalay",
    name: "Mohuramukh Jatiya Bidyalay",
    type: "school",
    description:
      "Founded to address the educational requirements of the Mohuramukh region with dedicated teaching and community-focused schooling.",
    image: "/images/SCHOOLS/s2l.jpg",
    imageFit: "contain",
    detail:
      "Mohuramukh Jatiya Bidyalay brings community-focused schooling and dedicated teaching to children in the Mohuramukh region.",
    meta: "Est. 2015 · Pre-primary to X",
    facts: [
      { label: "Established", value: "2015" },
      { label: "Classes", value: "Pre-primary–X" },
    ],
    highlights: [
      "Founded to address the educational needs of the Mohuramukh region.",
      "Dedicated teaching and community-focused schooling.",
    ],
  },
  {
    slug: "brahmaputra-jatiya-bidyalay",
    name: "Brahmaputra Jatiya Bidyalay",
    type: "school",
    description:
      "Located along the banks of the Dhansiri River in Rongagora, the school delivers comprehensive education to the local community.",
    image: "/images/SCHOOLS/S3s.jpeg",
    imageFit: "contain",
    detail:
      "Located in Rongagora along the Dhansiri River, Brahmaputra Jatiya Bidyalay serves the local community with comprehensive school education.",
    meta: "Est. 2006 · Pre-primary to X",
    facts: [
      { label: "Established", value: "2006" },
      { label: "Classes", value: "Pre-primary–X" },
      { label: "Location", value: "Rongagora" },
    ],
    highlights: [
      "Located along the banks of the Dhansiri River.",
      "Provides comprehensive education to the Rongagora community.",
    ],
  },
  {
    slug: "computer-education-center",
    name: "Computer Education Center",
    type: "wing",
    description: "Technology learning that supports modern education.",
    image: "/images/COMPUTER/COMPUTERLOGO.jpg",
    detail:
      "The Computer Education Center helps learners build practical digital skills that support their education and participation in a changing world.",
  },
  {
    slug: "bokakhat-chitrakala-bidyalay",
    name: "Bokakhat Chitrakala Bidyalay",
    type: "wing",
    description: "Arts education and visual expression for young learners.",
    image: "/images/Chitrakala/chitrakala-logo.jpeg",
    detail:
      "Bokakhat Chitrakala Bidyalay gives young learners a welcoming space to explore visual art, creative practice, and expression.",
  },
  {
    slug: "sangeet-kala-academy",
    name: "Sangeet Kala Academy",
    type: "wing",
    description: "Music and cultural education rooted in local heritage.",
    image: "/images/SANGEET/SANGEETKALA.webp",
    detail:
      "Sangeet Kala Academy supports music learning and cultural education rooted in Assam's rich artistic heritage.",
  },
  {
    slug: "prayas-kabya-kanon",
    name: "Prayas Kabya Kanon",
    type: "wing",
    description: "A space for poetry, language, and literary expression.",
    image: "/images/KABYA KANAN/KABYAKANAN.jpg",
    detail:
      "Prayas Kabya Kanon encourages poetry, language, and literary expression, making room for local voices and ideas.",
  },
  {
    slug: "amar-pathar",
    name: "Amar Pathar",
    type: "initiative",
    description: "Community, arts, and cultural preservation initiatives.",
    image: "/images/AAMAR POTHAR/AAMARPOTHAR.jpeg",
    detail:
      "Amar Pathar brings community activity, arts, and cultural preservation together through locally grounded initiatives.",
  },
  {
    slug: "prayas-book-rally",
    name: "Prayas Book Rally",
    type: "initiative",
    description: "A campaign promoting progressive literature and reading culture.",
    image: "/images/Prayas/PRAYAS BOOK RALLY.jpeg",
    detail:
      "The Prayas Book Rally promotes progressive literature and a shared reading culture, bringing books and readers into community spaces.",
  },
  {
    slug: "publications",
    name: "Publications",
    type: "initiative",
    description:
      "In-house publication work supporting writers and public dialogue.",
    image: "/images/Prayas/logo.jpg",
    detail:
      "PACB's in-house publications support writers and invite public dialogue around education, society, literature, and culture.",
  },
];
