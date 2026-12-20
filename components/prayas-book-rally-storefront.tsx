"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  LibraryBig,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  UserRound,
  X,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { PrayasBook, PublicationRequest } from "@/lib/prayas-book-rally";

type CustomerProposal = Pick<PublicationRequest, "id" | "title" | "author_name" | "category" | "status" | "created_at">;

type CartLine = { book: PrayasBook; quantity: number };
const MANUSCRIPT_BUCKET = "prayas-book-rally-manuscripts";
const MAX_MANUSCRIPT_SIZE = 10 * 1024 * 1024;
const SIGNUP_URL = "/customer-signup?returnTo=%2Fportal%3Fstore%3Dprayas-book-rally";
const LOGIN_URL = "/login?returnTo=%2Fportal%3Fstore%3Dprayas-book-rally";
const money = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(amount);

export function PrayasBookRallyStorefront({
  books,
  setupMessage,
}: {
  books: PrayasBook[];
  setupMessage: string | null;
}) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All books");
  const [currentPage, setCurrentPage] = useState(1);
  const [customerSignedIn, setCustomerSignedIn] = useState(false);
  const [myRequests, setMyRequests] = useState<CustomerProposal[]>([]);
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestMessage, setRequestMessage] = useState("");
  const [requestError, setRequestError] = useState(false);
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());
  const supabase = createSupabaseBrowserClient();

  const loadMyRequests = useCallback(async (currentAccessToken?: string) => {
    if (!supabase) return;
    let accessToken = currentAccessToken;
    if (!accessToken) {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.error("Unable to read customer session for proposal history:", error.message);
        return;
      }
      if (!data.session) {
        setMyRequests([]);
        return;
      }
      accessToken = data.session.access_token;
    }
    try {
      const response = await fetch("/api/prayas-book-rally/publication-requests", {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      const result = await response.json() as { isCustomer?: boolean; requests?: CustomerProposal[]; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not load proposal history.");
      if (!result.isCustomer) {
        setCustomerSignedIn(false);
        setMyRequests([]);
        return;
      }
      setCustomerSignedIn(true);
      setMyRequests(result.requests ?? []);
    } catch (loadError) {
      console.error("Unable to load a customer's Prayas Book Rally proposals:", loadError);
    }
  }, [supabase]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setCustomerSignedIn(Boolean(session));
      if (session) void loadMyRequests(session.access_token);
      else setMyRequests([]);
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) console.error("Unable to read customer sign-in status:", error.message);
      setCustomerSignedIn(Boolean(data.session));
      if (data.session) void loadMyRequests();
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadMyRequests, supabase]);

  useEffect(() => {
    setCart((current) => current.flatMap((line) => {
      const currentBook = books.find((book) => book.id === line.book.id);
      if (!currentBook || currentBook.stock_quantity < 1) return [];
      return [{ book: currentBook, quantity: Math.min(line.quantity, currentBook.stock_quantity) }];
    }));
  }, [books]);

  const categories = useMemo(
    () => ["All books", ...Array.from(new Set(books.map((book) => book.category))).sort()],
    [books],
  );
  const filteredBooks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return books.filter((book) =>
      (category === "All books" || book.category === category)
      && (!query || `${book.name} ${book.author_name} ${book.description} ${book.category}`.toLowerCase().includes(query)),
    );
  }, [books, category, search]);
  const booksPerPage = 9;
  const pageCount = Math.max(1, Math.ceil(filteredBooks.length / booksPerPage));
  const page = Math.min(currentPage, pageCount);
  const visibleBooks = filteredBooks.slice((page - 1) * booksPerPage, page * booksPerPage);
  const itemCount = cart.reduce((total, line) => total + line.quantity, 0);
  const subtotal = cart.reduce((total, line) => total + line.book.price * line.quantity, 0);

  function addToCart(book: PrayasBook) {
    setCart((current) => {
      const existing = current.find((line) => line.book.id === book.id);
      if (existing) {
        return current.map((line) => line.book.id === book.id
          ? { ...line, quantity: Math.min(line.quantity + 1, book.stock_quantity) }
          : line);
      }
      return [...current, { book, quantity: 1 }];
    });
  }

  function adjustQuantity(bookId: string, delta: number) {
    setCart((current) => current.flatMap((line) => {
      if (line.book.id !== bookId) return [line];
      const quantity = Math.min(line.book.stock_quantity, line.quantity + delta);
      return quantity > 0 ? [{ ...line, quantity }] : [];
    }));
  }

  async function submitProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!supabase) {
      setRequestMessage("Book proposal submissions are not configured.");
      setRequestError(true);
      return;
    }
    setRequestBusy(true);
    setRequestMessage("");
    setRequestError(false);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!data.session) throw new Error("Sign in with a customer account before submitting a proposal.");
      const formData = new FormData(form);
      const attachment = formData.get("manuscript");
      let manuscriptPath: string | null = null;
      if (attachment instanceof File && attachment.size > 0) {
        if (attachment.type !== "application/pdf" || attachment.size > MAX_MANUSCRIPT_SIZE) {
          throw new Error("Choose a PDF file no larger than 10 MB.");
        }
        const header = new Uint8Array(await attachment.slice(0, 5).arrayBuffer());
        if (String.fromCharCode(...header) !== "%PDF-") {
          throw new Error("The selected file is not a valid PDF.");
        }
        manuscriptPath = `${data.session.user.id}/${crypto.randomUUID()}.pdf`;
        const { error: uploadError } = await supabase.storage.from(MANUSCRIPT_BUCKET).upload(manuscriptPath, attachment, {
          cacheControl: "3600",
          contentType: "application/pdf",
          upsert: false,
        });
        if (uploadError) throw new Error(`The PDF could not be uploaded: ${uploadError.message}`);
      }

      let response: Response;
      try {
        response = await fetch("/api/prayas-book-rally/publication-requests", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${data.session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: formData.get("title"),
            authorName: formData.get("authorName"),
            email: formData.get("email"),
            phone: formData.get("phone"),
            category: formData.get("category"),
            synopsis: formData.get("synopsis"),
            sampleText: formData.get("sampleText"),
            manuscriptPath,
          }),
        });
      } catch {
        throw new Error(manuscriptPath
          ? "We could not confirm submission. Check your proposal history before retrying; the PDF may already be attached."
          : "The proposal could not be submitted. Please try again.");
      }
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) {
        let message = result.error ?? "Your proposal could not be submitted.";
        if (manuscriptPath) {
          const { error: cleanupError } = await supabase.storage.from(MANUSCRIPT_BUCKET).remove([manuscriptPath]);
          if (cleanupError) {
            console.error("Unable to remove a PDF after its proposal submission failed:", cleanupError.message);
            message += " The uploaded PDF could not be removed; contact the PACB administrator if you need help.";
          }
        }
        throw new Error(message);
      }
      setRequestMessage(result.message ?? "Your proposal has been submitted for review.");
      form.reset();
      await loadMyRequests();
    } catch (error) {
      setRequestMessage(error instanceof Error ? error.message : "Your proposal could not be submitted.");
      setRequestError(true);
    } finally {
      setRequestBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f3e8] pb-20 text-[#252b25] md:pb-0">
      <header className="sticky top-0 z-30 border-b border-[#342d23]/10 bg-[#f7f3e8]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-3.5">
          <Link href="/prayas-book-rally" className="flex items-center gap-3" aria-label="Prayas Book Rally home">
            <Image
              src="/images/Prayas/PRAYAS BOOK RALLY.jpeg"
              alt="Prayas Book Rally logo"
              width={48}
              height={48}
              priority
              className="h-11 w-11 rounded-xl object-contain"
            />
            <span>
              <span className="block text-sm font-extrabold tracking-tight sm:text-lg">PRAYAS BOOK RALLY</span>
              <span className="block text-[8px] font-bold uppercase tracking-[.12em] text-[#846b46] sm:text-[10px] sm:tracking-[.2em]">Books, ideas, new voices</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-semibold text-[#4c4a3e] md:flex" aria-label="Main navigation">
            <a href="#books" className="hover:text-[#7b2f32]">Books</a>
            <a href="#publish" className="hover:text-[#7b2f32]">Publish with us</a>
            <Link href="/#wings" className="hover:text-[#7b2f32]">Prayas</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href={customerSignedIn ? "/portal?store=prayas-book-rally" : LOGIN_URL} className="inline-flex items-center gap-2 rounded-full border border-[#342d23]/15 px-3 py-2.5 text-sm font-bold text-[#5b3931] hover:bg-[#eee7d7]">
              <UserRound size={18} aria-hidden="true" /><span className="hidden sm:inline">{customerSignedIn ? "My account" : "Sign in"}</span>
            </Link>
            {!customerSignedIn && <Link href={SIGNUP_URL} className="hidden rounded-full bg-[#e6c982] px-4 py-2.5 text-sm font-bold text-[#342d23] hover:bg-[#edd99f] sm:inline-flex">Create account</Link>}
            <button type="button" onClick={() => setCartOpen(true)} className="relative inline-flex items-center gap-2 rounded-full bg-[#7b2f32] px-3.5 py-2.5 text-sm font-bold text-white hover:bg-[#66272a]" aria-label={`Open basket, ${itemCount} items`}>
              <ShoppingBag size={18} aria-hidden="true" /><span className="hidden sm:inline">Basket</span>
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#f1d78f] px-1 text-[10px] font-extrabold text-[#342d23]">{itemCount}</span>
            </button>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-[#652a30] px-5 py-16 text-[#fff6e3] sm:py-24">
        <div className="absolute -right-20 -top-32 h-96 w-96 rounded-full border border-white/10" />
        <div className="absolute -right-5 -top-16 h-64 w-64 rounded-full border border-white/10" />
        <div className="relative mx-auto max-w-7xl">
          <p className="text-xs font-bold uppercase tracking-[.24em] text-[#e7ca83]">Prayas Adhyayan Chakra · Literature</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-extrabold leading-tight sm:text-6xl">Stories that open doors. Ideas that travel.</h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-white/75 sm:text-lg">
            Explore books that spark curiosity, celebrate our voices, and make room for a more thoughtful world.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#books" className="inline-flex items-center gap-2 rounded-full bg-[#f0d48e] px-5 py-3 text-sm font-extrabold text-[#342d23] hover:bg-[#f6e2ae]">Explore books <ArrowRight size={17} /></a>
            <a href="#publish" className="inline-flex items-center gap-2 rounded-full border border-white/35 px-5 py-3 text-sm font-bold text-white hover:bg-white/10">Propose a book <BookOpen size={17} /></a>
          </div>
        </div>
      </section>

      <section id="books" className="scroll-mt-24 px-5 py-14 sm:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3" aria-label="Prayas Book Rally and Prayas logos">
              <Image
                src="/images/Prayas/PRAYAS BOOK RALLY.jpeg"
                alt="Prayas Book Rally logo"
                width={64}
                height={64}
                className="h-12 w-12 rounded-lg object-contain sm:h-16 sm:w-16"
              />
              <Image
                src="/images/Prayas/logo.jpg"
                alt="Prayas Adhyayan Chakra logo"
                width={64}
                height={64}
                className="h-12 w-12 rounded-lg object-contain sm:h-16 sm:w-16"
              />
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="relative block">
                <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#837c68]" />
                <input value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }} placeholder="Search books or authors" className="w-full rounded-full border border-[#342d23]/15 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#7b2f32] sm:w-60" aria-label="Search books or authors" />
              </label>
              <label className="relative block">
                <select value={category} onChange={(event) => { setCategory(event.target.value); setCurrentPage(1); }} className="w-full appearance-none rounded-full border border-[#342d23]/15 bg-white py-2.5 pl-4 pr-10 text-sm outline-none focus:border-[#7b2f32] sm:w-48" aria-label="Filter by category">
                  {categories.map((item) => <option key={item}>{item}</option>)}
                </select>
                <ChevronDown size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#837c68]" />
              </label>
            </div>
          </div>

          {setupMessage && <p role="status" className="mt-6 rounded-xl border border-[#e4d7b4] bg-[#fff9e9] px-4 py-3 text-sm text-[#624a1f]">{setupMessage}</p>}

          {filteredBooks.length ? (
            <>
            <div className="mt-8 grid grid-cols-3 gap-2 sm:gap-5">
              {visibleBooks.map((book) => (
                <article key={book.id} className="group min-w-0 overflow-hidden rounded-2xl border border-[#342d23]/10 bg-white shadow-[0_8px_24px_rgba(54,41,27,.04)] sm:rounded-3xl">
                  <div className="relative grid aspect-[3/4] place-items-center overflow-hidden bg-[#eee6d4]">
                    {book.cover_image_url && !failedImages.has(book.cover_image_url) ? (
                      <Image
                        src={book.cover_image_url}
                        alt={`Cover of ${book.name}`}
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 33vw, 33vw"
                        onError={() => setFailedImages((current) => new Set(current).add(book.cover_image_url!))}
                        className="object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                    ) : <BookOpen size={48} strokeWidth={1.2} className="text-[#9c8260]" aria-hidden="true" />}
                    {book.is_featured && <span className="absolute left-1 top-1 rounded-full bg-[#f0d48e] px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wide text-[#493522] sm:left-3 sm:top-3 sm:px-3 sm:py-1 sm:text-[10px]">Featured</span>}
                  </div>
                  <div className="p-2 sm:p-5">
                    <p className="line-clamp-2 min-h-6 text-[8px] font-bold uppercase leading-3 tracking-wide text-[#9a6a44] sm:min-h-0 sm:text-xs sm:leading-normal">{book.category} · {book.language}</p>
                    <h3 className="mt-1 line-clamp-2 text-xs font-extrabold leading-4 sm:mt-2 sm:text-lg sm:leading-6">{book.name}</h3>
                    <p className="mt-1 truncate text-[10px] text-[#79776c] sm:text-sm">by {book.author_name}</p>
                    <p className="mt-3 hidden min-h-[4.5rem] text-sm leading-6 text-[#6e6c61] sm:line-clamp-3 sm:block">{book.description}</p>
                    <div className="mt-2 flex flex-col items-stretch gap-2 border-t border-[#342d23]/10 pt-2 sm:mt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:pt-4">
                      <div className="flex flex-wrap items-baseline gap-x-1"><strong className="text-sm sm:text-lg">{money(book.price)}</strong>{book.compare_at_price && <del className="text-[9px] text-[#8b877b] sm:ml-2 sm:text-xs">{money(book.compare_at_price)}</del>}</div>
                      <button type="button" onClick={() => addToCart(book)} disabled={book.stock_quantity < 1} className="inline-flex w-full items-center justify-center gap-1 rounded-full bg-[#7b2f32] px-2 py-2 text-[9px] font-bold leading-tight text-white hover:bg-[#66272a] disabled:cursor-not-allowed disabled:bg-[#999] sm:w-auto sm:gap-2 sm:px-4 sm:py-2.5 sm:text-xs">
                        <span className="sm:hidden">{book.stock_quantity > 0 ? "Add" : "Sold out"}</span>
                        <span className="hidden sm:inline">{book.stock_quantity > 0 ? "Add to basket" : "Out of stock"}</span>
                        <Plus size={13} className="hidden sm:block" />
                      </button>
                    </div>
                    <p className="mt-1 text-[8px] leading-3 text-[#898679] sm:mt-2 sm:text-[11px] sm:leading-normal">{book.stock_quantity > 0 ? `${book.stock_quantity} in stock` : "Currently unavailable"}{book.page_count ? ` · ${book.page_count} pages` : ""}</p>
                  </div>
                </article>
              ))}
            </div>
            {pageCount > 1 && (
              <nav className="mt-7 flex flex-wrap items-center justify-between gap-3" aria-label="Book pages">
                <p className="text-sm text-[#706e62]" aria-live="polite">
                  Showing {(page - 1) * booksPerPage + 1}–{Math.min(page * booksPerPage, filteredBooks.length)} of {filteredBooks.length} books
                </p>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setCurrentPage(page - 1)} disabled={page === 1} className="inline-flex items-center gap-1 rounded-full border border-[#342d23]/15 bg-white px-4 py-2.5 text-sm font-bold text-[#5b3931] hover:bg-[#eee6d4] disabled:cursor-not-allowed disabled:opacity-45">
                    <ChevronLeft size={16} /> Previous
                  </button>
                  <span className="px-2 text-sm font-semibold text-[#706e62]">Page {page} of {pageCount}</span>
                  <button type="button" onClick={() => setCurrentPage(page + 1)} disabled={page === pageCount} className="inline-flex items-center gap-1 rounded-full border border-[#342d23]/15 bg-white px-4 py-2.5 text-sm font-bold text-[#5b3931] hover:bg-[#eee6d4] disabled:cursor-not-allowed disabled:opacity-45">
                    Next <ChevronRight size={16} />
                  </button>
                </div>
              </nav>
            )}
            </>
          ) : (
            <div className="mt-8 rounded-3xl border border-dashed border-[#342d23]/20 bg-white/70 px-6 py-16 text-center">
              <BookOpen className="mx-auto text-[#9c8260]" size={34} />
              <p className="mt-4 font-bold">{books.length ? "No books match your search" : "The next chapter is being written"}</p>
              <p className="mt-1 text-sm text-[#79776c]">{books.length ? "Try another search or category." : "Our bookshop is being prepared. Check back soon for the first titles."}</p>
            </div>
          )}
        </div>
      </section>

      <section className="bg-[#eee6d4] px-5 py-14 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-[.65fr_1.35fr] md:items-center">
          <div><p className="text-xs font-bold uppercase tracking-[.2em] text-[#8b5a3c]">A shared reading culture</p><h2 className="mt-2 text-3xl font-extrabold">Ideas belong in everyone&apos;s hands.</h2></div>
          <p className="max-w-3xl leading-7 text-[#656255]">Prayas Book Rally brings readers and writers together through books that encourage dialogue, deepen understanding, and make space for the voices of our communities.</p>
        </div>
      </section>

      <section id="publish" className="scroll-mt-24 px-5 py-14 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[.8fr_1.2fr]">
          <div className="lg:pt-4">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-[#8b5a3c]">For writers</p>
            <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Have a book to share?</h2>
            <p className="mt-4 max-w-xl leading-7 text-[#706e62]">Send us a proposal with a short synopsis and, optionally, a PDF manuscript. Our editorial team will review it and get in touch about next steps. A proposal is not a guarantee of publication.</p>
            {!customerSignedIn && <div className="mt-6 flex flex-wrap gap-3"><Link href={LOGIN_URL} className="rounded-full bg-[#7b2f32] px-5 py-3 text-sm font-bold text-white hover:bg-[#66272a]">Customer sign in</Link><Link href={SIGNUP_URL} className="rounded-full border border-[#342d23]/15 px-5 py-3 text-sm font-bold hover:bg-white">Create customer account</Link></div>}
            <div className="mt-8 rounded-2xl border border-[#e4d7b4] bg-[#fff9e9] p-4 text-sm leading-6 text-[#624a1f]"><CircleAlert size={18} className="mb-2" /><p>We accept proposals from customer accounts. Your proposal details are shared only with the Prayas Book Rally editorial administrators.</p></div>
          </div>
          <div className="rounded-3xl border border-[#342d23]/10 bg-white p-5 shadow-[0_8px_24px_rgba(54,41,27,.04)] sm:p-8">
            <h3 className="text-xl font-extrabold">Book proposal</h3>
            <p className="mt-1 text-sm text-[#79776c]">Tell us about the book and its intended readers.</p>
            {requestMessage && <p role={requestError ? "alert" : "status"} className={`mt-4 rounded-xl px-4 py-3 text-sm ${requestError ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{requestMessage}</p>}
            {customerSignedIn ? (
              <form onSubmit={(event) => void submitProposal(event)} className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-semibold">Book title<input name="title" required minLength={2} maxLength={160} className="mt-2 w-full rounded-xl border border-[#342d23]/15 px-3 py-2.5 font-normal outline-none focus:border-[#7b2f32]" /></label>
                <label className="text-sm font-semibold">Author name<input name="authorName" required minLength={2} maxLength={120} className="mt-2 w-full rounded-xl border border-[#342d23]/15 px-3 py-2.5 font-normal outline-none focus:border-[#7b2f32]" /></label>
                <label className="text-sm font-semibold">Email<input name="email" required type="email" maxLength={254} autoComplete="email" className="mt-2 w-full rounded-xl border border-[#342d23]/15 px-3 py-2.5 font-normal outline-none focus:border-[#7b2f32]" /></label>
                <label className="text-sm font-semibold">Phone<input name="phone" required type="tel" inputMode="tel" maxLength={20} autoComplete="tel" className="mt-2 w-full rounded-xl border border-[#342d23]/15 px-3 py-2.5 font-normal outline-none focus:border-[#7b2f32]" /></label>
                <label className="text-sm font-semibold sm:col-span-2">Genre / category<input name="category" required minLength={2} maxLength={80} placeholder="e.g. fiction, poetry, history" className="mt-2 w-full rounded-xl border border-[#342d23]/15 px-3 py-2.5 font-normal outline-none focus:border-[#7b2f32]" /></label>
                <label className="text-sm font-semibold sm:col-span-2">Synopsis<textarea name="synopsis" required minLength={20} maxLength={4000} rows={5} className="mt-2 w-full resize-y rounded-xl border border-[#342d23]/15 px-3 py-2.5 font-normal outline-none focus:border-[#7b2f32]" /></label>
                <label className="text-sm font-semibold sm:col-span-2">PDF manuscript (optional)
                  <input name="manuscript" type="file" accept="application/pdf,.pdf" disabled={requestBusy} className="mt-2 block w-full rounded-xl border border-[#342d23]/15 bg-white px-3 py-2.5 text-sm font-normal file:mr-3 file:rounded-lg file:border-0 file:bg-[#eee6d4] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[#5b3931]" />
                  <span className="mt-1 block text-xs font-normal text-[#79776c]">PDF only, up to 10 MB. Stored privately and accessible to you and authorized Book Rally administrators.</span>
                </label>
                <label className="text-sm font-semibold sm:col-span-2">Sample text (optional)<textarea name="sampleText" maxLength={12000} rows={5} className="mt-2 w-full resize-y rounded-xl border border-[#342d23]/15 px-3 py-2.5 font-normal outline-none focus:border-[#7b2f32]" /></label>
                <button type="submit" disabled={requestBusy} className="inline-flex w-fit items-center gap-2 rounded-full bg-[#7b2f32] px-5 py-3 text-sm font-bold text-white hover:bg-[#66272a] disabled:opacity-50 sm:col-span-2">
                  {requestBusy ? "Submitting…" : "Submit proposal"} {requestBusy ? <span className="sr-only">Please wait</span> : <ArrowRight size={16} />}
                </button>
              </form>
            ) : (
              <p className="mt-5 rounded-xl bg-[#f7f3e8] p-4 text-sm leading-6 text-[#706e62]">Sign in or create a customer account to submit a proposal. You can include a synopsis and an optional sample excerpt.</p>
            )}
          </div>
        </div>
        {customerSignedIn && (
          <div className="mx-auto mt-8 max-w-7xl rounded-3xl border border-[#342d23]/10 bg-white p-5 sm:p-8">
            <h3 className="text-xl font-extrabold">Your proposals</h3>
            {myRequests.length ? (
              <div className="mt-4 divide-y divide-[#342d23]/10">
                {myRequests.map((item) => (
                  <article key={item.id} className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-start">
                    <div><h4 className="font-bold">{item.title}</h4><p className="mt-1 text-sm text-[#79776c]">{item.author_name} · {item.category} · {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(item.created_at))}</p></div>
                    <span className="w-fit rounded-full bg-[#eee6d4] px-3 py-1 text-xs font-bold capitalize">{item.status}</span>
                  </article>
                ))}
              </div>
            ) : <p className="mt-2 text-sm text-[#79776c]">You have not submitted a book proposal yet.</p>}
          </div>
        )}
      </section>

      <footer className="bg-[#392b2b] px-5 py-8 text-sm text-white/70">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <p><span className="font-extrabold text-white">PRAYAS BOOK RALLY</span><span className="mx-2 text-white/30">·</span> Literature for a curious, connected community.</p>
          <div className="flex gap-5"><Link href="/portal?store=prayas-book-rally" className="hover:text-white">Customer account</Link><Link href="/prayas-book-rally/admin" className="hover:text-white">Store admin</Link><Link href="/#wings" className="hover:text-white">Back to Prayas</Link></div>
        </div>
      </footer>

      <nav aria-label="Mobile storefront navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-[#342d23]/10 bg-[#f7f3e8]/95 pb-[env(safe-area-inset-bottom)] text-[#5b3931] shadow-[0_-8px_24px_rgba(36,53,43,.08)] backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-7xl grid-cols-4">
          <Link href="/prayas-book-rally" className="flex min-h-16 flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold"><LibraryBig size={19} /><span>Home</span></Link>
          <a href="#books" className="flex min-h-16 flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold"><Search size={19} /><span>Books</span></a>
          <button type="button" onClick={() => setCartOpen(true)} className="flex min-h-16 flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold"><span className="relative"><ShoppingBag size={19} /><span className="absolute -right-2 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-[#e6c982] px-1 text-[9px] font-bold text-[#342d23]">{itemCount}</span></span><span>Basket</span></button>
          <a href="#publish" className="flex min-h-16 flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold"><BookOpen size={19} /><span>Publish</span></a>
        </div>
      </nav>

      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45" onClick={() => setCartOpen(false)}>
          <aside className="flex h-full w-full max-w-xl flex-col bg-[#faf8f1] shadow-2xl" onClick={(event) => event.stopPropagation()} aria-label="Shopping basket">
            <div className="flex items-center justify-between border-b border-[#342d23]/10 px-6 py-5">
              <div><h2 className="text-xl font-extrabold">Your basket <span className="text-[#8b877b]">({itemCount})</span></h2><p className="mt-1 text-xs text-[#7d887f]">A good book is a journey.</p></div>
              <button type="button" onClick={() => setCartOpen(false)} className="rounded-full p-2 hover:bg-[#eee6d4]" aria-label="Close basket"><X size={21} /></button>
            </div>
            {cart.length === 0 ? (
              <div className="grid flex-1 place-content-center px-8 text-center">
                <ShoppingBag className="mx-auto text-[#9c8260]" size={34} /><p className="mt-4 font-bold">Your basket is empty.</p>
                <button type="button" onClick={() => setCartOpen(false)} className="mt-5 rounded-full bg-[#7b2f32] px-6 py-3 font-bold text-white">Browse books</button>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto px-6 py-5">
                <div className="space-y-4">
                  {cart.map(({ book, quantity }) => (
                    <div key={book.id} className="flex items-center gap-4 rounded-2xl bg-white p-4">
                      <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#eee6d4]">
                        {book.cover_image_url && !failedImages.has(book.cover_image_url)
                          ? <Image src={book.cover_image_url} alt="" width={64} height={64} unoptimized className="h-full w-full object-cover" />
                          : <BookOpen size={24} className="text-[#9c8260]" />}
                      </div>
                      <div className="min-w-0 flex-1"><p className="truncate font-bold">{book.name}</p><p className="mt-1 text-sm text-[#79776c]">{money(book.price)}</p></div>
                      <div className="flex items-center gap-2">
                        <button type="button" aria-label={`Remove one ${book.name}`} onClick={() => adjustQuantity(book.id, -1)} className="grid h-8 w-8 place-items-center rounded-full border border-[#342d23]/15"><Minus size={14} /></button>
                        <span className="w-5 text-center text-sm font-bold">{quantity}</span>
                        <button type="button" aria-label={`Add one ${book.name}`} disabled={quantity >= book.stock_quantity} onClick={() => adjustQuantity(book.id, 1)} className="grid h-8 w-8 place-items-center rounded-full border border-[#342d23]/15 disabled:opacity-40"><Plus size={14} /></button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-6 flex justify-between border-t border-[#342d23]/10 pt-5 text-lg font-extrabold"><span>Subtotal</span><span>{money(subtotal)}</span></div>
                <p className="mt-1 text-xs text-[#898679]">Delivery charges, if any, are confirmed before payment.</p>
                <div className="mt-6 rounded-2xl border border-[#e4d7b4] bg-[#fff9e9] p-4" role="status">
                  <p className="flex items-center gap-2 text-sm font-bold text-[#624a1f]"><CircleAlert size={17} /> SBIePay checkout setup required</p>
                  <p className="mt-2 text-sm leading-6 text-[#806b44]">The SBIePay merchant flow has not been integrated yet. Official merchant documentation and server-side credentials are required before checkout can be implemented and verified. No payment or order will be accepted in the meantime.</p>
                </div>
                <button type="button" disabled className="mt-4 flex w-full cursor-not-allowed items-center justify-center rounded-full bg-[#7b2f32] px-5 py-4 font-extrabold text-white opacity-50">
                  Checkout unavailable
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
