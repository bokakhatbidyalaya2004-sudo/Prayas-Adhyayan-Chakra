export type Portal = {
  slug: string;
  name: string;
  type: "school" | "wing" | "initiative";
  description: string;
  image: string;
  imageAlt?: string;
  imageFit?: "cover" | "contain";
  detail: string;
  colorTheme?: "red" | "green" | "blue";
  meta?: string;
  facts?: { label: string; value: string }[];
  highlights?: string[];
  leadership?: {
    name: string;
    role: string;
    email?: string;
    image: string;
  }[];
};

export const portals: Portal[] = [
  {
    slug: "bokakhat-jatiya-bidyalay",
    name: "Bokakhat Jatiya Bidyalay",
    type: "school",
    colorTheme: "red",
    description:
      "PACB's flagship school, offering academic streams, modern labs, residential support, and a strong co-curricular program.",
    image: "/images/SCHOOLS/s1l.png",
    imageAlt: "Bokakhat Jatiya Bidyalay logo",
    imageFit: "contain",
    detail: [
      "Established in 2005, Bokakhat Jatiya Bidyalay represents the culmination of PACB's early educational outreach efforts and serves as the cornerstone for all our subsequent initiatives. Located near the Agaratoli range of Kaziranga National Park, the school provides comprehensive education from pre-primary through Class XII, with post-matriculation students offered choices among Science, Humanities, and Commerce streams. The institution currently serves 580 students, with a dedicated teaching faculty of 32 educators committed to academic excellence and holistic development.",
      "Bokakhat Jatiya Bidyalay is equipped with modern educational amenities, including a fully functional science laboratory and computer lab, ensuring students receive quality technical education alongside traditional academics. The saha-pathyokrom (co-curricular program) offers students diverse creative options including Satriya classical dance, music, visual arts, and violin, enabling seamless integration of artistic expression with conventional academic learning. The school also provides residential facilities for students who require accommodation.",
      "Our approach emphasizes comprehensive mentorship that nurtures both intellectual growth and cultural awareness. This methodology has yielded remarkable results, with BJB students consistently excelling in prestigious competitions, including the National Children's Science Congress and other state and national-level contests. Academic performance remains consistently strong, with students achieving excellent results in their matriculation and higher secondary examinations. Many graduates have gained admission to renowned institutions such as the National Law University and Judicial Academy Assam (NLUJA), English and Foreign Languages University (EFLU), Indian Institute of Science Education and Research (IISER), Cotton University, and Guwahati Medical College, among others.",
      "Bokakhat Jatiya Bidyalay continues to embody PACB's vision of providing quality education that empowers students from marginalized communities to achieve their full potential while maintaining strong connections to their roots.",
    ].join("\n\n"),
    meta: "Est. 2005 · Pre-primary to XII",
    facts: [
      { label: "Established", value: "2005" },
      { label: "Classes", value: "Pre-primary–XII" },
      { label: "Students", value: "580" },
      { label: "Teachers", value: "32" },
    ],
    highlights: [
      "Science, Humanities, and Commerce streams after matriculation.",
      "Science and computer laboratories, with residential facilities.",
      "Co-curricular learning in Satriya dance, music, visual arts, and violin.",
      "Students have taken part in the National Children's Science Congress and other state and national competitions.",
    ],
    leadership: [
      {
        name: "Inju Ahmed",
        role: "Principal",
        email: "injuahmedbjb@gmail.com",
        image: "/images/staf/INJU AHMED.jpeg",
      },
    ],
  },
  {
    slug: "mohuramukh-jatiya-bidyalay",
    name: "Mohuramukh Jatiya Bidyalay",
    type: "school",
    colorTheme: "green",
    description:
      "Founded to address the educational requirements of the Mohuramukh region with dedicated teaching and community-focused schooling.",
    image: "/images/SCHOOLS/s2l.jpg",
    imageFit: "contain",
    detail:
      "Established in 2015, Mohuramukh Jatiya Bidyalay was founded to address the educational requirements of the Mohuramukh region. The school provides education from pre-primary through Class X, currently accommodating 400 students with a teaching staff of 20 dedicated educators.",
    meta: "Est. 2015 · Pre-primary to X",
    facts: [
      { label: "Established", value: "2015" },
      { label: "Classes", value: "Pre-primary–X" },
      { label: "Students", value: "400" },
      { label: "Teachers", value: "20" },
    ],
    highlights: [
      "Founded to address the educational needs of the Mohuramukh region.",
      "Dedicated teaching and community-focused schooling.",
    ],
    leadership: [
      {
        name: "Indeshwar Baruah",
        role: "Director",
        image: "/images/staf/INDESHWAR BARUA.jpeg",
      },
      {
        name: "Gyanabi Saikia",
        role: "Headmistress",
        email: "gyanabi.saikia@gmail.com",
        image: "/images/staf/GYANABI SAIKIA.jpeg",
      },
    ],
  },
  {
    slug: "brahmaputra-jatiya-bidyalay",
    name: "Brahmaputra Jatiya Bidyalay",
    type: "school",
    colorTheme: "blue",
    description:
      "Located along the banks of the Dhansiri River in Rongagora, the school delivers comprehensive education to the local community.",
    image: "/images/SCHOOLS/s2l.jpg",
    imageFit: "contain",
    detail: [
      "Brahmaputra Jatiya Bidyalay is located along the banks of the Dhansiri River in Rongagora and delivers comprehensive education to the local community.",
      "The school supports children from pre-primary to Class X and continues PACB's work among riverine and rural communities.",
    ].join("\n\n"),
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
    leadership: [
      {
        name: "Binod Sarma",
        role: "Headmaster",
        email: "binodjaan83@gmail.com",
        image: "/images/staf/BINOD SARMA.jpeg",
      },
    ],
  },
  {
    slug: "computer-education-center",
    name: "Computer Education Center",
    type: "wing",
    description: "Technology learning that supports modern education.",
    image: "/images/COMPUTER/COMPUTERLOGO.jpg",
    imageAlt: "Computer Education Center logo",
    imageFit: "contain",
    detail:
      "The Computer Education Center helps learners build practical digital skills that support their education and participation in a changing world.",
  },
  {
    slug: "bokakhat-chitrakala-bidyalay",
    name: "Bokakhat Chitrakala Bidyalay",
    type: "wing",
    description: "Arts education and visual expression for young learners.",
    image: "/images/Chitrakala/chitrakala-logo.jpeg",
    imageAlt: "Bokakhat Chitrakala Bidyalay logo",
    imageFit: "contain",
    detail:
      "Bokakhat Chitrakala Bidyalay gives young learners a welcoming space to explore visual art, creative practice, and expression.",
  },
  {
    slug: "sangeet-kala-academy",
    name: "Sangeet Kala Academy",
    type: "wing",
    description: "Music and cultural education rooted in local heritage.",
    image: "/images/SANGEET/SANGEETKALA.webp",
    imageAlt: "Sangeet Kala Academy logo",
    imageFit: "contain",
    detail:
      "Sangeet Kala Academy supports music learning and cultural education rooted in Assam's rich artistic heritage.",
  },
  {
    slug: "prayas-kabya-kanon",
    name: "Prayas Kabya Kanon",
    type: "wing",
    description: "A space for poetry, language, and literary expression.",
    image: "/images/KABYA KANAN/KABYAKANAN.jpg",
    imageAlt: "Prayas Kabya Kanon program",
    imageFit: "contain",
    detail:
      "Prayas Kabya Kanon encourages poetry, language, and literary expression, making room for local voices and ideas.",
  },
  {
    slug: "amar-pathar",
    name: "Amar Pather",
    type: "initiative",
    description: "An online marketplace for locally made and grown products from Assam.",
    image: "/images/AAMAR POTHAR/AAMARPOTHAR.jpeg",
    imageFit: "contain",
    detail:
      "Amar Pather brings Assam's handloom, food, tea, and handicrafts to more people while supporting local makers and growers.",
  },
  {
    slug: "prayas-book-rally",
    name: "Prayas Book Rally",
    type: "initiative",
    description: "A campaign promoting progressive literature and reading culture.",
    image: "/images/Prayas/PRAYAS BOOK RALLY.jpeg",
    imageFit: "contain",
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
    imageFit: "contain",
    detail:
      "PACB's in-house publications support writers and invite public dialogue around education, society, literature, and culture.",
  },
];
