"use client";

import Image from "next/image";
import {
  ArrowUpRight,
  Briefcase,
  Building,
  CalendarDays,
  Clapperboard,
  Cpu,
  Flag,
  Globe,
  Heart,
  LayoutGrid,
  Leaf,
  MapPin,
  Microscope,
  Scale,
  Trophy,
  UserCheck,
  ExternalLink,
  Play,
} from "lucide-react";
import { useMemo, useState } from "react";
import { NEWS_CATEGORIES, NewsItem, safeHttpUrl, youtubeEmbedUrl } from "@/lib/news";

const categoryIcons = {
  All: LayoutGrid,
  Politics: Scale,
  Sports: Trophy,
  Assam: MapPin,
  National: Flag,
  International: Globe,
  Entertainment: Clapperboard,
  Technology: Cpu,
  Business: Briefcase,
  Health: Heart,
  Science: Microscope,
  Environment: Leaf,
  Government: Building,
  Employment: UserCheck,
};

function NewsCard({ item }: { item: NewsItem }) {
  const video = youtubeEmbedUrl(item.video_url);
  const image = safeHttpUrl(item.image_url);
  const link = safeHttpUrl(item.link_url);

  return (
    <article className="group overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-card transition hover:-translate-y-1">
      <div className="relative aspect-[16/9] overflow-hidden bg-[#fff5f6]">
        {video ? (
          <iframe
            src={video}
            title={item.title}
            className="absolute inset-0 h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : image ? (
          <Image
            src={image}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            unoptimized
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-[#dce8dc] to-[#fff0f2]">
            <Image
              src="/images/Prayas/logo.jpg"
              alt=""
              width={76}
              height={76}
              className="h-16 w-16 rounded-full object-cover opacity-70"
            />
            <Play className="absolute h-7 w-7 text-leaf/70" />
          </div>
        )}
        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold uppercase tracking-[.12em] text-leaf">
          {item.category}
        </span>
      </div>
      <div className="p-3 sm:p-6">
        <div className="mb-2 flex items-center gap-1.5 text-[10px] text-ink/50 sm:mb-3 sm:gap-2 sm:text-xs">
          <CalendarDays size={12} aria-hidden="true" className="sm:h-[14px] sm:w-[14px]" />
          <time dateTime={item.created_at}>
            {new Date(item.created_at).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </time>
        </div>
        <h3 className="text-base font-bold leading-snug text-ink sm:text-xl">{item.title}</h3>
        <p className="mt-2 text-xs leading-5 text-ink/65 sm:text-sm sm:leading-6">{item.description}</p>
        {item.content && (
          <p className="mt-3 line-clamp-3 text-xs leading-5 text-ink/75 sm:text-sm sm:leading-6">
            {item.content}
          </p>
        )}
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-leaf hover:underline sm:mt-5 sm:gap-2 sm:text-sm"
          >
            Read more <ExternalLink size={13} aria-hidden="true" className="sm:h-[15px] sm:w-[15px]" />
          </a>
        )}
      </div>
    </article>
  );
}

export function NewsFeed({
  items,
  configured,
  error,
}: {
  items: NewsItem[];
  configured: boolean;
  error: string | null;
}) {
  const [category, setCategory] = useState<(typeof NEWS_CATEGORIES)[number]>("All");
  const filtered = useMemo(
    () =>
      category === "All"
        ? items.slice(0, 4)
        : items.filter((item) => item.category === category).slice(0, 4),
    [category, items],
  );

  return (
    <div>
      <div className="news-scroll -mx-5 flex gap-2 overflow-x-auto px-5 pb-3 sm:mx-0 sm:px-0">
        {NEWS_CATEGORIES.map((item) => {
          const Icon = categoryIcons[item];
          return (
            <button
              type="button"
              key={item}
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                category === item
                  ? "border-leaf bg-leaf text-white"
                  : "border-ink/15 bg-white text-ink/70 hover:border-leaf hover:text-leaf"
              }`}
            >
              <Icon size={14} aria-hidden="true" />
              {item}
            </button>
          );
        })}
      </div>
      {error ? (
        <div role="alert" className="mt-8 rounded-2xl border border-red-300 bg-red-50 p-5 text-sm text-red-900">
          News could not be loaded: {error}
        </div>
      ) : filtered.length ? (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5">
          {filtered.map((item) => (
            <NewsCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <div className="mt-6 rounded-3xl border border-dashed border-ink/20 bg-white/60 px-6 py-14 text-center">
          <p className="text-lg font-bold text-ink">
            {configured ? "No stories here just yet." : "News is coming soon."}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink/60">
            {configured
              ? "Updates from PACB will appear here as soon as they are published."
              : "Connect the Supabase project to publish verified updates from PACB."}
          </p>
          <ArrowUpRight className="mx-auto mt-4 text-leaf" size={20} aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
