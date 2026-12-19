import Image from "next/image";
import { CalendarDays, CircleAlert } from "lucide-react";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const GALLERY_BUCKET = "sangeet-gallery";

type GalleryItem = {
  id: string;
  title: string;
  performer_name: string;
  storage_path: string;
};

function GalleryNotice({ children, error = false }: { children: string; error?: boolean }) {
  const Icon = error ? CircleAlert : CalendarDays;
  return <div role={error ? "alert" : "status"} className={`mt-5 flex items-start gap-3 rounded-2xl border p-5 text-sm leading-6 ${error ? "border-red-200 bg-red-50 text-red-800" : "border-ink/10 bg-white text-ink/65"}`}><Icon className={`mt-0.5 shrink-0 ${error ? "text-red-600" : "text-leaf"}`} size={18} aria-hidden="true" /><p>{children}</p></div>;
}

export async function SangeetPublicGallery() {
  const service = createSupabaseServiceClient();
  if (!service) {
    return <section id="sangeet-gallery" className="mt-8 scroll-mt-24"><h2 className="text-2xl font-bold text-ink sm:text-3xl">Music gallery</h2><GalleryNotice error>The Sangeet gallery is temporarily unavailable.</GalleryNotice></section>;
  }
  const { data, error } = await service.from("sangeet_gallery_items")
    .select("id, title, performer_name, storage_path")
    .eq("wing_id", "sangeet-kala-academy")
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(120);
  if (error) {
    console.error("Unable to load the Sangeet gallery:", error);
    return <section id="sangeet-gallery" className="mt-8 scroll-mt-24"><h2 className="text-2xl font-bold text-ink sm:text-3xl">Music gallery</h2><GalleryNotice error>The Sangeet gallery could not be loaded. Please try again later.</GalleryNotice></section>;
  }
  const items = (data ?? []) as GalleryItem[];
  return (
    <section id="sangeet-gallery" className="mt-8 scroll-mt-24">
      <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">Music and culture</p>
      <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">Sangeet Kala Academy gallery</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-ink/65">Performances and moments shared by Sangeet learners and artists.</p>
      {items.length ? <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {items.map((item) => {
          const imageUrl = service.storage.from(GALLERY_BUCKET).getPublicUrl(item.storage_path).data.publicUrl;
          return <article key={item.id} className="overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-card sm:rounded-3xl"><div className="relative aspect-square bg-cream sm:aspect-[4/3]"><Image src={imageUrl} alt={`${item.title} by ${item.performer_name}`} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 33vw" unoptimized className="object-cover" /></div><div className="p-4"><h3 className="font-bold text-ink">{item.title}</h3><p className="mt-1 text-sm text-ink/60">By {item.performer_name}</p></div></article>;
        })}
      </div> : <GalleryNotice>No performance images have been published yet. Please check back soon.</GalleryNotice>}
    </section>
  );
}
