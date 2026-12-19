import Image from "next/image";
import { CalendarDays, CircleAlert } from "lucide-react";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const KABYA_KANON_WING_ID = "prayas-kabya-kanon";
const GALLERY_BUCKET = "kabya-kanon-literary";

type LiteraryWork = {
  id: string;
  title: string;
  author_name: string;
  storage_path: string;
};

function GalleryNotice({ children, error = false }: { children: string; error?: boolean }) {
  const Icon = error ? CircleAlert : CalendarDays;
  return <div role={error ? "alert" : "status"} className={`mt-5 flex items-start gap-3 rounded-2xl border p-5 text-sm leading-6 ${error ? "border-red-200 bg-red-50 text-red-800" : "border-ink/10 bg-white text-ink/65"}`}><Icon className={`mt-0.5 shrink-0 ${error ? "text-red-600" : "text-leaf"}`} size={18} aria-hidden="true" /><p>{children}</p></div>;
}

export async function KabyaKanonPublicGallery() {
  const service = createSupabaseServiceClient();
  if (!service) return <section id="kabya-kanon-literature" className="mt-8 scroll-mt-24"><h2 className="text-2xl font-bold text-ink sm:text-3xl">Literary Gallery</h2><GalleryNotice error>The Kabya Kanon literary gallery is temporarily unavailable.</GalleryNotice></section>;
  const { data, error } = await service.from("kabya_kanon_literary_works")
    .select("id, title, author_name, storage_path")
    .eq("wing_id", KABYA_KANON_WING_ID)
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(120);
  if (error) {
    console.error("Unable to load the Kabya Kanon literary gallery:", error);
    return <section id="kabya-kanon-literature" className="mt-8 scroll-mt-24"><h2 className="text-2xl font-bold text-ink sm:text-3xl">Literary Gallery</h2><GalleryNotice error>The literary gallery could not be loaded. Please try again later.</GalleryNotice></section>;
  }
  const items = (data ?? []) as LiteraryWork[];
  return (
    <section id="kabya-kanon-literature" className="mt-8 scroll-mt-24">
      <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">Poetry and literature</p>
      <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">Prayas Kabya Kanon Literary Gallery</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-ink/65">Literary works shared by Kabya Kanon learners and writers.</p>
      {items.length ? <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {items.map((item) => {
          const imageUrl = service.storage.from(GALLERY_BUCKET).getPublicUrl(item.storage_path).data.publicUrl;
          return <article key={item.id} className="overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-card sm:rounded-3xl"><div className="relative aspect-square bg-cream sm:aspect-[4/3]"><Image src={imageUrl} alt={`${item.title} by ${item.author_name}`} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 33vw" unoptimized className="object-cover" /></div><div className="p-4"><h3 className="font-bold text-ink">{item.title}</h3><p className="mt-1 text-sm text-ink/60">By {item.author_name}</p></div></article>;
        })}
      </div> : <GalleryNotice>No literary works have been published yet. Please check back soon.</GalleryNotice>}
    </section>
  );
}