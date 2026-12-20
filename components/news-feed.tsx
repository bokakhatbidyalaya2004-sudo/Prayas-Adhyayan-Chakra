"use client";

import Image from "next/image";
import {
  ArrowUpRight,
  Briefcase,
  Building,
  CalendarDays,
  Clapperboard,
  ChevronLeft,
  ChevronRight,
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
import { useEffect, useMemo, useRef, useState } from "react";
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
  const storyText = [item.description, item.content]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n\n");
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  const storyTextRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const textElement = storyTextRef.current;
    if (!textElement || expanded) return;

    const updateOverflow = () => {
      setCanExpand(textElement.scrollHeight > textElement.clientHeight + 1);
    };
    const observer = new ResizeObserver(updateOverflow);
    observer.observe(textElement.parentElement ?? textElement);
    window.addEventListener("resize", updateOverflow);
    updateOverflow();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateOverflow);
    };
  }, [expanded, storyText]);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-card transition hover:-translate-y-1">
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
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-6">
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
        {storyText && (
          <div className="mt-2">
            <p
              ref={storyTextRef}
              className={`whitespace-pre-line text-xs leading-5 text-ink/65 sm:text-sm sm:leading-6 ${
                expanded ? "" : "line-clamp-4"
              }`}
            >
              {storyText}
            </p>
            {(canExpand || expanded) && (
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((value) => !value)}
                className="mt-1 text-xs font-bold text-leaf hover:underline sm:text-sm"
              >
                {expanded ? "Show less" : "Show more"}
              </button>
            )}
          </div>
        )}
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-bold text-leaf hover:underline sm:gap-2 sm:text-sm"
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
        ? items
        : items.filter((item) => item.category === category),
    [category, items],
  );
  const pages = useMemo(() => {
    const result: NewsItem[][] = [];
    for (let index = 0; index < filtered.length; index += 4) {
      result.push(filtered.slice(index, index + 4));
    }
    return result;
  }, [filtered]);
  const pagesRef = useRef<HTMLDivElement>(null);
  const [activePage, setActivePage] = useState(0);

  const scrollToPage = (pageIndex: number) => {
    const container = pagesRef.current;
    if (!container) return;

    const nextPage = Math.max(0, Math.min(pageIndex, pages.length - 1));
    container.scrollTo({ left: nextPage * container.clientWidth, behavior: "smooth" });
    setActivePage(nextPage);
  };

  return (
    <div>
      <div className="news-scroll -mx-5 flex gap-2 overflow-x-auto px-5 pb-3 sm:mx-0 sm:px-0">
        {NEWS_CATEGORIES.map((item) => {
          const Icon = categoryIcons[item];
          return (
            <button
              type="button"
              key={item}
              onClick={() => {
                setCategory(item);
                setActivePage(0);
                pagesRef.current?.scrollTo({ left: 0, behavior: "smooth" });
              }}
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
        <>
          <div
            ref={pagesRef}
            role="region"
            aria-label="News cards; scroll horizontally to see more"
            tabIndex={0}
            onScroll={(event) => {
              const nextPage = Math.round(
                event.currentTarget.scrollLeft / event.currentTarget.clientWidth,
              );
              setActivePage((current) => current === nextPage ? current : nextPage);
            }}
            className="news-scroll mt-6 flex snap-x snap-mandatory overflow-x-auto"
          >
            {pages.map((pageItems, pageIndex) => (
              <div
                key={`${category}-${pageIndex}`}
                className="grid min-w-full snap-start grid-cols-2 gap-3 sm:gap-5"
              >
                {pageItems.map((item) => (
                  <NewsCard key={item.id} item={item} />
                ))}
              </div>
            ))}
          </div>
          {pages.length > 1 && (
            <div className="mt-3 flex items-center justify-between">
              <p className="text-xs text-ink/55">
                Page {activePage + 1} of {pages.length}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label="Show previous news page"
                  disabled={activePage === 0}
                  onClick={() => scrollToPage(activePage - 1)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 text-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Show next news page"
                  disabled={activePage >= pages.length - 1}
                  onClick={() => scrollToPage(activePage + 1)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 text-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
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
