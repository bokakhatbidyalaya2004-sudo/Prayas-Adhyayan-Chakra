"use client";

import Image from "next/image";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type Artwork = {
  id: string;
  title: string;
  artistName: string;
  imageUrl: string;
  createdAt: string;
};

type ArtworkResponse = {
  artworks?: Artwork[];
  error?: string;
};

export function ChitrakalaArtworkAdmin() {
  const supabase = createSupabaseBrowserClient();
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const loadArtworks = useCallback(async () => {
    if (!supabase) {
      setMessage("Artwork management is unavailable until Supabase is configured.");
      setError(true);
      setLoading(false);
      return;
    }

    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        throw new Error(sessionError?.message ?? "Sign in again to manage artworks.");
      }
      const response = await fetch("/api/management/chitrakala/artworks", {
        headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
        cache: "no-store",
      });
      const result = await response.json() as ArtworkResponse;
      if (!response.ok) throw new Error(result.error ?? "Artworks could not be loaded.");
      setArtworks(result.artworks ?? []);
      setError(false);
    } catch (loadError) {
      setMessage(loadError instanceof Error ? loadError.message : "Artworks could not be loaded.");
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void loadArtworks();
  }, [loadArtworks]);

  async function uploadArtwork(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault();
    if (!supabase) {
      setMessage("Artwork management is unavailable until Supabase is configured.");
      setError(true);
      return;
    }

    setUploading(true);
    setMessage("");
    setError(false);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        throw new Error(sessionError?.message ?? "Sign in again to upload artwork.");
      }
      const response = await fetch("/api/management/chitrakala/artworks", {
        method: "POST",
        headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
        body: new FormData(form),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error ?? "Artwork could not be uploaded.");
      form.reset();
      setMessage(result.message ?? "Artwork uploaded.");
      await loadArtworks();
    } catch (uploadError) {
      setMessage(uploadError instanceof Error ? uploadError.message : "Artwork could not be uploaded.");
      setError(true);
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-ink">Chitrakala artwork gallery</h2>
        <p className="mt-1 text-sm leading-6 text-ink/60">
          Upload an artwork with its artist name to publish it in the public Our Creation gallery.
        </p>
      </div>
      {message && (
        <p role={error ? "alert" : "status"} className={`mb-4 rounded-xl px-4 py-3 text-sm ${error ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>
          {message}
        </p>
      )}
      <form onSubmit={(event) => void uploadArtwork(event)} className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold text-ink">
          Artwork title (optional)
          <input name="title" maxLength={120} className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal outline-none focus:border-leaf" />
        </label>
        <label className="text-sm font-semibold text-ink">
          Artist name
          <input name="artistName" required minLength={1} maxLength={120} className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal outline-none focus:border-leaf" />
        </label>
        <label className="text-sm font-semibold text-ink sm:col-span-2">
          Artwork image
          <input name="image" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-sm" />
          <span className="mt-1 block text-xs font-normal text-ink/55">JPEG, PNG, or WebP · maximum 8 MB</span>
        </label>
        <button type="submit" disabled={uploading} className="w-fit rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white transition hover:bg-leaf/90 disabled:cursor-not-allowed disabled:opacity-50">
          {uploading ? "Uploading…" : "Upload artwork"}
        </button>
      </form>

      <div className="mt-6 border-t border-ink/10 pt-5">
        <h3 className="font-bold text-ink">Published artworks</h3>
        {loading ? (
          <p className="mt-3 text-sm text-ink/60">Loading artworks…</p>
        ) : artworks.length ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {artworks.map((artwork) => (
              <article key={artwork.id} className="overflow-hidden rounded-2xl border border-ink/10">
                <div className="relative aspect-[4/3] bg-cream">
                  <Image src={artwork.imageUrl} alt={`${artwork.title} by ${artwork.artistName}`} fill unoptimized className="object-cover" />
                </div>
                <div className="p-3">
                  <p className="font-semibold text-ink">{artwork.title}</p>
                  <p className="mt-1 text-xs text-ink/60">By {artwork.artistName}</p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-ink/55">No artworks have been uploaded yet.</p>
        )}
      </div>
    </section>
  );
}
