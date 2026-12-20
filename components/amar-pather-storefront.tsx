"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Heart,
  House,
  Leaf,
  LogOut,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  UserRound,
  X,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { AmarPatherProduct, AmarPatherSettings } from "@/lib/amar-pather";

type CartLine = { product: AmarPatherProduct; quantity: number };
const ACCOUNT_URL = "/portal?store=amar-pather";
const SIGNUP_URL = "/customer-signup?returnTo=%2Fportal%3Fstore%3Damar-pather";
const LOGIN_URL = "/login?returnTo=%2Fportal%3Fstore%3Damar-pather";
const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);

export function AmarPatherStorefront({
  products,
  settings,
  setupMessage,
}: {
  products: AmarPatherProduct[];
  settings: AmarPatherSettings;
  setupMessage: string | null;
}) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [customerSignedIn, setCustomerSignedIn] = useState(false);
  const [signOutBusy, setSignOutBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [likedProductIds, setLikedProductIds] = useState<Set<string>>(() => new Set());
  const [failedImageUrls, setFailedImageUrls] = useState<Set<string>>(() => new Set());
  const supabase = createSupabaseBrowserClient();
  const router = useRouter();

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setCustomerSignedIn(Boolean(session));
      setAuthError("");
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthError(error.message);
      setCustomerSignedIn(Boolean(data.session));
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    const refreshCatalog = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", refreshCatalog);
    return () => document.removeEventListener("visibilitychange", refreshCatalog);
  }, [router]);

  useEffect(() => {
    setCart((current) => current.flatMap((line) => {
      const product = products.find((item) => item.id === line.product.id);
      if (!product) return [];
      const quantity = Math.min(line.quantity, product.stock_quantity);
      return quantity > 0 ? [{ product, quantity }] : [];
    }));
  }, [products]);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(products.map((product) => product.category))).sort()],
    [products],
  );
  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return products.filter((product) =>
      (category === "All" || product.category === category)
      && (!normalizedSearch || `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(normalizedSearch)),
    );
  }, [category, products, search]);
  const count = cart.reduce((total, line) => total + line.quantity, 0);
  const subtotal = cart.reduce((total, line) => total + line.product.price * line.quantity, 0);

  function addToCart(product: AmarPatherProduct) {
    setCart((current) => {
      const line = current.find((item) => item.product.id === product.id);
      if (line) {
        return current.map((item) => item.product.id === product.id
          ? { ...item, quantity: Math.min(item.quantity + 1, product.stock_quantity) }
          : item);
      }
      return [...current, { product, quantity: 1 }];
    });
  }

  function changeQuantity(productId: string, delta: number) {
    setCart((current) => current.flatMap((line) => {
      if (line.product.id !== productId) return [line];
      const quantity = Math.min(line.product.stock_quantity, line.quantity + delta);
      return quantity > 0 ? [{ ...line, quantity }] : [];
    }));
  }

  function toggleProductLike(productId: string) {
    setLikedProductIds((current) => {
      const next = new Set(current);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  }

  function markImageFailed(imageUrl: string | null) {
    if (!imageUrl) return;
    setFailedImageUrls((current) => {
      if (current.has(imageUrl)) return current;
      const next = new Set(current);
      next.add(imageUrl);
      return next;
    });
  }

  async function signOut() {
    if (!supabase || signOutBusy) return;
    setSignOutBusy(true);
    setAuthError("");
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setCustomerSignedIn(false);
      setMobileMenuOpen(false);
      router.refresh();
    } catch (signOutError) {
      setAuthError(signOutError instanceof Error ? signOutError.message : "Could not sign out. Please try again.");
    } finally {
      setSignOutBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f5ef] pb-20 text-[#24352b] md:pb-0">
      <header className="sticky top-0 z-30 border-b border-[#294538]/10 bg-[#f7f5ef]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-3.5">
          <Link href="/amar-pather" className="flex items-center gap-3" aria-label="Amar Pather home">
            <Image
              src="/images/AAMAR POTHAR/AAMARPOTHAR.jpeg"
              alt="Amar Pather logo"
              width={48}
              height={48}
              className="h-11 w-11 rounded-xl object-cover"
            />
            <span>
              <span className="block text-lg font-extrabold tracking-tight">AMAR PATHER</span>
              <span className="block text-[10px] font-bold uppercase tracking-[.2em] text-[#55705c]">Made in Assam</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-semibold md:flex" aria-label="Main navigation">
            <a href="#shop" className="hover:text-[#b26b27]">Shop</a>
            <a href="#categories" className="hover:text-[#b26b27]">Categories</a>
            <a href="#story" className="hover:text-[#b26b27]">Our story</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href={customerSignedIn ? ACCOUNT_URL : LOGIN_URL}
              className="inline-flex items-center gap-2 rounded-full border border-[#294538]/15 px-3 py-2.5 text-sm font-bold text-[#31553f] hover:bg-[#e8ede3]"
              aria-label={customerSignedIn ? "My account" : "Login"}
              title={customerSignedIn ? "My account" : "Login"}
            >
              <UserRound size={19} aria-hidden="true" />
              <span className="hidden sm:inline">{customerSignedIn ? "My account" : "Login"}</span>
            </Link>
            {customerSignedIn ? (
              <button
                type="button"
                onClick={() => void signOut()}
                disabled={signOutBusy}
                className="inline-flex items-center gap-2 rounded-full border border-[#294538]/15 px-3 py-2.5 text-sm font-bold text-[#31553f] hover:bg-[#e8ede3] disabled:opacity-50"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={18} aria-hidden="true" />
                <span className="hidden xl:inline">{signOutBusy ? "Signing out…" : "Sign out"}</span>
              </button>
            ) : (
              <Link
                href={SIGNUP_URL}
                className="hidden rounded-full bg-[#edc978] px-4 py-2.5 text-sm font-bold text-[#24352b] hover:bg-[#f5daa0] lg:inline-flex"
              >
                Create account
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="grid h-10 w-10 place-items-center rounded-full border border-[#294538]/15 text-[#31553f] hover:bg-[#e8ede3] md:hidden"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative inline-flex items-center gap-2 rounded-full bg-[#224b3a] px-3.5 py-2.5 text-sm font-bold text-white hover:bg-[#183b2c]"
              aria-label={`Open shopping bag, ${count} items`}
            >
              <ShoppingBag size={17} /> <span className="hidden sm:inline">Bag</span>
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#edc978] px-1 text-[11px] text-[#24352b]">{count}</span>
            </button>
          </div>
        </div>
        {mobileMenuOpen && (
          <nav className="space-y-1 border-t border-[#294538]/10 bg-[#f7f5ef] px-5 py-3 text-sm font-semibold md:hidden" aria-label="Mobile navigation">
            <a href="#shop" onClick={() => setMobileMenuOpen(false)} className="block rounded-xl px-3 py-3 hover:bg-[#e8ede3]">Shop</a>
            <a href="#categories" onClick={() => setMobileMenuOpen(false)} className="block rounded-xl px-3 py-3 hover:bg-[#e8ede3]">Categories</a>
            <a href="#story" onClick={() => setMobileMenuOpen(false)} className="block rounded-xl px-3 py-3 hover:bg-[#e8ede3]">Our story</a>
            <Link
              href={customerSignedIn ? ACCOUNT_URL : LOGIN_URL}
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-xl px-3 py-3 hover:bg-[#e8ede3]"
            >
              {customerSignedIn ? "My account" : "Login"}
            </Link>
            {customerSignedIn ? (
              <button
                type="button"
                onClick={() => void signOut()}
                disabled={signOutBusy}
                className="block w-full rounded-xl px-3 py-3 text-left hover:bg-[#e8ede3] disabled:opacity-50"
              >
                {signOutBusy ? "Signing out…" : "Sign out"}
              </button>
            ) : (
              <Link href={SIGNUP_URL} onClick={() => setMobileMenuOpen(false)} className="block rounded-xl px-3 py-3 hover:bg-[#e8ede3]">
                Create account
              </Link>
            )}
          </nav>
        )}
      </header>

      {authError && (
        <div className="mx-auto mt-3 max-w-7xl px-5">
          <p role="alert" className="rounded-xl bg-[#fff1e9] px-4 py-3 text-sm text-[#824728]">{authError}</p>
        </div>
      )}

      {setupMessage && (
        <div className="mx-auto mt-4 max-w-7xl px-5">
          <p role="status" className="rounded-xl border border-[#d6b66e]/50 bg-[#fff9e9] px-4 py-3 text-sm text-[#624a1f]">{setupMessage}</p>
        </div>
      )}

      <section className="relative overflow-hidden bg-[#214a39] text-white">
        <div className="absolute inset-0 opacity-30" aria-hidden="true">
          <div className="absolute -right-20 -top-32 h-[28rem] w-[28rem] rounded-full border border-[#e6c982]/35" />
          <div className="absolute -right-5 -top-16 h-[22rem] w-[22rem] rounded-full border border-[#e6c982]/25" />
        </div>
        <div className="relative mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_7rem] items-center gap-3 px-5 py-12 sm:grid-cols-[minmax(0,1fr)_15rem] sm:gap-8 sm:py-20 lg:grid-cols-[1.1fr_.9fr] lg:py-24">
          <div>
            <p className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[.12em] text-[#f4d791] sm:mb-5 sm:gap-2 sm:px-4 sm:py-2 sm:text-xs sm:tracking-[.18em]">
              <Heart size={14} /> Rooted in Assam
            </p>
            <h1 className="max-w-3xl text-3xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              The good things <span className="font-serif font-medium italic text-[#f4d791]">from home.</span>
            </h1>
            <p className="mt-4 max-w-xl text-xs leading-5 text-white/75 sm:mt-6 sm:text-base sm:leading-7 lg:text-lg">
              Discover thoughtful finds made by the hands, harvests, and heritage of Assam.
            </p>
            <a href="#shop" className="mt-6 inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#edc978] px-2.5 py-2.5 text-[11px] font-bold leading-tight text-[#24352b] hover:bg-[#f5daa0] sm:mt-8 sm:gap-3 sm:px-6 sm:py-3.5 sm:text-base">
              Explore the collection <ArrowRight size={17} />
            </a>
          </div>
          <div className="relative ml-auto grid aspect-square w-full max-w-[7rem] place-items-center rounded-full border border-[#e6c982]/25 bg-[#f1d89c]/10 p-2 sm:mx-auto sm:max-w-[15rem] sm:p-5 lg:max-w-[17rem] lg:p-8">
            <div className="absolute inset-5 rounded-full border border-dashed border-[#e6c982]/40" />
            <div className="relative grid h-full w-full place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#47745a,#214a39_65%)] text-center shadow-[0_30px_90px_rgba(0,0,0,.2)]">
              <div>
                <p className="font-serif text-3xl text-[#f4d791] sm:text-5xl">অসম</p>
                <p className="mt-1 text-[6px] font-bold uppercase tracking-[.08em] text-white/70 sm:mt-2 sm:text-[10px] sm:tracking-[.2em]">A little Assam, wherever you are</p>
              </div>
            </div>
            <span className="absolute -bottom-1 left-0 rounded-full bg-[#f7f5ef] px-2 py-1 text-[7px] font-bold uppercase tracking-[.08em] text-[#31553f] shadow-lg sm:-bottom-2 sm:left-2 sm:px-5 sm:py-3 sm:text-xs sm:tracking-[.12em]">People · Place · Craft</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pt-8">
        <a href="#shop" aria-label="Shop Assam local products" className="block overflow-hidden rounded-2xl">
          <Image
            src="/images/amar-pather-promo.jpg"
            alt="Pure and authentic harvests from Assam, featuring locally made food products."
            width={1344}
            height={756}
            priority
            sizes="(max-width: 1280px) 100vw, 1280px"
            className="h-auto w-full"
          />
        </a>
      </section>

      <section id="shop" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-14">
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex shrink-0 items-center gap-1.5">
            <Image
              src="/images/Prayas/logo.jpg"
              alt="Prayas logo"
              width={36}
              height={36}
              className="h-7 w-7 rounded-lg object-cover sm:h-9 sm:w-9"
            />
            <Image
              src="/images/AAMAR POTHAR/AAMARPOTHAR.jpeg"
              alt="Amar Pather logo"
              width={36}
              height={36}
              className="h-7 w-7 rounded-lg object-cover sm:h-9 sm:w-9"
            />
          </div>
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-[#294538]/15 bg-white px-2.5 py-3 sm:min-w-64 sm:max-w-sm sm:flex-initial sm:gap-3 sm:px-4">
            <Search size={17} className="text-[#829084]" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find something lovely" className="w-full bg-transparent text-sm outline-none placeholder:text-[#97a095]" />
          </label>
        </div>
        <div id="categories" className="mt-8 scroll-mt-24 flex flex-nowrap gap-1 overflow-x-auto sm:gap-2">
          {categories.map((item) => (
            <button key={item} type="button" onClick={() => setCategory(item)} className={`shrink-0 rounded-full px-2 py-2 text-xs font-bold sm:px-4 sm:text-sm ${category === item ? "bg-[#224b3a] text-white" : "border border-[#294538]/15 bg-white text-[#526458] hover:border-[#224b3a]"}`}>
              {item}
            </button>
          ))}
        </div>
        {filteredProducts.length ? (
          <div className="mt-7 grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((product, index) => (
              <article key={product.id} className="group overflow-hidden rounded-xl border border-[#294538]/10 bg-white shadow-[0_10px_30px_rgba(36,53,43,.045)] sm:rounded-[1.6rem]">
                <div className={`relative grid aspect-square place-items-center overflow-hidden sm:aspect-[1.08] ${["bg-[#e5ebdf]", "bg-[#eee4d0]", "bg-[#dce9e7]", "bg-[#f0e2d4]"][index % 4]}`}>
                  {product.image_url && !failedImageUrls.has(product.image_url) ? (
                    <Image
                      src={product.image_url}
                      alt={product.name}
                      fill
                      unoptimized
                      sizes="(max-width: 639px) 33vw, (max-width: 1023px) 50vw, 25vw"
                      onError={() => markImageFailed(product.image_url)}
                      className="object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="relative grid h-36 w-36 place-items-center rounded-full border border-[#31553f]/15 bg-white/50 text-[#31553f] transition duration-500 group-hover:scale-105">
                      <Leaf size={37} strokeWidth={1.2} />
                      <span className="absolute bottom-7 text-[10px] font-bold uppercase tracking-[.15em]">{product.category}</span>
                    </div>
                  )}
                  {product.is_featured && <span className="absolute left-1 top-1 rounded-full bg-[#f4d791] px-1.5 py-1 text-[7px] font-extrabold uppercase leading-none tracking-tight text-[#4f4225] sm:left-4 sm:top-4 sm:px-3 sm:text-[10px] sm:tracking-[.1em]">Bestseller</span>}
                  {product.compare_at_price && product.compare_at_price > product.price && <span className="absolute right-1 top-1 rounded-full bg-white px-1.5 py-1 text-[7px] font-bold leading-none text-[#a34c39] sm:right-4 sm:top-4 sm:px-3 sm:text-[10px]"><span className="sm:hidden">Sale</span><span className="hidden sm:inline">Special price</span></span>}
                  <button
                    type="button"
                    onClick={() => toggleProductLike(product.id)}
                    aria-label={`${likedProductIds.has(product.id) ? "Unlike" : "Like"} ${product.name}`}
                    aria-pressed={likedProductIds.has(product.id)}
                    className="absolute bottom-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-[#a34c39] shadow-sm transition hover:scale-105 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#224b3a] sm:bottom-4 sm:right-4 sm:h-10 sm:w-10"
                  >
                    <Heart size={17} fill={likedProductIds.has(product.id) ? "currentColor" : "none"} aria-hidden="true" />
                  </button>
                </div>
                <div className="p-2 sm:p-5">
                  <p className="truncate text-[8px] font-extrabold uppercase tracking-wide text-[#a2622f] sm:text-[10px] sm:tracking-[.18em]">{product.category}</p>
                  <h3 title={product.name} className="mt-1 truncate text-[11px] font-bold leading-4 sm:mt-2 sm:text-lg sm:leading-normal">{product.name}</h3>
                  <p className="mt-2 hidden min-h-10 text-sm leading-5 text-[#778278] sm:block">{product.description}</p>
                  <div className="mt-2 flex flex-col items-stretch gap-2 sm:mt-5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <div>
                      <span className="text-xs font-extrabold sm:text-base">{money(product.price)}</span>
                      {product.compare_at_price && <span className="ml-2 hidden text-xs text-[#99a096] line-through sm:inline">{money(product.compare_at_price)}</span>}
                    </div>
                    <button type="button" disabled={product.stock_quantity < 1} onClick={() => addToCart(product)} className="w-full rounded-full bg-[#224b3a] px-2 py-2 text-[10px] font-bold text-white hover:bg-[#183b2c] disabled:cursor-not-allowed disabled:bg-[#aab5ac] sm:w-auto sm:px-4 sm:py-2.5 sm:text-xs">
                      {product.stock_quantity > 0 ? <><span className="sm:hidden">Add</span><span className="hidden sm:inline">Add to bag</span></> : "Sold out"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-3xl border border-dashed border-[#294538]/20 bg-white/60 px-6 py-16 text-center">
            <ShoppingBag className="mx-auto text-[#8d9b8d]" size={32} />
            <p className="mt-4 font-bold">No products found</p>
            <p className="mt-1 text-sm text-[#778278]">Try another search or category.</p>
          </div>
        )}
      </section>

      <section id="story" className="bg-[#e8ede3]">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-16 md:grid-cols-[.8fr_1.2fr] md:items-center md:py-20">
          <div className="text-[#31553f]"><Leaf size={40} strokeWidth={1.2} /><p className="mt-4 text-xs font-bold uppercase tracking-[.2em]">Our promise</p></div>
          <div>
            <h2 className="text-3xl font-extrabold sm:text-4xl">A marketplace with Assam at its heart.</h2>
            <p className="mt-4 max-w-3xl leading-7 text-[#667468]">Amar Pather brings together distinctive local products and the people behind them. We believe the best things carry a sense of place—and that local makers deserve a wider audience.</p>
            <Link href={customerSignedIn ? ACCOUNT_URL : SIGNUP_URL} className="mt-6 inline-flex items-center gap-2 font-bold text-[#31553f] hover:text-[#a2622f]">
              {customerSignedIn ? "Visit your account" : "Join our community"} <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="bg-[#183b2c] px-5 py-8 text-sm text-white/75">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <p><span className="font-extrabold text-white">AMAR PATHER</span> <span className="mx-2 text-white/30">·</span> Rooted in Assam, made for you.</p>
          <div className="flex gap-5"><Link href={customerSignedIn ? ACCOUNT_URL : LOGIN_URL} className="hover:text-white">{customerSignedIn ? "My account" : "Customer sign in"}</Link><Link href="/amar-pather/admin" className="hover:text-white">Store admin</Link></div>
        </div>
      </footer>

      <nav
        aria-label="Mobile storefront navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#294538]/10 bg-[#f7f5ef]/95 pb-[env(safe-area-inset-bottom)] text-[#31553f] shadow-[0_-8px_24px_rgba(36,53,43,.08)] backdrop-blur md:hidden"
      >
        <div className="mx-auto grid max-w-7xl grid-cols-4">
          <Link href="/amar-pather" className="flex min-h-16 flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold hover:text-[#a2622f]">
            <House size={19} aria-hidden="true" />
            <span>Home</span>
          </Link>
          <a href="#shop" className="flex min-h-16 flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold hover:text-[#a2622f]">
            <Search size={19} aria-hidden="true" />
            <span>Shop</span>
          </a>
          <button type="button" onClick={() => setCartOpen(true)} className="relative flex min-h-16 flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold hover:text-[#a2622f]" aria-label={`Open shopping bag, ${count} items`}>
            <span className="relative">
              <ShoppingBag size={19} aria-hidden="true" />
              <span className="absolute -right-2 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-[#edc978] px-1 text-[9px] font-bold text-[#24352b]">{count}</span>
            </span>
            <span>Bag</span>
          </button>
          <Link href={customerSignedIn ? ACCOUNT_URL : LOGIN_URL} className="flex min-h-16 flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold hover:text-[#a2622f]" aria-label={customerSignedIn ? "My account" : "Sign in"}>
            <UserRound size={19} aria-hidden="true" />
            <span>Account</span>
          </Link>
        </div>
      </nav>

      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45" onClick={() => setCartOpen(false)}>
          <aside className="flex h-full w-full max-w-xl flex-col bg-[#faf9f5] shadow-2xl" onClick={(event) => event.stopPropagation()} aria-label="Shopping bag">
            <div className="flex items-center justify-between border-b border-[#294538]/10 px-6 py-5">
              <div><h2 className="text-xl font-extrabold">Your bag <span className="text-[#879287]">({count})</span></h2><p className="mt-1 text-xs text-[#7d887f]">A little Assam, on its way.</p></div>
              <button type="button" onClick={() => setCartOpen(false)} className="rounded-full p-2 hover:bg-[#e9ede7]" aria-label="Close shopping bag"><X size={21} /></button>
            </div>
            {cart.length === 0 ? (
              <div className="grid flex-1 place-content-center px-8 text-center">
                <ShoppingBag className="mx-auto text-[#91a094]" size={34} />
                <p className="mt-4 font-bold">Your bag is waiting for something special.</p>
                <button type="button" onClick={() => setCartOpen(false)} className="mt-5 rounded-full bg-[#224b3a] px-6 py-3 font-bold text-white">Explore the collection</button>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto px-6 py-5">
                  <div className="space-y-4">
                    {cart.map((line) => (
                      <div key={line.product.id} className="flex items-center gap-4 rounded-2xl bg-white p-4">
                        <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-[#e8ede3] text-[#31553f]">{line.product.image_url && !failedImageUrls.has(line.product.image_url) ? <Image src={line.product.image_url} alt="" width={64} height={64} unoptimized onError={() => markImageFailed(line.product.image_url)} className="h-full w-full rounded-xl object-cover" /> : <Leaf size={25} />}</div>
                        <div className="min-w-0 flex-1"><p className="truncate font-bold">{line.product.name}</p><p className="mt-1 text-sm text-[#778278]">{money(line.product.price)}</p></div>
                        <div className="flex items-center gap-2">
                          <button type="button" aria-label={`Remove one ${line.product.name}`} onClick={() => changeQuantity(line.product.id, -1)} className="grid h-8 w-8 place-items-center rounded-full border border-[#294538]/15"><Minus size={14} /></button>
                          <span className="w-5 text-center text-sm font-bold">{line.quantity}</span>
                          <button type="button" aria-label={`Add one ${line.product.name}`} disabled={line.quantity >= line.product.stock_quantity} onClick={() => changeQuantity(line.product.id, 1)} className="grid h-8 w-8 place-items-center rounded-full border border-[#294538]/15 disabled:opacity-40"><Plus size={14} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-6 flex justify-between border-t border-[#294538]/10 pt-5 text-lg font-extrabold"><span>Subtotal</span><span>{money(subtotal)}</span></div>
                  <p className="mt-1 text-xs text-[#879287]">Delivery charges, if any, are confirmed by our team.</p>
                  <div className="mt-7 rounded-2xl border border-[#e4d7b4] bg-[#fff9e9] p-4" role="status">
                    <p className="text-sm font-bold text-[#624a1f]">SBI Pay only</p>
                    <p className="mt-1 text-sm leading-6 text-[#806b44]">Checkout is unavailable until SBI Pay is integrated. Cash on delivery and manual UPI are not accepted.</p>
                    {settings.support_phone && <p className="mt-2 text-xs text-[#806b44]">Questions? Contact {settings.support_phone}.</p>}
                  </div>
                  <button type="button" disabled className="mt-4 flex w-full cursor-not-allowed items-center justify-center rounded-full bg-[#224b3a] px-5 py-4 font-extrabold text-white opacity-50">
                    SBI Pay checkout unavailable
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
