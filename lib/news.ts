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

  if (url.hostname === "youtu.be" || url.hostname === "www.youtu.be") {
    videoId = url.pathname.slice(1);
  } else if (url.hostname.endsWith("youtube.com")) {
    if (url.pathname === "/watch") videoId = url.searchParams.get("v");
    else if (url.pathname.startsWith("/embed/")) videoId = url.pathname.split("/")[2];
    else if (url.pathname.startsWith("/shorts/")) videoId = url.pathname.split("/")[2];
  }

  return videoId && /^[\w-]{11}$/.test(videoId)
    ? `https://www.youtube-nocookie.com/embed/${videoId}`
    : null;
}
