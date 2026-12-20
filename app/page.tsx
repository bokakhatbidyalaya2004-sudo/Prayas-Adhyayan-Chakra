import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CreditCard,
  Facebook,
  Feather,
  History,
  HeartHandshake,
  Info,
  Instagram,
  Landmark,
  Layers3,
  Mail,
  MapPin,
  Monitor,
  Music,
  Newspaper,
  Palette,
  Phone,
  School,
  ShoppingBag,
  Sparkles,
  Users,
  Youtube,
  type LucideIcon,
} from "lucide-react";
import { NewsFeed } from "@/components/news-feed";
import { SiteHeader } from "@/components/site-header";
import { AchievementCarousel } from "@/components/achievement-carousel";
import { ConfidentialResolutionDialog } from "@/components/confidential-resolution-dialog";
import { portals } from "@/lib/portals";
import type { NewsItem } from "@/lib/news";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function loadNews(): Promise<{
  items: NewsItem[];
  configured: boolean;
  error: string | null;
}> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { items: [], configured: false, error: null };

  const { data, error } = await supabase
    .from("news")
    .select(
      "id, title, category, description, content, image_url, video_url, link_url, created_at",
    )
    .eq("published", true)
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) return { items: [], configured: true, error: error.message };
  return { items: (data ?? []) as NewsItem[], configured: true, error: null };
}

const schools = portals.filter((portal) => portal.type === "school");
const wings = portals.filter((portal) => portal.type === "wing");
const initiatives = portals.filter((portal) => portal.type === "initiative");
const socialLinks: { name: string; href: string; Icon?: LucideIcon }[] = [
  { name: "Facebook", href: "https://www.facebook.com/people/Prayas-Adhyayan-Chakra/100080221380779/", Icon: Facebook },
  { name: "Instagram", href: "https://www.instagram.com/prayasadhyayanchakra/", Icon: Instagram },
  { name: "X", href: "https://x.com/Prayasadyayan" },
  { name: "YouTube", href: "https://www.youtube.com/@PrayasAdyayanChakra", Icon: Youtube },
];
const wingIcons: Record<string, LucideIcon> = {
  "computer-education-center": Monitor,
  "bokakhat-chitrakala-bidyalay": Palette,
  "sangeet-kala-academy": Music,
  "prayas-kabya-kanon": Feather,
};
const initiativeIcons: Record<string, LucideIcon> = {
  "amar-pathar": ShoppingBag,
  "prayas-book-rally": BookOpen,
  publications: Newspaper,
};

function SectionHeading({
  eyebrow,
  eyebrowIcon: EyebrowIcon,
  title,
  icon: Icon,
  copy,
}: {
  eyebrow?: string;
  eyebrowIcon?: LucideIcon;
  title: string;
  icon?: LucideIcon;
  copy?: string;
}) {
  return (
    <div className="mb-8 max-w-2xl">
      {eyebrow && (
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.2em] text-leaf">
          {EyebrowIcon && <EyebrowIcon size={14} aria-hidden="true" />}
          {eyebrow}
        </p>
      )}
      <h2 className="mt-3 flex items-center gap-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
        {Icon && <Icon className="h-6 w-6 shrink-0 text-leaf sm:h-8 sm:w-8" aria-hidden="true" />}
        <span>{title}</span>
      </h2>
      {copy && <p className="mt-3 leading-7 text-ink/65">{copy}</p>}
    </div>
  );
}

