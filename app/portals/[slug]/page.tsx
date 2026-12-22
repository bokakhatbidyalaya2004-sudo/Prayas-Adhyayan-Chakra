import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, Palette } from "lucide-react";
import { portals, type Portal } from "@/lib/portals";
import { ExpandableText } from "@/components/expandable-text";
import { SchoolFeeStructure } from "@/components/school-fee-structure";
import { SchoolFeeBreakdown } from "@/components/school-fee-breakdown";
import { SchoolNotifications } from "@/components/school-notifications";
import { ChitrakalaAdmissionButton } from "@/components/chitrakala-admission-button";
import { ChitrakalaAdmissionForm } from "@/components/chitrakala-admission-form";
import { ChitrakalaFeeStructure } from "@/components/chitrakala-fee-structure";
import { ChitrakalaArtGallery } from "@/components/chitrakala-art-gallery";
import { SangeetAdmissionButton } from "@/components/sangeet-admission-button";
import { SangeetAdmissionForm } from "@/components/sangeet-admission-form";
import { SangeetFeeStructure } from "@/components/sangeet-fee-structure";
import { SangeetPublicGallery } from "@/components/sangeet-public-gallery";
import { KabyaKanonAdmissionButton } from "@/components/kabya-kanon-admission-button";
import { KabyaKanonAdmissionForm } from "@/components/kabya-kanon-admission-form";
import { KabyaKanonFeeStructure } from "@/components/kabya-kanon-fee-structure";
import { KabyaKanonPublicGallery } from "@/components/kabya-kanon-public-gallery";
import { SiteHeader } from "@/components/site-header";

export const dynamic = "force-dynamic";

