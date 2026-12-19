"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  CircleDollarSign,
  FilePlus2,
  Home,
  Info,
  Layers3,
  LogIn,
  Menu,
  Palette,
  ReceiptText,
  School,
  ShoppingBag,
  X,
} from "lucide-react";
import { useState } from "react";

type NavigationItem = {
  label: string;
  href: string;
  Icon: typeof Home;
};

const publicNavigation: NavigationItem[] = [
  { label: "Home", href: "/#home", Icon: Home },
  { label: "Schools", href: "/#schools", Icon: School },
  { label: "Wings", href: "/#wings", Icon: Layers3 },
  { label: "E-commerce", href: "/#initiatives", Icon: ShoppingBag },
  { label: "About us", href: "/#about", Icon: Info },
];

function schoolNavigation(schoolSlug: string): NavigationItem[] {
  const admissionHref = `/apply?school_id=${encodeURIComponent(schoolSlug)}`;
  return [
    { label: "Home", href: "#school-home", Icon: Home },
    { label: "Notification", href: "#notifications", Icon: Bell },
    { label: "Admission", href: admissionHref, Icon: FilePlus2 },
    { label: "Fee", href: "/portal", Icon: CircleDollarSign },
    { label: "Fee Structure", href: "#school-fees", Icon: ReceiptText },
    { label: "About Us", href: "#school-overview", Icon: Info },
    { label: "Login", href: "/login", Icon: LogIn },
  ];
}

function chitrakalaNavigation(): NavigationItem[] {
  return [
    { label: "Home", href: "#chitrakala-home", Icon: Home },
    { label: "Application", href: "#chitrakala-admission", Icon: FilePlus2 },
    { label: "Fee Structure", href: "#chitrakala-fees", Icon: ReceiptText },
    { label: "About Us", href: "#chitrakala-about", Icon: Info },
    { label: "Our Creation", href: "#chitrakala-creations", Icon: Palette },
    { label: "Login", href: "/login", Icon: LogIn },
  ];
}

export function SiteHeader({
  schoolSlug,
  wingSlug,
  backLink,
}: {
  schoolSlug?: string;
  wingSlug?: string;
  backLink?: { href: string; label: string };
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const isChitrakala = wingSlug === "bokakhat-chitrakala-bidyalay";
  const compactNavigation = Boolean(schoolSlug || isChitrakala);
  const compactNavigationText = isChitrakala
    ? "text-xs xl:gap-1.5 xl:px-1"
    : "text-xs xl:gap-1.5 xl:px-1 xl:text-[11px]";
  const navigation = schoolSlug
    ? schoolNavigation(schoolSlug)
    : isChitrakala
      ? chitrakalaNavigation()
      : publicNavigation;
  const homeHref = schoolSlug ? "#school-home" : isChitrakala ? "#chitrakala-home" : "/#home";
  const backNavigation = schoolSlug
    ? { href: "/#schools", label: "Back to schools" }
    : backLink;

  return (
    <header className="site-header sticky top-0 z-30 border-b border-ink/10 bg-cream/90 backdrop-blur-xl">
      <div className={`relative mx-auto flex max-w-7xl items-center justify-between gap-5 px-5 py-3 lg:px-8 ${compactNavigation ? "lg:gap-2" : ""}`}>
        <div className="flex shrink-0 items-center gap-2">
          {backNavigation && (
            <Link href={backNavigation.href} aria-label={backNavigation.label} title={backNavigation.label} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-leaf transition hover:bg-white/70 hover:text-leaf">
              <ArrowLeft size={16} aria-hidden="true" />
            </Link>
          )}
          <Link href={homeHref} className="flex shrink-0 items-center gap-3">
            <Image
              src="/images/Prayas/logo.jpg"
              alt="Prayas Adhyayan Chakra logo"
              width={48}
              height={48}
              className="h-12 w-12 rounded-lg border border-ink/10 bg-white object-contain p-0.5"
            />
            <span className={`max-w-40 text-sm font-bold leading-tight text-ink sm:max-w-none ${compactNavigation ? "sm:text-sm" : "sm:text-base"}`}>
              Prayas Adhyayan Chakra
              <span className="mt-1 block text-[10px] font-medium uppercase tracking-[.18em] text-leaf">
                Bokakhat · Assam
              </span>
            </span>
          </Link>
        </div>
        <button
          type="button"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          aria-controls="main-navigation"
          onClick={() => setMenuOpen((open) => !open)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink/15 text-ink lg:hidden"
        >
          {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
        <nav
          id="main-navigation"
          aria-label={schoolSlug ? "School navigation" : isChitrakala ? "Chitrakala navigation" : "Main navigation"}
          className={`${menuOpen ? "flex" : "hidden"} absolute left-0 right-0 top-full z-40 max-h-[calc(100dvh-5rem)] flex-col gap-1 overflow-y-auto border-b border-ink/10 bg-cream px-5 py-3 text-sm font-semibold text-ink/75 shadow-card lg:static lg:max-h-none lg:overflow-visible lg:flex-row lg:items-center lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none ${compactNavigation ? "lg:flex lg:gap-1 xl:gap-1" : "lg:flex lg:gap-7"}`}
        >
          {navigation.map(({ label, href, Icon }) => (
            <Link
              key={label}
              href={href}
              onClick={() => setMenuOpen(false)}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 transition hover:bg-white/70 hover:text-leaf lg:whitespace-nowrap lg:px-2 lg:py-2 lg:hover:bg-transparent ${compactNavigation ? compactNavigationText : "lg:px-0"}`}
            >
              <Icon size={15} className="shrink-0" aria-hidden="true" />
              {label}
            </Link>
          ))}
          {!schoolSlug && !isChitrakala && (
            <Link
              href="/login"
              onClick={() => setMenuOpen(false)}
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-leaf px-4 py-2.5 text-xs font-bold text-white transition hover:bg-red-700 lg:hidden"
            >
              <LogIn size={14} aria-hidden="true" />
              Portal login
            </Link>
          )}
        </nav>
        {!schoolSlug && !isChitrakala && (
          <Link href="/login" className="hidden items-center gap-2 whitespace-nowrap rounded-full bg-leaf px-4 py-2.5 text-xs font-bold text-white transition hover:bg-red-700 lg:inline-flex">
            <LogIn size={14} aria-hidden="true" />
            Portal login
          </Link>
        )}
      </div>
    </header>
  );
}