function PortalCard({
  portal,
  tag,
  compact = false,
}: {
  portal: (typeof portals)[number];
  tag?: string;
  compact?: boolean;
}) {
  const PortalIcon = portal.type === "wing"
    ? wingIcons[portal.slug]
    : portal.type === "initiative"
      ? initiativeIcons[portal.slug]
      : undefined;
  const portalHref = portal.slug === "amar-pathar"
    ? "/amar-pather"
    : portal.slug === "publications"
      ? "/prayas-publication"
      : `/portals/${portal.slug}`;
  const portalAction = ["amar-pathar", "publications"].includes(portal.slug) ? "Shop now" : "Enter";

  return (
    <article className="group overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-card transition hover:-translate-y-1">
      <div className={`relative ${compact ? "h-20 sm:h-48" : "h-48"} overflow-hidden bg-[#fff7f7]`}>
        <Image
          src={portal.image}
          alt={portal.imageAlt ?? `${portal.name} logo`}
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          className={portal.imageFit === "contain"
            ? "object-contain p-2"
            : "object-cover transition duration-500 group-hover:scale-[1.04]"}
        />
        {tag && (
          <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-leaf">
            {tag}
          </span>
        )}
      </div>
      <div className={compact ? "p-2 sm:p-6" : "p-3 sm:p-6"}>
        {portal.meta && <p className={compact ? "text-[9px] font-semibold uppercase leading-3 text-leaf sm:text-xs sm:leading-normal sm:tracking-wide" : "text-xs font-semibold uppercase tracking-wide text-leaf"}>{portal.meta}</p>}
        <h3 className={`mt-2 flex items-center gap-1.5 font-bold text-ink ${compact ? "text-[11px] leading-4 sm:text-xl sm:leading-normal" : "text-base sm:text-xl"}`}>
          {PortalIcon && <PortalIcon size={compact ? 14 : 18} className="shrink-0 text-leaf" aria-hidden="true" />}
          <span>{portal.name}</span>
        </h3>
        <p className={`mt-2 text-ink/65 ${compact ? "line-clamp-4 text-[10px] leading-4 sm:min-h-[3.5rem] sm:line-clamp-none sm:text-sm sm:leading-6" : "min-h-[3.5rem] text-xs leading-5 sm:text-sm sm:leading-6"}`}>{portal.description}</p>
        <Link
          href={portalHref}
          className={compact
            ? "mt-3 inline-flex items-center gap-1 rounded-full bg-leaf px-2 py-2 text-[10px] font-bold text-white transition hover:bg-red-700 sm:mt-5 sm:gap-2 sm:px-5 sm:py-3 sm:text-sm"
            : "mt-4 inline-flex items-center gap-1.5 rounded-full bg-leaf px-3 py-2.5 text-xs font-bold text-white transition hover:bg-red-700 sm:mt-5 sm:gap-2 sm:px-5 sm:py-3 sm:text-sm"}
        >
          {portalAction}
          <ArrowRight size={compact ? 12 : 14} aria-hidden="true" className="sm:h-4 sm:w-4" />
        </Link>
      </div>
    </article>
  );
}