function SchoolPortal({ portal }: { portal: Portal }) {
  return (
    <div data-school-theme={portal.colorTheme ?? "red"} className="min-h-screen bg-cream">
      <SiteHeader schoolSlug={portal.slug} />
      <main id="school-home" className="section-anchor min-h-screen bg-cream px-5 py-8 sm:py-12">
        <div className="mx-auto max-w-7xl">
        <section className="relative isolate mt-5 grid grid-cols-1 overflow-hidden rounded-[2rem] border border-ink/10 bg-white shadow-card sm:grid-cols-[minmax(0,1fr)_minmax(90px,0.4fr)] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          {portal.imageFit === "contain" && (
            <div className="pointer-events-none absolute right-0 top-0 h-44 w-44 opacity-[.08] sm:hidden">
              <Image
                src={portal.image}
                alt=""
                fill
                sizes="176px"
                className="object-contain"
              />
            </div>
          )}
          <div className="relative z-10 flex flex-col justify-center p-4 sm:p-7 lg:p-8">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">Prayas Adhyayan Chakra · School</p>
            <h1 className="mt-2 text-2xl font-bold leading-tight text-ink sm:text-4xl">{portal.name}</h1>
            {portal.meta && <p className="mt-2 text-sm font-semibold text-ink/55">{portal.meta}</p>}
            <p className="mt-4 max-w-2xl text-sm leading-6 text-ink/70 sm:text-base sm:leading-7">{portal.description}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={`/apply?school_id=${encodeURIComponent(portal.slug)}`} className="inline-flex items-center gap-2 rounded-full bg-leaf px-4 py-2.5 text-sm font-bold text-white transition hover:bg-leaf/90">
                Apply for admission <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/login" className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-4 py-2.5 text-sm font-bold text-ink transition hover:border-leaf hover:text-leaf">
                Student / staff login
              </Link>
            </div>
          </div>
          <div className={`relative min-h-[160px] bg-white sm:min-h-[220px] lg:min-h-[260px] ${portal.imageFit === "contain" ? "hidden sm:block" : ""}`}>
            <Image
              src={portal.image}
              alt={portal.imageAlt ?? `${portal.name} ${portal.imageFit === "contain" ? "logo" : "campus"}`}
              fill
              priority
              sizes="(max-width: 640px) 30vw, (max-width: 1024px) 28vw, 40vw"
              className={portal.imageFit === "contain" ? "object-contain p-2 sm:p-4 lg:p-6" : "object-cover"}
            />
          </div>
        </section>

        <SchoolNotifications schoolId={portal.slug} />

        {portal.facts?.length ? (
          <section className="mt-8" aria-labelledby="school-facts">
            <h2 id="school-facts" className="text-2xl font-bold text-ink">School at a glance</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {portal.facts.map(({ label, value }) => (
                <div key={label} className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">{label}</p>
                  <p className="mt-2 text-lg font-bold text-leaf sm:text-xl">{value}</p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <SchoolFeeStructure schoolId={portal.slug} />
        <SchoolFeeBreakdown schoolId={portal.slug} />

        {portal.leadership?.length ? (
          <section className="mt-10" aria-labelledby="school-principal">
            <h2 id="school-principal" className="text-2xl font-bold text-ink">School leadership</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {portal.leadership.map((leader) => (
                <div key={leader.name} className="flex flex-col gap-5 rounded-3xl border border-ink/10 bg-white p-5 sm:flex-row sm:items-center sm:p-7">
                  <Image
                    src={leader.image}
                    alt={leader.name}
                    width={144}
                    height={144}
                    className="h-36 w-36 shrink-0 self-center rounded-full object-cover object-top"
                  />
                  <div className="text-center sm:text-left">
                    <p className="text-xs font-bold uppercase tracking-wide text-leaf">{leader.role}</p>
                    <h3 className="mt-2 text-2xl font-bold text-ink">{leader.name}</h3>
                    {leader.email && (
                      <a
                        href={`mailto:${leader.email}`}
                        className="mt-2 inline-block text-sm font-semibold text-leaf hover:underline"
                      >
                        {leader.email}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section className="mt-10" aria-labelledby="school-overview">
          <h2 id="school-overview" className="text-2xl font-bold text-ink sm:text-3xl">About {portal.name}</h2>
          <div className="mt-4">
            <ExpandableText text={portal.detail} />
          </div>
        </section>

        <div className="mt-10 border-t border-ink/10 pt-6">
          <Link href="/#news" className="inline-flex items-center gap-2 text-sm font-bold text-leaf hover:underline">
            See PACB news and updates <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>

        {portal.highlights?.length ? (
          <section className="mt-10" aria-labelledby="school-highlights">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">Learning and school life</p>
            <h2 id="school-highlights" className="mt-2 text-2xl font-bold text-ink sm:text-3xl">What students can explore</h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {portal.highlights.map((highlight) => (
                <li key={highlight} className="rounded-2xl border border-ink/10 bg-white p-5 leading-6 text-ink/70">
                  {highlight}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        </div>
      </main>
    </div>
  );
}

function WingPortal({ portal }: { portal: Portal }) {
  const isChitrakala = portal.slug === "bokakhat-chitrakala-bidyalay";
  const isSangeet = portal.slug === "sangeet-kala-academy";
  const isKabyaKanon = portal.slug === "prayas-kabya-kanon";
  return (
    <div className="min-h-screen bg-cream">
      <SiteHeader backLink={{ href: "/#wings", label: "Back to wings" }} wingSlug={isChitrakala || isSangeet || isKabyaKanon ? portal.slug : undefined} />
      <main className="min-h-screen bg-cream px-5 py-8 sm:py-12">
        <div className="mx-auto max-w-7xl">
          <section id={isChitrakala ? "chitrakala-home" : isSangeet ? "sangeet-home" : isKabyaKanon ? "kabya-kanon-home" : undefined} className="scroll-mt-24 grid grid-cols-[minmax(0,1fr)_minmax(90px,0.4fr)] overflow-hidden rounded-[2rem] border border-ink/10 bg-white shadow-card lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
            <div className="flex flex-col justify-center p-4 sm:p-7 lg:p-8">
              <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">PACB wing</p>
              <h1 className="mt-2 text-2xl font-bold leading-tight text-ink sm:text-4xl">{portal.name}</h1>
              <p className="mt-2 text-sm font-semibold text-ink/55">{portal.description}</p>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-ink/70 sm:text-base sm:leading-7">{portal.detail}</p>
              {isChitrakala ? (
                <div className="mt-5 flex flex-wrap gap-3">
                  <ChitrakalaAdmissionButton />
                  <Link href="/#news" className="inline-flex w-fit items-center gap-2 rounded-full border border-ink/15 px-4 py-2.5 text-sm font-bold text-ink transition hover:border-leaf hover:text-leaf">
                    See latest updates <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                  <Link href="#chitrakala-creations" className="inline-flex w-fit items-center gap-2 rounded-full border border-ink/15 px-4 py-2.5 text-sm font-bold text-ink transition hover:border-leaf hover:text-leaf">
                    Art <Palette size={16} aria-hidden="true" />
                  </Link>
                </div>
              ) : isSangeet ? (
                <div className="mt-5 flex flex-wrap gap-3">
                  <SangeetAdmissionButton />
                  <Link href="#sangeet-fees" className="inline-flex w-fit items-center gap-2 rounded-full border border-ink/15 px-4 py-2.5 text-sm font-bold text-ink transition hover:border-leaf hover:text-leaf">
                    Fee Structure <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link href="/login" className="inline-flex w-fit items-center gap-2 rounded-full border border-ink/15 px-4 py-2.5 text-sm font-bold text-ink transition hover:border-leaf hover:text-leaf">
                    Student login <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              ) : isKabyaKanon ? (
                <div className="mt-5 flex flex-wrap gap-3">
                  <KabyaKanonAdmissionButton />
                  <Link href="#kabya-kanon-fees" className="inline-flex w-fit items-center gap-2 rounded-full border border-ink/15 px-4 py-2.5 text-sm font-bold text-ink transition hover:border-leaf hover:text-leaf">
                    Fee Structure <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link href="/login" className="inline-flex w-fit items-center gap-2 rounded-full border border-ink/15 px-4 py-2.5 text-sm font-bold text-ink transition hover:border-leaf hover:text-leaf">
                    Student login <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <Link href="/#news" className="mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-leaf px-4 py-2.5 text-sm font-bold text-white transition hover:bg-leaf/90">
                  See latest updates <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              )}
            </div>
            <div className="relative min-h-[160px] bg-white sm:min-h-[220px] lg:min-h-[260px]">
              <Image
                src={portal.image}
                alt={portal.imageAlt ?? `${portal.name} ${portal.imageFit === "contain" ? "logo" : "program"}`}
                fill
                priority
                sizes="(max-width: 640px) 30vw, (max-width: 1024px) 28vw, 40vw"
                className={portal.imageFit === "contain" ? "object-contain p-2 sm:p-4 lg:p-6" : "object-cover"}
              />
            </div>
          </section>
          {isChitrakala && (
            <>
              <ChitrakalaAdmissionForm />
              <ChitrakalaFeeStructure />
              <section id="chitrakala-about" className="mt-8 scroll-mt-24 rounded-[2rem] border border-ink/10 bg-white p-5 shadow-card sm:p-8" aria-labelledby="chitrakala-about-title">
                <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">About the school</p>
                <h2 id="chitrakala-about-title" className="mt-2 text-2xl font-bold text-ink sm:text-3xl">About Us</h2>
                <p className="mt-4 max-w-3xl text-sm leading-7 text-ink/70 sm:text-base">{portal.detail}</p>
              </section>
              <ChitrakalaArtGallery />
            </>
          )}
          {isSangeet && (
            <>
              <SangeetAdmissionForm />
              <SangeetFeeStructure />
              <section id="sangeet-about" className="mt-8 scroll-mt-24 rounded-[2rem] border border-ink/10 bg-white p-5 shadow-card sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">About the academy</p>
                <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">About Us</h2>
                <p className="mt-4 max-w-3xl text-sm leading-7 text-ink/70 sm:text-base">{portal.detail}</p>
              </section>
              <SangeetPublicGallery />
            </>
          )}
          {isKabyaKanon && (
            <>
              <KabyaKanonAdmissionForm />
              <KabyaKanonFeeStructure />
              <section id="kabya-kanon-about" className="mt-8 scroll-mt-24 rounded-[2rem] border border-ink/10 bg-white p-5 shadow-card sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">About the academy</p>
                <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">About Us</h2>
                <p className="mt-4 max-w-3xl text-sm leading-7 text-ink/70 sm:text-base">{portal.detail}</p>
              </section>
              <KabyaKanonPublicGallery />
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export function generateStaticParams() {
  return portals.map(({ slug }) => ({ slug }));
}

export default async function PortalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (slug === "amar-pathar") redirect("/amar-pather");
  if (slug === "prayas-book-rally") redirect("/prayas-book-rally");
  if (slug === "publications") redirect("/prayas-publication");
  const portal = portals.find((item) => item.slug === slug);
  if (!portal) notFound();
  if (portal.type === "school") return <SchoolPortal portal={portal} />;
  if (portal.type === "wing") return <WingPortal portal={portal} />;

  return (
    <div className="min-h-screen bg-cream">
      <SiteHeader />
      <main className="min-h-screen bg-cream px-5 py-8 sm:py-12">
        <div className="mx-auto max-w-5xl">
        <Link href="/#schools" className="inline-flex items-center gap-2 text-sm font-bold text-leaf hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> Back to Prayas
        </Link>
        <div className="mt-8 overflow-hidden rounded-[2rem] border border-ink/10 bg-white shadow-card">
          <div className="relative h-64 bg-white sm:h-[420px]">
            <Image src={portal.image} alt={`${portal.name}`} fill priority sizes="100vw" className="object-cover" />
          </div>
          <div className="p-6 sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">PACB initiative</p>
            <h1 className="mt-3 text-3xl font-bold text-ink sm:text-5xl">{portal.name}</h1>
            {portal.meta && <p className="mt-3 text-sm font-semibold text-ink/55">{portal.meta}</p>}
            <p className="mt-6 max-w-3xl text-lg leading-8 text-ink/70">{portal.detail}</p>
            <p className="mt-4 max-w-3xl leading-7 text-ink/65">
              This portal is part of Prayas Adhyayan Chakra&apos;s community work
              in education, culture, and learning. Check the News section for
              the latest updates and stories.
            </p>
            <Link href="/#news" className="mt-7 inline-flex items-center gap-2 rounded-full bg-leaf px-6 py-3.5 text-sm font-bold text-white hover:bg-red-700">
              See latest updates <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
        </div>
      </main>
    </div>
  );
}
