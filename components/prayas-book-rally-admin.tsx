"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArrowLeft,
  BookOpen,
  Check,
  ClipboardList,
  Download,
  LoaderCircle,
  MessageSquareText,
  RefreshCw,
  Save,
  Search,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { PrayasBook, PublicationRequest } from "@/lib/prayas-book-rally";

type AdminOrder = {
  id: string;
  order_number: string;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  delivery_address: string | null;
  delivery_district: string | null;
  delivery_postal_code: string | null;
  payment_status: string;
  order_status: string;
  total_amount: number;
  created_at: string;
  items: { id: string; book_name: string; author_name: string; quantity: number; unit_price: number; line_total: number }[];
};

type AdminData = {
  books: PrayasBook[];
  requests: PublicationRequest[];
  orders: AdminOrder[];
};

type AdminTab = "books" | "proposals" | "orders";

const money = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(amount);

function makeSlug(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function PrayasBookRallyAdmin({ publication = false }: { publication?: boolean }) {
  const apiUrl = publication ? "/api/prayas-publication/admin" : "/api/prayas-book-rally/admin";
  const storeName = publication ? "Prayas Publication" : "Prayas Book Rally";
  const supabase = createSupabaseBrowserClient();
  const [data, setData] = useState<AdminData | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>("books");
  const [editing, setEditing] = useState<PrayasBook | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [coverImageFailed, setCoverImageFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [downloadingRequestId, setDownloadingRequestId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const authorizedFetch = useCallback(async (url: string, init?: RequestInit) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) throw new Error(`Sign in with the ${storeName} admin account to continue.`);
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${sessionData.session.access_token}`);
    if (init?.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    return fetch(url, { ...init, headers });
  }, [storeName, supabase]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await authorizedFetch(apiUrl);
      const result = await response.json() as AdminData & { error?: string };
      if (!response.ok) throw new Error(result.error ?? `Could not load ${storeName} administration.`);
      setData(result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : `Could not load ${storeName} administration.`);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, authorizedFetch, storeName]);

  useEffect(() => { void load(); }, [load]);

  const filteredBooks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (data?.books ?? []).filter((book) =>
      !query || `${book.name} ${book.author_name} ${book.category} ${book.slug}`.toLowerCase().includes(query),
    );
  }, [data?.books, search]);

  async function submitAction(payload: Record<string, unknown>, successMessage: string, reload = true): Promise<boolean> {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await authorizedFetch(apiUrl, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error ?? "The change could not be saved.");
      setNotice(result.message ?? successMessage);
      if (reload) await load();
      return true;
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "The change could not be saved.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const saved = await submitAction({
      action: "save_book",
      id: editing?.id,
      name: formData.get("name"),
      authorName: formData.get("authorName"),
      slug: formData.get("slug"),
      category: formData.get("category"),
      language: formData.get("language"),
      isbn: formData.get("isbn"),
      pageCount: formData.get("pageCount"),
      price: formData.get("price"),
      compareAtPrice: formData.get("compareAtPrice"),
      stockQuantity: formData.get("stockQuantity"),
      coverImageUrl,
      description: formData.get("description"),
      isActive: formData.get("isActive") === "on",
      isFeatured: formData.get("isFeatured") === "on",
    }, "Book saved.");
    if (saved) {
      setEditing(null);
      setCoverImageUrl("");
      setCoverImageFailed(false);
      setFormKey((value) => value + 1);
    }
  }

  async function uploadCoverImage(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPEG, PNG, or WebP cover image.");
      return;
    }
    if (file.size === 0 || file.size > 8 * 1024 * 1024) {
      setError("Choose an image file no larger than 8 MB.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      const formData = new FormData();
      formData.append("image", file);
      const response = await authorizedFetch(apiUrl, {
        method: "POST",
        body: formData,
      });
      const result = await response.json() as { error?: string; imageUrl?: string };
      if (!response.ok || !result.imageUrl) {
        throw new Error(result.error ?? "The cover image could not be uploaded.");
      }
      setCoverImageUrl(result.imageUrl);
      setCoverImageFailed(false);
      setNotice("Cover image uploaded. Save the book to apply it.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "The cover image could not be uploaded.");
    } finally {
      setBusy(false);
    }
  }

  function editBook(book: PrayasBook) {
    setEditing(book);
    setCoverImageUrl(book.cover_image_url ?? "");
    setCoverImageFailed(false);
    setFormKey((value) => value + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startNewBook() {
    setEditing(null);
    setCoverImageUrl("");
    setCoverImageFailed(false);
    setFormKey((value) => value + 1);
  }

  async function reviewRequest(event: FormEvent<HTMLFormElement>, request: PublicationRequest) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    await submitAction({
      action: "review_request",
      id: request.id,
      status: formData.get("status"),
      adminNote: formData.get("adminNote"),
    }, "Proposal review saved.");
  }

  async function updateOrder(event: FormEvent<HTMLFormElement>, order: AdminOrder) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    await submitAction({
      action: "update_order",
      orderId: order.id,
      orderStatus: formData.get("orderStatus"),
    }, "Order status updated.");
  }

  async function downloadManuscript(request: PublicationRequest) {
    setDownloadingRequestId(request.id);
    setError("");
    try {
      const response = await authorizedFetch(`/api/prayas-book-rally/admin/proposals/${encodeURIComponent(request.id)}/manuscript`);
      if (!response.ok) {
        const result = await response.json() as { error?: string };
        throw new Error(result.error ?? "The proposal PDF could not be downloaded.");
      }
      const pdf = await response.blob();
      const objectUrl = window.URL.createObjectURL(pdf);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `${makeSlug(request.title) || "book-proposal"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "The proposal PDF could not be downloaded.");
    } finally {
      setDownloadingRequestId(null);
    }
  }

  const allTabs: { id: AdminTab; label: string; Icon: typeof BookOpen; count: number }[] = [
    { id: "books", label: "Books & stock", Icon: BookOpen, count: data?.books.length ?? 0 },
    { id: "proposals", label: "Book proposals", Icon: MessageSquareText, count: data?.requests.length ?? 0 },
    { id: "orders", label: "Orders", Icon: ClipboardList, count: data?.orders.length ?? 0 },
  ];
  const tabs = publication ? allTabs.filter((tab) => tab.id !== "proposals") : allTabs;

  return (
    <div className="mt-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#8b5a3c]">{storeName}</p>
          <h1 className="mt-2 text-3xl font-extrabold text-[#252b25] sm:text-4xl">Bookshop administration</h1>
          <p className="mt-2 text-sm text-[#706e62]">{publication ? "Manage the book catalog, stock, and customer orders." : "Manage the catalog, review publishing proposals, and fulfil customer orders."}</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 self-start rounded-full border border-[#342d23]/15 px-4 py-2.5 text-sm font-bold text-[#5b3931] hover:bg-white disabled:opacity-50 sm:self-auto">
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href={publication ? "/prayas-publication" : "/prayas-book-rally"} target="_blank" className="inline-flex items-center gap-2 rounded-full bg-[#7b2f32] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#66272a]">Open storefront <ArrowLeft size={15} className="rotate-180" /></Link>
        <Link href="/portal" className="inline-flex items-center gap-2 rounded-full border border-[#342d23]/15 px-4 py-2.5 text-sm font-bold text-[#5b3931] hover:bg-white">Customer/admin portal</Link>
      </div>

      {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

      <div className="mt-7 flex flex-wrap gap-2 border-b border-[#342d23]/10 pb-3">
        {tabs.map(({ id, label, Icon, count }) => (
          <button key={id} type="button" onClick={() => setActiveTab(id)} className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold ${activeTab === id ? "bg-[#7b2f32] text-white" : "bg-white text-[#615e53] hover:bg-[#eee6d4]"}`}>
            <Icon size={16} /> {label} <span className={`rounded-full px-2 py-0.5 text-xs ${activeTab === id ? "bg-white/15" : "bg-[#342d23]/5"}`}>{count}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid min-h-64 place-items-center text-[#79776c]"><LoaderCircle className="animate-spin" size={26} /><p className="mt-2 text-sm">Loading administration…</p></div>
      ) : activeTab === "books" ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)]">
          <section className="rounded-3xl border border-[#342d23]/10 bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div><h2 className="text-xl font-extrabold">{editing ? "Edit book" : "Add a book"}</h2><p className="mt-1 text-sm text-[#79776c]">Update the public listing and inventory.</p></div>
              {editing && <button type="button" onClick={startNewBook} className="rounded-full border border-[#342d23]/15 px-3 py-2 text-xs font-bold">New book</button>}
            </div>
            <form key={formKey} onSubmit={(event) => void saveBook(event)} className="mt-5 grid gap-3 sm:grid-cols-2">
              <Field label="Book title" name="name" required maxLength={160} defaultValue={editing?.name ?? ""} />
              <Field label="Author" name="authorName" required maxLength={120} defaultValue={editing?.author_name ?? ""} />
              <Field label="URL slug" name="slug" required maxLength={180} defaultValue={editing?.slug ?? ""} placeholder="book-title" onBlur={(event) => { if (!event.currentTarget.value) event.currentTarget.value = makeSlug(event.currentTarget.form?.elements.namedItem("name") instanceof HTMLInputElement ? (event.currentTarget.form.elements.namedItem("name") as HTMLInputElement).value : ""); }} />
              <Field label="Category / genre" name="category" required maxLength={80} defaultValue={editing?.category ?? ""} />
              <Field label="Language" name="language" required maxLength={60} defaultValue={editing?.language ?? "Assamese"} />
              <Field label="ISBN (optional)" name="isbn" maxLength={32} defaultValue={editing?.isbn ?? ""} />
              <Field label="Price (INR)" name="price" required type="number" min="0.01" step="0.01" defaultValue={editing?.price ?? ""} />
              <Field label="Compare-at price" name="compareAtPrice" type="number" min="0.01" step="0.01" defaultValue={editing?.compare_at_price ?? ""} />
              <Field label="Stock" name="stockQuantity" required type="number" min="0" max="1000000" step="1" defaultValue={editing?.stock_quantity ?? 0} />
              <Field label="Page count" name="pageCount" type="number" min="1" max="10000" step="1" defaultValue={editing?.page_count ?? ""} />
              <div className="sm:col-span-2">
                <p className="text-sm font-semibold">Book cover image</p>
                <div className="mt-2 flex flex-col gap-4 rounded-2xl border border-[#342d23]/10 bg-[#faf8f1] p-4 sm:flex-row sm:items-center">
                  <div className="relative grid h-28 w-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#eee6d4] text-[#9c8260]">
                    {coverImageUrl && !coverImageFailed
                      ? <Image src={coverImageUrl} alt="Book cover preview" fill unoptimized sizes="96px" onError={() => setCoverImageFailed(true)} className="object-cover" />
                      : <BookOpen size={28} aria-hidden="true" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <label htmlFor="book-cover-image" className="text-sm font-semibold">Upload cover file</label>
                    <input
                      id="book-cover-image"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={busy || loading || !supabase}
                      onChange={(event) => {
                        const file = event.currentTarget.files?.[0];
                        event.currentTarget.value = "";
                        if (file) void uploadCoverImage(file);
                      }}
                      className="mt-2 block w-full text-xs font-normal text-[#615e53] file:mr-3 file:rounded-lg file:border-0 file:bg-[#eee6d4] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[#5b3931]"
                    />
                    <p className="mt-2 text-xs text-[#79776c]">JPEG, PNG, or WebP · maximum 8 MB</p>
                    {coverImageFailed && <p role="status" className="mt-2 text-xs text-amber-800">This cover could not be loaded. Upload another image.</p>}
                    {coverImageUrl && <button type="button" onClick={() => { setCoverImageUrl(""); setCoverImageFailed(false); }} className="mt-2 text-xs font-bold text-[#7b2f32] hover:underline">Remove cover image</button>}
                  </div>
                </div>
              </div>
              <label className="text-sm font-semibold sm:col-span-2">Description<textarea name="description" rows={4} maxLength={4000} defaultValue={editing?.description ?? ""} className="mt-2 w-full resize-y rounded-xl border border-[#342d23]/15 px-3 py-2.5 font-normal outline-none focus:border-[#7b2f32]" /></label>
              <label className="flex items-center gap-2 text-sm font-semibold"><input name="isActive" type="checkbox" defaultChecked={editing?.is_active ?? true} className="accent-[#7b2f32]" /> Visible in storefront</label>
              <label className="flex items-center gap-2 text-sm font-semibold"><input name="isFeatured" type="checkbox" defaultChecked={editing?.is_featured ?? false} className="accent-[#7b2f32]" /> Feature this book</label>
              <button type="submit" disabled={busy} className="inline-flex w-fit items-center gap-2 rounded-full bg-[#7b2f32] px-5 py-3 text-sm font-bold text-white hover:bg-[#66272a] disabled:opacity-50 sm:col-span-2"><Save size={16} />{busy ? "Saving…" : "Save book"}</button>
            </form>
          </section>

          <section>
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <h2 className="text-xl font-extrabold">Catalog <span className="text-sm font-semibold text-[#79776c]">({data?.books.length ?? 0})</span></h2>
              <label className="relative block"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#837c68]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, author, genre" className="w-full rounded-full border border-[#342d23]/15 bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-[#7b2f32] sm:w-64" /></label>
            </div>
            <div className="mt-4 space-y-3">
              {filteredBooks.length ? filteredBooks.map((book) => (
                <article key={book.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-[#342d23]/10 bg-white p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><h3 className="font-extrabold">{book.name}</h3><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${book.is_active ? "bg-emerald-50 text-emerald-800" : "bg-[#342d23]/5 text-[#79776c]"}`}>{book.is_active ? "Live" : "Hidden"}</span></div>
                    <p className="mt-1 text-sm text-[#79776c]">{book.author_name} · {book.category} · {book.stock_quantity} in stock</p>
                    <p className="mt-1 text-sm font-bold">{money(book.price)}{book.is_featured ? " · Featured" : ""}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button type="button" onClick={() => editBook(book)} className="rounded-full border border-[#342d23]/15 px-4 py-2 text-xs font-bold hover:bg-[#f7f3e8]">Edit</button>
                    {book.is_active && <button type="button" disabled={busy} onClick={() => void submitAction({ action: "archive_book", id: book.id }, "Book archived.")} className="inline-flex items-center gap-1 rounded-full border border-[#342d23]/15 px-3 py-2 text-xs font-bold text-[#7b2f32] hover:bg-red-50 disabled:opacity-50"><Archive size={14} />Archive</button>}
                  </div>
                </article>
              )) : <EmptyState text="No books found. Add your first title with the form." />}
            </div>
          </section>
        </div>
      ) : activeTab === "proposals" ? (
        <section className="mt-6">
          <div className="flex items-end justify-between gap-3"><div><h2 className="text-xl font-extrabold">Publishing proposals</h2><p className="mt-1 text-sm text-[#79776c]">Review proposals submitted by customer accounts.</p></div></div>
          <div className="mt-4 space-y-4">
            {data?.requests.length ? data.requests.map((request) => (
              <article key={request.id} className="rounded-2xl border border-[#342d23]/10 bg-white p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-extrabold">{request.title}</h3><span className="rounded-full bg-[#eee6d4] px-2.5 py-1 text-xs font-bold capitalize">{request.status}</span></div><p className="mt-1 text-sm text-[#79776c]">by {request.author_name} · {request.category} · received {dateLabel(request.created_at)}</p><p className="mt-2 text-sm">{request.email} · {request.phone}</p></div>
                  <div className="flex flex-wrap items-center gap-4">
                    {request.manuscript_path && <button type="button" onClick={() => void downloadManuscript(request)} disabled={downloadingRequestId === request.id} className="inline-flex items-center gap-2 text-sm font-bold text-[#7b2f32] hover:underline disabled:opacity-50"><Download size={15} />{downloadingRequestId === request.id ? "Downloading…" : "Download PDF"}</button>}
                    <a href={`mailto:${request.email}`} className="text-sm font-bold text-[#7b2f32] hover:underline">Email author</a>
                  </div>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[#5e5c52]">{request.synopsis}</p>
                {request.sample_text && <details className="mt-3"><summary className="cursor-pointer text-sm font-bold text-[#7b2f32]">Read sample excerpt</summary><p className="mt-3 whitespace-pre-wrap rounded-xl bg-[#f7f3e8] p-4 text-sm leading-6">{request.sample_text}</p></details>}
                <form onSubmit={(event) => void reviewRequest(event, request)} className="mt-5 grid gap-3 border-t border-[#342d23]/10 pt-4 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
                  <label className="text-xs font-bold uppercase tracking-wide text-[#79776c]">Review status<select name="status" defaultValue={request.status} className="mt-2 w-full rounded-xl border border-[#342d23]/15 bg-white px-3 py-2.5 text-sm font-normal capitalize outline-none focus:border-[#7b2f32]">{["pending", "reviewing", "accepted", "declined"].map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
                  <label className="text-xs font-bold uppercase tracking-wide text-[#79776c]">Private admin note<textarea name="adminNote" rows={2} maxLength={2000} defaultValue={request.admin_note ?? ""} className="mt-2 w-full resize-y rounded-xl border border-[#342d23]/15 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#7b2f32]" /></label>
                  <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-full bg-[#7b2f32] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Check size={16} />Save review</button>
                </form>
              </article>
            )) : <EmptyState text="No publishing proposals have been submitted yet." />}
          </div>
        </section>
      ) : (
        <section className="mt-6">
          <h2 className="text-xl font-extrabold">Customer orders</h2>
          <p className="mt-1 text-sm text-[#79776c]">Orders and fulfilment details for the {storeName} storefront.</p>
          <div className="mt-4 space-y-4">
            {data?.orders.length ? data.orders.map((order) => (
              <article key={order.id} className="rounded-2xl border border-[#342d23]/10 bg-white p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div><h3 className="font-extrabold">{order.order_number}</h3><p className="mt-1 text-sm text-[#79776c]">{dateLabel(order.created_at)} · {order.customer_name ?? "Customer"} · {order.customer_email ?? ""} · {order.customer_phone ?? ""}</p><p className="mt-1 text-xs text-[#79776c]">{order.delivery_address ?? ""}{order.delivery_district ? `, ${order.delivery_district}` : ""}{order.delivery_postal_code ? ` ${order.delivery_postal_code}` : ""}</p></div>
                  <div className="sm:text-right"><p className="text-lg font-extrabold">{money(order.total_amount)}</p><p className="text-xs capitalize text-[#79776c]">Payment: {order.payment_status}</p></div>
                </div>
                <div className="mt-4 space-y-2 border-t border-[#342d23]/10 pt-3 text-sm">{order.items.map((item) => <p key={item.id} className="flex justify-between gap-3"><span>{item.book_name} <span className="text-[#79776c]">by {item.author_name} · ×{item.quantity}</span></span><strong>{money(item.line_total)}</strong></p>)}</div>
                <form onSubmit={(event) => void updateOrder(event, order)} className="mt-4 flex flex-wrap items-end gap-3 border-t border-[#342d23]/10 pt-4">
                  <label className="text-xs font-bold uppercase tracking-wide text-[#79776c]">Fulfilment status<select name="orderStatus" defaultValue={order.order_status} disabled={order.order_status === "cancelled"} className="mt-2 block rounded-xl border border-[#342d23]/15 bg-white px-3 py-2.5 text-sm font-normal capitalize outline-none focus:border-[#7b2f32] disabled:opacity-60">{["placed", "processing", "shipped", "complete", "cancelled"].map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
                  <button type="submit" disabled={busy || order.order_status === "cancelled"} className="rounded-full bg-[#7b2f32] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Update order</button>
                </form>
              </article>
            )) : <EmptyState text="No customer orders have been placed yet." />}
          </div>
        </section>
      )}
    </div>
  );
}

function Field({
  label,
  name,
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string }) {
  return (
    <label className={`text-sm font-semibold ${className}`}>
      {label}<input name={name} {...props} className="mt-2 w-full rounded-xl border border-[#342d23]/15 px-3 py-2.5 font-normal outline-none focus:border-[#7b2f32]" />
    </label>
  );
}

function EmptyState({ text }: { text: string }) {
  return <div className="rounded-2xl border border-dashed border-[#342d23]/20 bg-white/70 px-6 py-12 text-center text-sm text-[#79776c]">{text}</div>;
}