export default async function HomePage() {
  const news = await loadNews();

  return (
    <div className="page-shell">
      <SiteHeader />
      <main>
        <section id="home" className="section-anchor hero-grid relative">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 sm:py-20 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:py-24">
            <div className="relative z-10">
              <span className="inline-flex items-center gap-2 rounded-full border border-leaf/20 bg-white/75 px-4 py-2 text-xs font-bold uppercase tracking-[.15em] text-leaf">
                <span className="h-2 w-2 rounded-full bg-saffron" />
                Founded in 1996 · Bokakhat, Assam
              </span>
              <h1 className="mt-6 max-w-3xl text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-6xl">
                Education for a more just and <span className="text-leaf">equitable future.</span>
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-7 text-ink/70 sm:text-lg sm:leading-8">
                Prayas Adhyayan Chakra (প্ৰয়াস অধ্যয়ন চক্ৰ, PACB) is a non-profit,
                non-governmental organization working to expand educational
                opportunity and preserve the living cultures of Assam.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="#about"
                  className="inline-flex items-center gap-2 rounded-full bg-leaf px-6 py-3.5 text-sm font-bold text-white transition hover:bg-red-700"
                >
                  Discover our work <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link
                  href="#schools"
                  className="inline-flex items-center gap-2 rounded-full border border-ink/20 bg-white/70 px-6 py-3.5 text-sm font-bold text-ink transition hover:border-leaf hover:text-leaf"
                >
                  Our schools <ArrowDown size={16} aria-hidden="true" />
                </Link>
              </div>
              <div className="mt-10 flex items-center gap-4 border-t border-ink/10 pt-6">
                <Image
                  src="/images/Prayas/logo.jpg"
                  alt="Prayas Adhyayan Chakra logo"
                  width={62}
                  height={62}
                  className="h-[62px] w-[62px] shrink-0 rounded-xl border border-ink/10 bg-white object-contain p-1"
                />
                <p className="max-w-sm text-sm leading-6 text-ink/65">
                  Guided by equality, justice, and fraternity. Rooted in community.
                </p>
              </div>
            </div>
            <div className="relative mx-auto w-full max-w-[560px]">
              <div className="absolute -right-3 -top-4 h-28 w-28 rounded-full bg-saffron/25 blur-2xl" />
              <div className="absolute -bottom-5 -left-4 h-32 w-32 rounded-full bg-leaf/20 blur-2xl" />
              <div className="relative overflow-hidden rounded-[2rem] border-[10px] border-white shadow-2xl">
                <AchievementCarousel />
              </div>
              <div className="pointer-events-none absolute -left-2 top-8 hidden items-center gap-3 rounded-2xl border border-white/80 bg-white/95 p-3 shadow-card sm:flex lg:-left-8">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-leaf">
                  <BookOpen size={20} aria-hidden="true" />
                </span>
                <span className="pr-2">
                  <span className="block text-xs font-bold text-ink">Learning for all</span>
                  <span className="block text-[10px] text-ink/60">Rooted in community</span>
                </span>
              </div>
              <div className="pointer-events-none absolute -bottom-4 right-3 hidden items-center gap-2 rounded-full border border-white/80 bg-white/95 px-4 py-2.5 shadow-card sm:flex">
                <HeartHandshake size={18} className="text-leaf" aria-hidden="true" />
                <span className="text-xs font-bold text-ink">Culture · Care · Opportunity</span>
              </div>
            </div>
          </div>
        </section>

        <section id="news" className="section-anchor bg-[#fff7f7] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <SectionHeading
              title="News & stories"
              icon={Newspaper}
              copy="Stories, videos, and school updates from Prayas Adhyayan Chakra."
            />
            <NewsFeed {...news} />
          </div>
        </section>

        <section id="schools" className="section-anchor py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <SectionHeading
              title="Our schools"
              icon={School}
              copy="Schools shaped around their communities, with dedicated teachers and learning that opens doors."
            />
            <div className="grid grid-cols-3 gap-2 sm:gap-5">
              {schools.map((school) => (
                <PortalCard
                  key={school.slug}
                  portal={school.slug === "bokakhat-jatiya-bidyalay"
                    ? {
                      ...school,
                      image: "/images/SCHOOLS/s1l.png",
                      imageAlt: "Bokakhat Jatiya Bidyalay logo",
                      imageFit: "contain",
                    }
                    : school}
                  compact
                />
              ))}
            </div>
          </div>
        </section>

        <section id="wings" className="section-anchor bg-[#fef2f2] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <SectionHeading
              title="Our wings"
              icon={Layers3}
              copy="Creative and cultural programs where young people can discover new ways to learn and express themselves."
            />
            <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
              {wings.map((wing) => (
                <PortalCard key={wing.slug} portal={wing} tag="PACB wing" />
              ))}
            </div>
          </div>
        </section>

        <section id="initiatives" className="section-anchor py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <SectionHeading
              title="E-commerce & initiatives"
              icon={ShoppingBag}
              copy="Community projects supporting cultural preservation, progressive reading, and public dialogue."
            />
            <div className="grid grid-cols-3 gap-2 sm:gap-5">
              {initiatives.map((initiative) => (
                <PortalCard key={initiative.slug} portal={initiative} compact />
              ))}
            </div>
          </div>
        </section>

        <section id="about" className="section-anchor bg-[#fef2f2] py-16 text-ink sm:py-20">
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <div className="grid gap-12 lg:grid-cols-[.8fr_1.2fr]">
              <div>
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.2em] text-leaf">
                  <Info size={14} aria-hidden="true" />
                  About Prayas
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">A study circle that grew with its community.</h2>
                <p className="mt-5 leading-7 text-ink/70">
                  PACB began as a grassroots study circle serving rural areas
                  around Bokakhat, addressing the educational needs of
                  economically disadvantaged children.
                </p>
                <p className="mt-4 leading-7 text-ink/70">
                  We are committed to preserving and promoting the languages
                  and cultures of Assam&apos;s diverse communities, with
                  particular attention to those historically marginalized and
                  discriminated against.
                </p>
                <p className="mt-4 leading-7 text-ink/70">
                  Through our educational and cultural institutions, we work
                  with communities to improve socio-economic conditions while
                  celebrating their unique cultural heritage.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <span className="rounded-full border border-leaf/20 bg-white px-4 py-2 text-sm">Equality</span>
                  <span className="rounded-full border border-leaf/20 bg-white px-4 py-2 text-sm">Justice</span>
                  <span className="rounded-full border border-leaf/20 bg-white px-4 py-2 text-sm">Fraternity</span>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  { icon: BookOpen, title: "Education", text: "Three schools affiliated to Assam Jatiya Bidyalay, Guwahati." },
                  { icon: Sparkles, title: "Culture", text: "Five programs providing arts and cultural education." },
                  { icon: HeartHandshake, title: "Community", text: "A community library and an art gallery." },
                  { icon: Landmark, title: "Public dialogue", text: "An in-house publication and a progressive book rally." },
                ].map(({ icon: Icon, title, text }) => (
                  <div key={title} className="rounded-3xl border border-leaf/10 bg-white p-6 shadow-card">
                    <Icon className="text-leaf" size={24} aria-hidden="true" />
                    <h3 className="mt-5 text-lg font-bold">{title}</h3>
                    <p className="mt-2 text-sm leading-6 text-ink/65">{text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-16">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-5 sm:grid-cols-4 lg:px-8">
            {[
              ["3", "Schools"],
              ["5", "Cultural programs"],
              ["1996", "Founded"],
              ["28+", "Years of service"],
            ].map(([value, label]) => (
              <div key={label} className="rounded-2xl border border-ink/10 bg-white p-5 text-center sm:p-7">
                <p className="text-3xl font-bold text-leaf sm:text-4xl">{value}</p>
                <p className="mt-2 text-xs font-semibold text-ink/60 sm:text-sm">{label}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[#fff7f7] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <SectionHeading eyebrow="Our journey" eyebrowIcon={History} title="Growing with Bokakhat" />
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              {[
                ["1996", "A grassroots beginning", "PACB began as a grassroots study circle serving rural areas around Bokakhat, addressing the educational needs of economically disadvantaged children."],
                ["Early work", "Opening doors to learning", "Early initiatives included awareness campaigns encouraging students to pursue formal education and textbook distribution drives for families unable to afford educational materials."],
                ["2005", "A school takes shape", "A significant milestone came with the establishment of Bokakhat Jatiya Bidyalay, which has since grown into a network of schools."],
                ["Today", "Learning for every community", "These institutions serve impoverished communities in remote and riverine areas, using scientific and evidence-based educational practices to foster holistic student development."],
              ].map(([year, title, text]) => (
                <article key={year} className="relative rounded-3xl border border-ink/10 bg-white p-6">
                  <p className="text-xs font-bold uppercase tracking-[.16em] text-leaf">{year}</p>
                  <h3 className="mt-3 text-lg font-bold text-ink">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-ink/65">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-20">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 lg:grid-cols-2 lg:px-8">
            <div className="overflow-hidden rounded-[2rem] bg-[#fef2f2]">
              <Image
                src="/images/SCHOOLS/home.jpeg"
                alt="Bokakhat Jatiya Bidyalay campus"
                width={900}
                height={650}
                className="h-72 w-full object-cover sm:h-96"
              />
            </div>
            <div className="self-center">
              <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">Our flagship institution</p>
              <h2 className="mt-3 text-3xl font-bold text-ink">Bokakhat Jatiya Bidyalay</h2>
              <p className="mt-5 leading-7 text-ink/70">
                Established in 2005 near the Agaratoli range of Kaziranga
                National Park, the school provides education from pre-primary
                through Class XII. Students can pursue Science, Humanities,
                and Commerce after matriculation.
              </p>
              <p className="mt-4 leading-7 text-ink/70">
                The school serves 580 students with 32 teachers and
                includes a science laboratory, computer lab, residential
                facilities, and co-curricular learning in Satriya dance, music,
                visual arts, and violin.
              </p>
              <p className="mt-4 leading-7 text-ink/70">
                Students have excelled in the National Children&apos;s Science
                Congress and other state and national competitions, with
                graduates entering institutions such as NLUJA, EFLU, IISER,
                Cotton University, and Guwahati Medical College.
              </p>
              <Link
                href="/portals/bokakhat-jatiya-bidyalay"
                className="mt-6 inline-flex items-center gap-2 font-bold text-leaf hover:underline"
              >
                Visit school portal <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section className="bg-[#fef2f2] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <SectionHeading title="Leadership" icon={Users} />
            <div className="grid gap-4 md:grid-cols-2 sm:gap-5">
              {[
                {
                  name: "Soneswar Narah",
                  role: "Founder of Prayas Adhyayan Chakra",
                  image: "/images/staf/soneswar-narah-portrait.png",
                  text: "Soneswar Narah founded Prayas Adhyayan Chakra in Bokakhat in 1996. The organization continues to advance education and preserve local culture through its schools and community initiatives.",
                },
                {
                  name: "Nijora Borthakur",
                  role: "President of Prayas Adhyayan Chakra",
                  image: "/images/staf/Nijora_Borthakur.jpeg",
                  text: "Nijora Borthakur serves as the President of Prayas Adhyayan Chakra, supporting the organization’s work in education, culture, and community development.",
                },
              ].map((person) => (
                <article key={person.name} className="flex items-start gap-4 rounded-3xl border border-ink/10 bg-white p-4 shadow-card sm:gap-5 sm:p-6">
                  <Image
                    src={person.image}
                    alt={person.name}
                    width={160}
                    height={160}
                    className="h-24 w-24 shrink-0 rounded-2xl object-cover object-top sm:h-36 sm:w-36"
                  />
                  <div className="min-w-0 pt-1">
                    <p className="text-[9px] font-bold uppercase leading-3 tracking-wide text-leaf sm:text-xs sm:leading-normal">{person.role}</p>
                    <h3 className="mt-1 text-base font-bold leading-5 text-ink sm:mt-2 sm:text-2xl sm:leading-tight">{person.name}</h3>
                    <p className="mt-2 text-xs leading-5 text-ink/65 sm:mt-3 sm:text-sm sm:leading-6">{person.text}</p>
                  </div>
                </article>
              ))}
            </div>

            <div className="mt-8">
              <h3 className="mb-4 text-sm font-bold uppercase tracking-[.15em] text-leaf">PACB team</h3>
              <div className="grid grid-cols-4 gap-x-2 gap-y-4 sm:gap-x-5 sm:gap-y-6">
                {[
                  { name: "Inju Ahmed", image: "/images/staf/INJU%20AHMED.jpeg" },
                  { name: "Indeshwar Barua", image: "/images/staf/INDESHWAR%20BARUA.jpeg" },
                  { name: "Gyanabi Saikia", image: "/images/staf/GYANABI%20SAIKIA.jpeg" },
                  { name: "Dilip Phukan", image: "/images/staf/Dilip%20phukan.jpg" },
                  { name: "Binod Sarma", image: "/images/staf/BINOD%20SARMA.jpeg" },
                  { name: "Biju Chautal", image: "/images/staf/biju.jpeg" },
                  { name: "Amar Kakoty", image: "/images/staf/Amar_kakoty.jpg" },
                  { name: "Ajanta Rajkhowa", image: "/images/staf/Ajanta_Rajkhowa.jpg" },
                ].map((person) => (
                  <article key={person.name} className="flex min-w-0 flex-col items-center gap-2 text-center">
                    <Image
                      src={person.image}
                      alt={person.name}
                      width={96}
                      height={96}
                      className="h-14 w-14 rounded-full border-2 border-white object-cover shadow-card sm:h-20 sm:w-20"
                    />
                    <h4 className="text-[9px] font-semibold leading-3 text-ink sm:text-xs sm:leading-4">{person.name}</h4>
                  </article>
                ))}
              </div>
              <article className="mt-6 flex flex-col items-center gap-2 text-center">
                <Image
                  src="/images/staf/harsha-deep-borgohain.jpg"
                  alt="Harsha Deep Borgohain"
                  width={128}
                  height={128}
                  className="h-20 w-20 rounded-full border-2 border-white object-cover shadow-card sm:h-24 sm:w-24"
                />
                <h4 className="text-[10px] font-semibold leading-4 text-ink sm:text-sm">Harsha Deep Borgohain</h4>
              </article>
            </div>
          </div>
        </section>
      </main>
      <footer id="contact" className="relative isolate overflow-hidden bg-[#183b2c] text-white">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#dc2626] via-[#f0d48e] to-[#dc2626]" />
        <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-8 -top-12 h-48 w-48 rounded-full border border-white/10" />
        <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
          <div className="grid grid-cols-2 gap-x-5 gap-y-7 py-8 sm:gap-10 sm:py-12 lg:grid-cols-[1.4fr_.8fr_1fr_.9fr_1.2fr] lg:gap-8 lg:py-16">
            <div className="col-span-2 sm:col-span-1">
              <Link href="#home" className="inline-flex items-center gap-3 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f0d48e]">
                <Image
                  src="/images/Prayas/logo.jpg"
                  alt="Prayas Adhyayan Chakra logo"
                  width={56}
                  height={56}
                  className="h-11 w-11 rounded-xl border border-white/20 bg-white object-contain p-0.5 sm:h-14 sm:w-14"
                />
                <span>
                  <span className="block text-base font-extrabold tracking-tight sm:text-lg">Prayas Adhyayan Chakra</span>
                  <span className="mt-1 block text-[10px] font-bold uppercase tracking-[.2em] text-[#f0d48e]">Education · Culture · Community</span>
                </span>
              </Link>
              <p className="mt-3 max-w-sm text-xs leading-5 text-white/70 sm:mt-5 sm:text-sm sm:leading-6">
                Working for equitable education and the preservation of Assam&apos;s living cultures since 1996.
              </p>
              <p className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-white/85 sm:mt-4 sm:text-sm">
                <Landmark size={16} className="text-[#f0d48e]" aria-hidden="true" />
                Bokakhat, Assam
              </p>
              <div className="mt-4">
                <p className="text-[9px] font-bold uppercase tracking-[.16em] text-white/55">Follow Prayas</p>
                <div className="mt-2 flex items-center gap-2">
                  {socialLinks.map(({ name, href, Icon }) => (
                    <a
                      key={name}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Prayas Adhyayan Chakra on ${name}`}
                      title={name}
                      className="grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-white/5 text-white/80 transition hover:border-[#f0d48e]/60 hover:bg-white/10 hover:text-[#f0d48e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d48e]"
                    >
                      {Icon ? <Icon size={15} aria-hidden="true" /> : <span className="text-sm font-extrabold" aria-hidden="true">X</span>}
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <nav aria-label="Explore Prayas">
              <h2 className="text-xs font-extrabold uppercase tracking-[.18em] text-[#f0d48e]">Explore</h2>
              <ul className="mt-3 space-y-2 text-xs text-white/75 sm:mt-4 sm:space-y-3 sm:text-sm">
                <li><Link href="#about" className="transition hover:text-white">About PACB</Link></li>
                <li><Link href="#schools" className="transition hover:text-white">Our schools</Link></li>
                <li><Link href="#wings" className="transition hover:text-white">Wings and programs</Link></li>
                <li><Link href="#news" className="transition hover:text-white">News and updates</Link></li>
              </ul>
            </nav>

            <nav aria-label="Prayas initiatives">
              <h2 className="text-xs font-extrabold uppercase tracking-[.18em] text-[#f0d48e]">Initiatives</h2>
              <ul className="mt-3 space-y-2 text-xs text-white/75 sm:mt-4 sm:space-y-3 sm:text-sm">
                {initiatives.map((initiative) => {
                  const href = initiative.slug === "amar-pathar"
                    ? "/amar-pather"
                    : initiative.slug === "publications"
                      ? "/prayas-publication"
                      : initiative.slug === "prayas-book-rally"
                        ? "/prayas-book-rally"
                        : `/portals/${initiative.slug}`;
                  const label = initiative.slug === "publications" ? "Prayas Publication" : initiative.name;
                  return <li key={initiative.slug}><Link href={href} className="transition hover:text-white">{label}</Link></li>;
                })}
              </ul>
            </nav>

            <nav aria-label="Account and administration">
              <h2 className="text-xs font-extrabold uppercase tracking-[.18em] text-[#f0d48e]">Account</h2>
              <ul className="mt-3 space-y-2 text-xs text-white/75 sm:mt-4 sm:space-y-3 sm:text-sm">
                <li><Link href="/login" className="transition hover:text-white">Portal login</Link></li>
                <li><Link href="/admin" className="transition hover:text-white">Admin sign in</Link></li>
                <li><Link href="/confidential" className="transition hover:text-white">Confidential area</Link></li>
              </ul>
              <div className="mt-4"><ConfidentialResolutionDialog /></div>
            </nav>

            <section aria-labelledby="footer-contact-heading">
              <h2 id="footer-contact-heading" className="text-xs font-extrabold uppercase tracking-[.18em] text-[#f0d48e]">Contact us</h2>
              <p className="mt-2 text-xs leading-5 text-white/65 sm:mt-4 sm:text-sm sm:leading-6">Questions about Prayas? Get in touch.</p>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-white/80 sm:flex-col sm:gap-3 sm:text-sm">
                <li>
                  <a href="tel:+916000803714" className="inline-flex items-center gap-2 transition hover:text-white">
                    <Phone size={15} className="shrink-0 text-[#f0d48e]" aria-hidden="true" />
                    +91 60008 03714
                  </a>
                </li>
                <li>
                  <a href="mailto:prayasadyayanchakra@gmail.com" className="inline-flex items-center gap-2 break-all transition hover:text-white">
                    <Mail size={15} className="shrink-0 text-[#f0d48e]" aria-hidden="true" />
                    prayasadyayanchakra@gmail.com
                  </a>
                </li>
                <li>
                  <a href="https://maps.app.goo.gl/JZJSSCbz2iC5QuYE6" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 transition hover:text-white">
                    <MapPin size={15} className="shrink-0 text-[#f0d48e]" aria-hidden="true" />
                    Bokakhat, Assam · View map
                  </a>
                </li>
              </ul>
            </section>
          </div>

          <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-white/5 p-3 sm:mb-5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:p-5">
            <div className="flex items-start gap-3">
              <CreditCard size={19} className="mt-0.5 shrink-0 text-[#f0d48e]" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-bold text-white">SBIePay payment gateway</h2>
                <p className="mt-1 text-xs leading-5 text-white/65">Gateway integration is pending. Online payments and checkout are currently unavailable.</p>
              </div>
            </div>
            <span className="w-fit rounded-full border border-[#f0d48e]/30 bg-[#f0d48e]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-[#f0d48e]">Integration pending</span>
          </div>

          <div className="flex flex-col gap-3 border-t border-white/15 py-4 text-[11px] text-white/60 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-5 sm:text-xs">
            <p>&copy; {new Date().getFullYear()} Prayas Adhyayan Chakra. All rights reserved.</p>
            <nav aria-label="Policies" className="flex items-center gap-4">
              <Link href="/privacy-policy" className="transition hover:text-white">Privacy policy</Link>
              <Link href="/refund-policy" className="transition hover:text-white">Refund policy</Link>
            </nav>
            <div className="flex items-center gap-2">
              <a
                href="https://www.ashishalamkabir.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1.5 pl-1.5 pr-3 transition hover:border-white/30 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d48e]"
                aria-label="Created by Ashish Alam Kabir; open creator website in a new tab"
              >
                <Image
                  src="/images/ashish-alam-kabir.png"
                  alt=""
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-full border border-white/20 object-cover"
                />
                <span>
                  <span className="block text-[9px] font-bold uppercase tracking-[.15em] text-[#f0d48e]">Created by</span>
                  <span className="mt-0.5 block text-xs font-semibold text-white/90">Ashish Alam Kabir</span>
                </span>
                <ArrowUpRight size={13} className="ml-1 text-white/65" aria-hidden="true" />
              </a>
              <a
                href="https://www.instagram.com/atheist_arian/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Ashish Alam Kabir on Instagram; opens in a new tab"
                title="Ashish Alam Kabir on Instagram"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/5 text-white/75 transition hover:border-[#f0d48e]/60 hover:bg-white/10 hover:text-[#f0d48e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d48e]"
              >
                <Instagram size={17} aria-hidden="true" />
              </a>
            </div>
            <Link href="#home" className="inline-flex w-fit items-center gap-2 font-semibold text-white/75 transition hover:text-white">
              Back to top <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
