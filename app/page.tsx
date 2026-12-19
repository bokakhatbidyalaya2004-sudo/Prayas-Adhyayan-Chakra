import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Feather,
  History,
  HeartHandshake,
  Info,
  Landmark,
  Layers3,
  Monitor,
  Music,
  Newspaper,
  Palette,
  School,
  ShoppingBag,
  Sparkles,
  Users,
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
const wingIcons: Record<string, LucideIcon> = {
  "computer-education-center": Monitor,
  "bokakhat-chitrakala-bidyalay": Palette,
  "sangeet-kala-academy": Music,
  "prayas-kabya-kanon": Feather,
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
  const PortalIcon = portal.type === "wing" ? wingIcons[portal.slug] : undefined;

  return (
    <article className="group overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-card transition hover:-translate-y-1">
      <div className={`relative ${compact ? "h-20 sm:h-48" : "h-48"} overflow-hidden bg-[#fff7f7]`}>
        <Image
          src={portal.image}
          alt={portal.imageAlt ?? `${portal.name} logo`}
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          className={`transition duration-500 group-hover:scale-[1.04] ${portal.imageFit === "contain" ? "object-contain p-2" : "object-cover"}`}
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
          href={`/portals/${portal.slug}`}
          className={compact
            ? "mt-3 inline-flex items-center gap-1 rounded-full bg-leaf px-2 py-2 text-[10px] font-bold text-white transition hover:bg-red-700 sm:mt-5 sm:gap-2 sm:px-5 sm:py-3 sm:text-sm"
            : "mt-4 inline-flex items-center gap-1.5 rounded-full bg-leaf px-3 py-2.5 text-xs font-bold text-white transition hover:bg-red-700 sm:mt-5 sm:gap-2 sm:px-5 sm:py-3 sm:text-sm"}
        >
          Enter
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
                  className="h-[62px] w-[62px] rounded-full border border-ink/10 object-cover"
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
            <div className="grid gap-5 md:grid-cols-2">
              {[
                {
                  name: "Soneswar Narah",
                  role: "Founder of Prayas Adhyayan Chakra",
                  image: "/images/staf/Soneswar_Narah.jpg",
                  text: "Soneswar Narah founded Prayas Adhyayan Chakra in Bokakhat in 1996. The organization continues to advance education and preserve local culture through its schools and community initiatives.",
                },
                {
                  name: "Nijora Borthakur",
                  role: "President of Prayas Adhyayan Chakra",
                  image: "/images/staf/Nijora_Borthakur.jpeg",
                  text: "Nijora Borthakur serves as the President of Prayas Adhyayan Chakra, supporting the organization’s work in education, culture, and community development.",
                },
              ].map((person) => (
                <article key={person.name} className="flex flex-col gap-5 rounded-3xl border border-ink/10 bg-white p-5 sm:flex-row sm:p-7">
                  <Image
                    src={person.image}
                    alt={person.name}
                    width={170}
                    height={190}
                    className="h-44 w-44 shrink-0 self-center rounded-full object-cover object-top"
                  />
                  <div className="self-center">
                    <p className="text-xs font-bold uppercase tracking-wide text-leaf">{person.role}</p>
                    <h3 className="mt-2 text-2xl font-bold text-ink">{person.name}</h3>
                    <p className="mt-3 text-sm leading-6 text-ink/65">{person.text}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer id="contact" className="bg-[#DC2626] py-9 text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <div className="flex items-center gap-3">
            <Image
              src="/images/Prayas/logo.jpg"
              alt=""
              width={42}
              height={42}
              className="h-10 w-10 rounded-full object-cover"
            />
            <p className="text-sm font-bold">Prayas Adhyayan Chakra <span className="block font-normal text-white/80">Bokakhat, Assam · Founded 1996</span></p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm text-white">
            <Link href="/login" className="rounded-full px-3 py-2 transition hover:bg-white/15">Portal login</Link>
            <Link href="/admin" className="rounded-full px-3 py-2 transition hover:bg-white/15">Admin sign in</Link>
            <Link href="/confidential" className="rounded-full px-3 py-2 transition hover:bg-white/15">Confidential area</Link>
            <Link href="#home" className="rounded-full px-3 py-2 transition hover:bg-white/15">Back to top ↑</Link>
            <ConfidentialResolutionDialog />
          </div>
        </div>
      </footer>
    </div>
  );
}
