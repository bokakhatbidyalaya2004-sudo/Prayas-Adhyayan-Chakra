"use client";

import Image from "next/image";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type LiteraryWork = {
  id: string;
  title: string;
  authorName: string;
  imageUrl: string;
  createdAt: string;
};

type GalleryResponse = {
  items?: LiteraryWork[];
  item?: LiteraryWork;
  message?: string;
  error?: string;
};

export function KabyaKanonLiteraryGalleryAdmin() {
  const supabase = createSupabaseBrowserClient();
  const [items, setItems] = useState<LiteraryWork[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const loadItems = useCallback(async () => {
    if (!supabase) {
      setMessage("Literary gallery management is unavailable until Supabase is configured.");
      setIsError(true);
      setLoading(false);
      return;
    }
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) throw new Error(sessionError?.message ?? "Sign in again to manage the literary gallery.");
      const response = await fetch("/api/management/kabya-kanon/literary-works", {
        headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
        cache: "no-store",
      });
      const result = await response.json() as GalleryResponse;
      if (!response.ok) throw new Error(result.error ?? "Literary works could not be loaded.");
      setItems(result.items ?? []);
      setIsError(false);
    } catch (loadError) {
      setMessage(loadError instanceof Error ? loadError.message : "Literary works could not be loaded.");
      setIsError(true);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => { void loadItems(); }, [loadItems]);

  async function uploadWork(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!supabase) {
      setMessage("Literary gallery management is unavailable until Supabase is configured.");
      setIsError(true);
      return;
    }
    setBusy(true);
    setMessage("");
    setIsError(false);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) throw new Error(sessionError?.message ?? "Sign in again to upload a literary work.");
      const response = await fetch("/api/management/kabya-kanon/literary-works", {
        method: "POST",
        headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
        body: new FormData(form),
      });
      const result = await response.json() as GalleryResponse;
      if (!response.ok) throw new Error(result.error ?? "The literary work could not be published.");
      setMessage(result.message ?? "Literary work uploaded.");
      form.reset();
      await loadItems();
    } catch (uploadError) {
      setMessage(uploadError instanceof Error ? uploadError.message : "The literary work could not be published.");
      setIsError(true);
    } finally {
      setBusy(false);
    }
  }

  async function deleteWork(item: LiteraryWork) {
    if (!window.confirm(`Remove "${item.title}" from the literary gallery?`)) return;
    if (!supabase) {
      setMessage("Literary gallery management is unavailable until Supabase is configured.");
      setIsError(true);
      return;
    }
    setDeletingId(item.id);
    setMessage("");
    setIsError(false);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) throw new Error(sessionError?.message ?? "Sign in again to remove a literary work.");
      const response = await fetch(`/api/management/kabya-kanon/literary-works?id=${encodeURIComponent(item.id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
      });
      const result = await response.json() as GalleryResponse;
      if (!response.ok) throw new Error(result.error ?? "The literary work could not be removed.");
      setMessage(result.message ?? "Literary work removed.");
      await loadItems();
    } catch (deleteError) {
      setMessage(deleteError instanceof Error ? deleteError.message : "The literary work could not be removed.");
      setIsError(true);
    } finally {
      setDeletingId("");
    }
  }

  return (
    <section className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-ink">Prayas Kabya Kanon literary gallery</h2>
        <p className="mt-1 text-sm leading-6 text-ink/60">Publish a literary work image for the public gallery. JPEG, PNG, or WebP up to 8 MB.</p>
      </div>
      {message && <p role={isError ? "alert" : "status"} className={`mb-4 rounded-xl px-4 py-3 text-sm ${isError ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{message}</p>}
      <form onSubmit={(event) => void uploadWork(event)} className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold text-ink">Title<input name="title" required maxLength={120} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
        <label className="text-sm font-semibold text-ink">Author name<input name="authorName" required maxLength={120} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
        <label className="text-sm font-semibold text-ink sm:col-span-2">Image<input name="image" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-2 block w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
        <button type="submit" disabled={busy} className="w-fit rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? "Uploading…" : "Publish literary work"}</button>
      </form>
      <div className="mt-7 border-t border-ink/10 pt-5">
        <h3 className="font-bold text-ink">Published works</h3>
        {loading ? <p className="mt-3 text-sm text-ink/60">Loading literary works…</p> : items.length ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border border-ink/10">
              <div className="relative aspect-[4/3] bg-cream"><Image src={item.imageUrl} alt={`${item.title} by ${item.authorName}`} fill sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" unoptimized className="object-cover" /></div>
              <div className="flex items-center justify-between gap-3 p-3"><div className="min-w-0"><p className="truncate font-semibold text-ink">{item.title}</p><p className="text-xs text-ink/55">By {item.authorName}</p></div><button type="button" disabled={Boolean(deletingId)} onClick={() => void deleteWork(item)} aria-label={`Remove ${item.title}`} className="inline-flex items-center gap-2 rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50"><Trash2 size={14} aria-hidden="true" />{deletingId === item.id ? "Removing…" : "Remove"}</button></div>
            </article>)}
          </div>
        ) : <p className="mt-3 text-sm text-ink/55">No literary works have been published yet.</p>}
      </div>
    </section>
  );
}
