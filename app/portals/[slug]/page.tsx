import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { portals, type Portal } from "@/lib/portals";

function SchoolPortal({ portal }: { portal: Portal }) {
  return (
    <main className="min-h-screen bg-cream px-5 py-8 sm:py-12">
      <div className="mx-auto max-w-7xl">
        <Link href="/#schools" className="inline-flex items-center gap-2 text-sm font-bold text-leaf hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> Back to schools
        </Link>

        <section className="mt-7 grid overflow-hidden rounded-[2rem] border border-ink/10 bg-white shadow-card lg:grid-cols-2">
          <div className="relative min-h-[260px] bg-[#e6e9df] sm:min-h-[420px]">
            <Image
              src={portal.image}
              alt={portal.imageAlt ?? `${portal.name} ${portal.imageFit === "contain" ? "logo" : "campus"}`}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className={portal.imageFit === "contain" ? "object-contain p-8" : "object-cover"}
            />
          </div>
          <div className="flex flex-col justify-center p-6 sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">Prayas Adhyayan Chakra · School</p>
            <h1 className="mt-3 text-3xl font-bold leading-tight text-ink sm:text-5xl">{portal.name}</h1>
            {portal.meta && <p className="mt-3 text-sm font-semibold text-ink/55">{portal.meta}</p>}
            <p className="mt-6 max-w-2xl text-base leading-7 text-ink/70 sm:text-lg sm:leading-8">{portal.detail}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/apply" className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-bold text-white transition hover:bg-leaf">
                Apply for admission <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/login" className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-5 py-3 text-sm font-bold text-ink transition hover:border-leaf hover:text-leaf">
                Student / staff login
              </Link>
            </div>
          </div>
        </section>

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

        <div className="mt-10 border-t border-ink/10 pt-6">
          <Link href="/#news" className="inline-flex items-center gap-2 text-sm font-bold text-leaf hover:underline">
            See PACB news and updates <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </main>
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
  const portal = portals.find((item) => item.slug === slug);
  if (!portal) notFound();
  if (portal.type === "school") return <SchoolPortal portal={portal} />;

  return (
    <main className="min-h-screen bg-cream px-5 py-8 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <Link href="/#schools" className="inline-flex items-center gap-2 text-sm font-bold text-leaf hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> Back to Prayas
        </Link>
        <div className="mt-8 overflow-hidden rounded-[2rem] border border-ink/10 bg-white shadow-card">
          <div className="relative h-64 bg-[#e6e9df] sm:h-[420px]">
            <Image src={portal.image} alt={`${portal.name}`} fill priority sizes="100vw" className="object-cover" />
          </div>
          <div className="p-6 sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">
              {portal.type === "wing" ? "PACB wing" : "PACB initiative"}
            </p>
            <h1 className="mt-3 text-3xl font-bold text-ink sm:text-5xl">{portal.name}</h1>
            {portal.meta && <p className="mt-3 text-sm font-semibold text-ink/55">{portal.meta}</p>}
            <p className="mt-6 max-w-3xl text-lg leading-8 text-ink/70">{portal.detail}</p>
            <p className="mt-4 max-w-3xl leading-7 text-ink/65">
              This portal is part of Prayas Adhyayan Chakra&apos;s community work
              in education, culture, and learning. Check the News section for
              the latest updates and stories.
            </p>
            <Link href="/#news" className="mt-7 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-bold text-white hover:bg-leaf">
              See latest updates <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
