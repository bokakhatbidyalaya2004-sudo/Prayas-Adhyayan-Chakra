export const NEWS_CATEGORIES = [
  "All",
  "Politics",
  "Sports",
  "Assam",
  "National",
  "International",
  "Entertainment",
  "Technology",
  "Business",
  "Health",
  "Science",
  "Environment",
  "Government",
  "Employment",
] as const;

export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

export type NewsItem = {
  id: string;
  title: string;
  category: Exclude<NewsCategory, "All">;
  description: string;
  content: string;
  image_url: string | null;
  video_url: string | null;
  link_url: string | null;
  created_at: string;
};

export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export function youtubeEmbedUrl(value: string | null): string | null {
  const safeUrl = safeHttpUrl(value);
  if (!safeUrl) return null;
  const url = new URL(safeUrl);
  let videoId: string | null = null;
  const hostname = url.hostname.toLowerCase();
  const pathSegments = url.pathname.split("/").filter(Boolean);

  if (hostname === "youtu.be" || hostname.endsWith(".youtu.be")) {
    videoId = pathSegments[0] ?? null;
  } else if (
    hostname === "youtube.com" ||
    hostname.endsWith(".youtube.com") ||
    hostname === "youtube-nocookie.com" ||
    hostname.endsWith(".youtube-nocookie.com")
  ) {
    if (pathSegments[0] === "watch") videoId = url.searchParams.get("v");
    else if (["embed", "shorts", "live", "v"].includes(pathSegments[0] ?? "")) {
      videoId = pathSegments[1] ?? null;
    }
  }

  return videoId && /^[\w-]{11}$/.test(videoId)
    ? `https://www.youtube.com/embed/${videoId}?playsinline=1&rel=0`
    : null;
}
