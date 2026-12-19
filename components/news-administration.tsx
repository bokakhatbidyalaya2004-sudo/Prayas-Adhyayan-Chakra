"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { ArrowLeft, LogOut, Newspaper } from "lucide-react";
import {
  NEWS_CATEGORIES,
  NewsCategory,
  safeHttpUrl,
  youtubeEmbedUrl,
} from "@/lib/news";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type AdminProfile = { role: string; school_id: string | null; wing_id: string | null; active: boolean };
type ManagedNews = {
  id: string;
  title: string;
  category: string;
  description: string;
  content: string;
  image_url: string | null;
  video_url: string | null;
  link_url: string | null;
  published: boolean;
};

export default function NewsAdministration({ embedded = false }: { embedded?: boolean }) {
  const supabase = createSupabaseBrowserClient();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [news, setNews] = useState<ManagedNews[]>([]);
  const [editing, setEditing] = useState<ManagedNews | null>(null);

  async function loadNews() {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("news")
      .select("id, title, category, description, content, image_url, video_url, link_url, published")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) setMessage(error.message);
    else setNews((data ?? []) as ManagedNews[]);
  }

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    async function loadSession() {
      const { data, error } = await supabase!.auth.getUser();
      if (error) setMessage(error.message);
      if (active && data.user) {
        setUser(data.user);
        const { data: row, error: profileError } = await supabase!
          .from("profiles")
          .select("role, school_id, wing_id, active")
          .eq("id", data.user.id)
          .maybeSingle();
        if (profileError) setMessage(profileError.message);
        if (active && row?.active) {
          setProfile(row as AdminProfile);
          await loadNews();
        } else if (active && row) {
          setMessage("This administrator account is inactive.");
        }
      }
      if (active) setLoading(false);
    }
    void loadSession();
    return () => {
      active = false;
    };
  }, [supabase]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    const identity = email.trim();
    const credentials = identity.includes("@")
      ? { email: identity, password }
      : { phone: identity, password };
    const { data, error } = await supabase.auth.signInWithPassword(credentials);
    if (error) {
      setMessage(error.message);
      setBusy(false);
      return;
    }
    setUser(data.user);
    const { data: row, error: profileError } = await supabase
      .from("profiles")
      .select("role, school_id, wing_id, active")
      .eq("id", data.user.id)
      .maybeSingle();
    if (profileError) setMessage(profileError.message);
    if (row && row.active) {
      setProfile(row as AdminProfile);
      await loadNews();
    } else {
      await supabase.auth.signOut();
      setMessage("This administrator account is inactive.");
    }
    setPassword("");
    setBusy(false);
  }

  async function publishNews(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user || !profile) return;
    const formElement = event.currentTarget;
    setBusy(true);
    setMessage("");
    const form = new FormData(formElement);
    const imageValue = String(form.get("image_url") ?? "").trim();
    const videoValue = String(form.get("video_url") ?? "").trim();
    const linkValue = String(form.get("link_url") ?? "").trim();
    const imageUrl = imageValue ? safeHttpUrl(imageValue) : null;
    const videoUrl = videoValue ? safeHttpUrl(videoValue) : null;
    const linkUrl = linkValue ? safeHttpUrl(linkValue) : null;

    if ((imageValue && !imageUrl) || (videoValue && !videoUrl) || (linkValue && !linkUrl)) {
      setMessage("Image, video, and story links must use a valid http or https URL.");
      setBusy(false);
      return;
    }
    if (videoUrl && !youtubeEmbedUrl(videoUrl)) {
      setMessage("The video URL must link to a YouTube video.");
      setBusy(false);
      return;
    }
    if (!imageUrl && !videoUrl) {
      setMessage("Add an image URL or a YouTube video URL.");
      setBusy(false);
      return;
    }

    const { error } = await supabase.from("news").insert({
      title: String(form.get("title") ?? "").trim(),
      category: String(form.get("category") ?? "Assam") as Exclude<NewsCategory, "All">,
      description: String(form.get("description") ?? "").trim(),
      content: String(form.get("content") ?? "").trim(),
      image_url: imageUrl,
      video_url: videoUrl,
      link_url: linkUrl,
      school_id: profile.role === "school_admin" ? profile.school_id : null,
      wing_id: ["wing_admin", "commerce_admin"].includes(profile.role) ? profile.wing_id : null,
      created_by: user.id,
      published: true,
    });
    if (error) setMessage(error.message);
    else {
      setMessage("News published successfully.");
      formElement.reset();
      await loadNews();
    }
    setBusy(false);
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !editing) return;
    const form = new FormData(event.currentTarget);
    const imageValue = String(form.get("image_url") ?? "").trim();
    const videoValue = String(form.get("video_url") ?? "").trim();
    const linkValue = String(form.get("link_url") ?? "").trim();
    const imageUrl = imageValue ? safeHttpUrl(imageValue) : null;
    const videoUrl = videoValue ? safeHttpUrl(videoValue) : null;
    const linkUrl = linkValue ? safeHttpUrl(linkValue) : null;
    if ((imageValue && !imageUrl) || (videoValue && !videoUrl) || (linkValue && !linkUrl) || (!imageUrl && !videoUrl)) {
      setMessage("Use valid http/https links and keep either an image or YouTube video on every story.");
      return;
    }
    if (videoUrl && !youtubeEmbedUrl(videoUrl)) {
      setMessage("The video URL must link to a YouTube video.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("news").update({
      title: String(form.get("title") ?? "").trim(),
      category: String(form.get("category") ?? ""),
      description: String(form.get("description") ?? "").trim(),
      content: String(form.get("content") ?? "").trim(),
      image_url: imageUrl,
      video_url: videoUrl,
      link_url: linkUrl,
      published: form.get("published") === "on",
    }).eq("id", editing.id);
    if (error) setMessage(error.message);
    else {
      setMessage("News updated.");
      setEditing(null);
      await loadNews();
    }
    setBusy(false);
  }

  async function deleteNews(item: ManagedNews) {
    if (!supabase || !window.confirm(`Delete "${item.title}"?`)) return;
    setBusy(true);
    const { error } = await supabase.from("news").delete().eq("id", item.id);
    if (error) setMessage(error.message);
    else {
      setMessage("News deleted.");
      await loadNews();
    }
    setBusy(false);
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      setMessage(error.message);
      return;
    }
    setUser(null);
    setProfile(null);
  }

  return (
    <div className={embedded ? "w-full" : "min-h-screen bg-[#ffffff] px-5 py-8 sm:py-12"}>
      <div className={embedded ? "w-full" : "mx-auto max-w-3xl"}>
        {!embedded && <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-leaf hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> Back to website
        </Link>}
        <div className={`${embedded ? "" : "mt-8"} rounded-[2rem] border border-ink/10 bg-white p-6 shadow-card sm:p-10`}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">PACB workspace</p>
              <h1 className="mt-2 text-3xl font-bold text-ink">News administration</h1>
              <p className="mt-2 text-sm leading-6 text-ink/60">
                Sign in with an account enabled by your PACB administrator to publish updates.
              </p>
            </div>
            <Newspaper className="mt-1 shrink-0 text-leaf" size={28} aria-hidden="true" />
          </div>

          {!supabase ? (
            <div className="mt-8 rounded-2xl border border-saffron/50 bg-[#fff9eb] p-5 text-sm leading-6 text-ink">
              Supabase is not configured. Add the project URL and public anon key from
              <code className="mx-1 rounded bg-ink/5 px-1.5 py-0.5">.env.local</code>
              to enable admin sign in.
            </div>
          ) : loading ? (
            <p className="mt-8 text-sm text-ink/60">Checking your session…</p>
          ) : !user ? (
            <form onSubmit={signIn} className="mt-8 space-y-4">
              <label className="block text-sm font-semibold text-ink">
                Email or phone
                <input
                  required
                  type="text"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf"
                />
              </label>
              <label className="block text-sm font-semibold text-ink">
                Password
                <input
                  required
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf"
                />
              </label>
              <button disabled={busy} className="rounded-full bg-leaf px-6 py-3 font-bold text-white hover:bg-red-700 disabled:opacity-50">
                {busy ? "Signing in…" : "Sign in"}
              </button>
            </form>
          ) : !profile || !["superadmin", "school_admin", "wing_admin", "commerce_admin"].includes(profile.role) ? (
            <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5">
              <p className="font-bold text-red-900">This account is not enabled for news administration.</p>
              <p className="mt-1 text-sm text-red-800">Ask a PACB superadmin to confirm your role, then sign in again.</p>
              <button onClick={signOut} className="mt-4 text-sm font-bold text-red-900 underline">Sign out</button>
            </div>
          ) : (
            <>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#fff5f6] px-4 py-3">
                <p className="text-sm text-ink/70">
                  Signed in as <strong className="text-ink">{user.email}</strong>
                  <span className="ml-2 rounded-full bg-white px-2.5 py-1 text-xs font-bold uppercase text-leaf">{profile.role.replace("_", " ")}</span>
                </p>
                {!embedded && <button onClick={signOut} className="inline-flex items-center gap-2 text-sm font-bold text-ink/65 hover:text-ink">
                  <LogOut size={15} aria-hidden="true" /> Sign out
                </button>}
              </div>
              {editing && (
                <form onSubmit={saveEdit} className="mt-8 space-y-4 rounded-2xl border border-leaf/20 bg-[#ffffff] p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-xl font-bold text-ink">Edit news</h2>
                    <button type="button" onClick={() => setEditing(null)} className="text-sm font-bold text-ink/60">Cancel</button>
                  </div>
                  <label className="block text-sm font-semibold text-ink">Headline
                    <input required name="title" defaultValue={editing.title} maxLength={160} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3" />
                  </label>
                  <label className="block text-sm font-semibold text-ink">Category
                    <select name="category" defaultValue={editing.category} className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3">
                      {NEWS_CATEGORIES.filter((item) => item !== "All").map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm font-semibold text-ink">Short description
                    <textarea required name="description" rows={2} defaultValue={editing.description} maxLength={300} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3" />
                  </label>
                  <label className="block text-sm font-semibold text-ink">Full story
                    <textarea name="content" rows={4} defaultValue={editing.content} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3" />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-semibold text-ink">Image URL
                      <input name="image_url" type="url" defaultValue={editing.image_url ?? ""} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3" />
                    </label>
                    <label className="block text-sm font-semibold text-ink">YouTube URL
                      <input name="video_url" type="url" defaultValue={editing.video_url ?? ""} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3" />
                    </label>
                  </div>
                  <label className="block text-sm font-semibold text-ink">Related link
                    <input name="link_url" type="url" defaultValue={editing.link_url ?? ""} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3" />
                  </label>
                  <label className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <input type="checkbox" name="published" defaultChecked={editing.published} />
                    Published on public site
                  </label>
                  <button disabled={busy} className="rounded-full bg-leaf px-6 py-3 font-bold text-white hover:bg-red-700 disabled:opacity-50">Save changes</button>
                </form>
              )}
              <form onSubmit={publishNews} className="mt-8 space-y-4">
                <h2 className="text-xl font-bold text-ink">Publish a story</h2>
                <label className="block text-sm font-semibold text-ink">
                  Headline
                  <input required name="title" maxLength={160} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf" />
                </label>
                <label className="block text-sm font-semibold text-ink">
                  Category
                  <select name="category" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3 outline-none focus:border-leaf">
                    {NEWS_CATEGORIES.filter((item) => item !== "All").map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-semibold text-ink">
                  Short description
                  <textarea required name="description" rows={2} maxLength={300} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf" />
                </label>
                <label className="block text-sm font-semibold text-ink">
                  Full story
                  <textarea name="content" rows={5} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf" />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-ink">
                    Image URL
                    <input name="image_url" type="url" placeholder="https://…" className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf" />
                  </label>
                  <label className="block text-sm font-semibold text-ink">
                    YouTube video URL
                    <input name="video_url" type="url" placeholder="https://youtu.be/…" className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf" />
                  </label>
                </div>
                <label className="block text-sm font-semibold text-ink">
                  Related link (optional)
                  <input name="link_url" type="url" placeholder="https://…" className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf" />
                </label>
                <button disabled={busy} className="rounded-full bg-leaf px-6 py-3 font-bold text-white hover:bg-red-700 disabled:opacity-50">
                  {busy ? "Publishing…" : "Publish news"}
                </button>
              </form>
              <div className="mt-10 border-t border-ink/10 pt-7">
                <h2 className="text-xl font-bold text-ink">Manage published news</h2>
                {news.length ? (
                  <div className="mt-4 space-y-3">{news.map((item) => (
                    <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#ffffff] p-4">
                      <div>
                        <p className="font-bold text-ink">{item.title}</p>
                        <p className="mt-1 text-xs text-ink/55">{item.category} · {item.published ? "Published" : "Draft"}</p>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => setEditing(item)} className="rounded-full border border-ink/15 px-4 py-2 text-xs font-bold text-ink">Edit</button>
                        <button onClick={() => void deleteNews(item)} disabled={busy} className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-800">Delete</button>
                      </div>
                    </article>
                  ))}</div>
                ) : <p className="mt-3 text-sm text-ink/55">No news has been published for this account scope.</p>}
              </div>
            </>
          )}
          {message && (
            <p role="status" className="mt-5 rounded-xl bg-[#fff5f6] px-4 py-3 text-sm text-ink">{message}</p>
          )}
        </div>
      </div>
    </div>
  );
}
