import Image from "next/image";
import { CalendarDays, CircleAlert } from "lucide-react";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const CHITRAKALA_WING_ID = "bokakhat-chitrakala-bidyalay";
const ARTWORK_BUCKET = "chitrakala-artworks";

type Artwork = {
  id: string;
  title: string;
  artist_name: string;
  storage_path: string;
};

function GalleryNotice({ children, error = false }: { children: string; error?: boolean }) {
  const Icon = error ? CircleAlert : CalendarDays;
  return (
    <div
      role={error ? "alert" : "status"}
      className={`mt-5 flex items-start gap-3 rounded-2xl border p-5 text-sm leading-6 ${
        error ? "border-red-200 bg-red-50 text-red-800" : "border-ink/10 bg-white text-ink/65"
      }`}
    >
      <Icon className={`mt-0.5 shrink-0 ${error ? "text-red-600" : "text-leaf"}`} size={18} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

export async function ChitrakalaArtGallery() {
  const service = createSupabaseServiceClient();
  if (!service) {
    return (
      <section id="chitrakala-creations" className="mt-8 scroll-mt-24" aria-labelledby="chitrakala-creations-title">
        <h2 id="chitrakala-creations-title" className="text-2xl font-bold text-ink sm:text-3xl">Our Creation</h2>
        <GalleryNotice error>The artwork gallery is temporarily unavailable.</GalleryNotice>
      </section>
    );
  }

  const { data, error } = await service
    .from("chitrakala_artworks")
    .select("id, title, artist_name, storage_path")
    .eq("wing_id", CHITRAKALA_WING_ID)
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(120);

  if (error) {
    console.error("Unable to load Chitrakala artworks:", error);
    return (
      <section id="chitrakala-creations" className="mt-8 scroll-mt-24" aria-labelledby="chitrakala-creations-title">
        <h2 id="chitrakala-creations-title" className="text-2xl font-bold text-ink sm:text-3xl">Our Creation</h2>
        <GalleryNotice error>The artwork gallery could not be loaded. Please try again later.</GalleryNotice>
      </section>
    );
  }

  const artworks = (data ?? []) as Artwork[];

  return (
    <section id="chitrakala-creations" className="mt-8 scroll-mt-24" aria-labelledby="chitrakala-creations-title">
      <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">Creative expression</p>
      <h2 id="chitrakala-creations-title" className="mt-2 text-2xl font-bold text-ink sm:text-3xl">Our Creation</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-ink/65">
        Explore artworks shared by Chitrakala learners and artists.
      </p>
      {artworks.length ? (
        <div className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {artworks.map((artwork, index) => {
            const imageUrl = service.storage.from(ARTWORK_BUCKET).getPublicUrl(artwork.storage_path).data.publicUrl;
            return (
              <article
                key={artwork.id}
                className={`overflow-hidden rounded-xl border border-ink/10 bg-white shadow-card sm:rounded-3xl ${index >= 16 ? "max-sm:hidden" : ""}`}
              >
                <div className="relative aspect-square bg-cream sm:aspect-[4/3]">
                  <Image
                    src={imageUrl}
                    alt={`${artwork.title} by ${artwork.artist_name}`}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    unoptimized
                    className="object-cover"
                  />
                </div>
                <div className="hidden p-4 sm:block">
                  <h3 className="font-bold text-ink">{artwork.title}</h3>
                  <p className="mt-1 text-sm text-ink/60">By {artwork.artist_name}</p>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <GalleryNotice>No artworks have been uploaded yet. Please check back soon.</GalleryNotice>
      )}
    </section>
  );
}
