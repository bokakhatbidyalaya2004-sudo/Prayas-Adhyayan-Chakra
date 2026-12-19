"use client";

import Image from "next/image";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type GalleryItem = {
  id: string;
  title: string;
  performerName: string;
  imageUrl: string;
  createdAt: string;
};

type GalleryResponse = {
  items?: GalleryItem[];
  error?: string;
  message?: string;
};

export function SangeetGalleryAdmin() {
  const supabase = createSupabaseBrowserClient();
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const loadItems = useCallback(async () => {
    if (!supabase) {
      setMessage("Gallery management is unavailable until Supabase is configured.");
      setError(true);
      setLoading(false);
      return;
    }
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) throw new Error(sessionError?.message ?? "Sign in again to manage the gallery.");
      const response = await fetch("/api/management/sangeet/gallery", {
        headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
        cache: "no-store",
      });
      const result = await response.json() as GalleryResponse;
      if (!response.ok) throw new Error(result.error ?? "Gallery items could not be loaded.");
      setItems(result.items ?? []);
      setError(false);
    } catch (loadError) {
      setMessage(loadError instanceof Error ? loadError.message : "Gallery items could not be loaded.");
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => { void loadItems(); }, [loadItems]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault();
    if (!supabase) {
      setMessage("Gallery management is unavailable until Supabase is configured.");
      setError(true);
      return;
    }
    setUploading(true);
    setMessage("");
    setError(false);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) throw new Error(sessionError?.message ?? "Sign in again to upload a gallery image.");
      const response = await fetch("/api/management/sangeet/gallery", {
        method: "POST",
        headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
        body: new FormData(form),
      });
      const result = await response.json() as GalleryResponse;
      if (!response.ok) throw new Error(result.error ?? "The gallery image could not be uploaded.");
      form.reset();
      setMessage(result.message ?? "Performance image published.");
      await loadItems();
    } catch (uploadError) {
      setMessage(uploadError instanceof Error ? uploadError.message : "The gallery image could not be uploaded.");
      setError(true);
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-ink">Sangeet Kala Academy music gallery</h2>
        <p className="mt-1 text-sm leading-6 text-ink/60">Upload an image from a performance or academy event to publish it on the public Sangeet page.</p>
      </div>
      {message && <p role={error ? "alert" : "status"} className={`mb-4 rounded-xl px-4 py-3 text-sm ${error ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{message}</p>}
      <form onSubmit={(event) => void upload(event)} className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold text-ink">Performance / event title<input name="title" maxLength={120} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
        <label className="text-sm font-semibold text-ink">Performer name<input name="performerName" required minLength={1} maxLength={120} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
        <label className="text-sm font-semibold text-ink sm:col-span-2">Performance image<input name="image" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 text-sm" /><span className="mt-1 block text-xs font-normal text-ink/55">JPEG, PNG, or WebP · maximum 8 MB</span></label>
        <button type="submit" disabled={uploading} className="w-fit rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{uploading ? "Uploading…" : "Upload performance image"}</button>
      </form>
      <div className="mt-6 border-t border-ink/10 pt-5">
        <h3 className="font-bold text-ink">Published performances</h3>
        {loading ? <p className="mt-3 text-sm text-ink/60">Loading gallery…</p> : items.length ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border border-ink/10"><div className="relative aspect-[4/3] bg-cream"><Image src={item.imageUrl} alt={`${item.title} by ${item.performerName}`} fill unoptimized className="object-cover" /></div><div className="p-3"><p className="font-semibold text-ink">{item.title}</p><p className="mt-1 text-xs text-ink/60">By {item.performerName}</p></div></article>)}
          </div>
        ) : <p className="mt-3 text-sm text-ink/55">No performance images have been uploaded yet.</p>}
      </div>
    </section>
  );
}
