"use client";

import Image from "next/image";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useState } from "react";

const navigation = [
  ["Home", "#home"],
  ["News", "#news"],
  ["Schools", "#schools"],
  ["Wings", "#wings"],
  ["E-commerce", "#initiatives"],
  ["About us", "#about"],
];

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-ink/10 bg-cream/95 backdrop-blur">
      <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-5 px-5 py-3 lg:px-8">
        <Link href="/#home" className="flex shrink-0 items-center gap-3">
          <Image
            src="/images/Prayas/logo.jpg"
            alt="Prayas Adhyayan Chakra logo"
            width={48}
            height={48}
            className="h-12 w-12 rounded-full object-cover"
          />
          <span className="max-w-40 text-sm font-bold leading-tight text-ink sm:max-w-none sm:text-base">
            Prayas Adhyayan Chakra
            <span className="mt-1 block text-[10px] font-medium uppercase tracking-[.18em] text-leaf">
              Bokakhat · Assam
            </span>
          </span>
        </Link>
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
          aria-label="Main navigation"
          className={`${menuOpen ? "flex" : "hidden"} absolute left-0 right-0 top-full z-40 flex-col gap-1 border-b border-ink/10 bg-cream px-5 py-3 text-sm font-semibold text-ink/75 shadow-card lg:static lg:flex lg:flex-row lg:items-center lg:gap-7 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
        >
          {navigation.map(([label, href]) => (
            <Link
              key={label}
              href={href}
              onClick={() => setMenuOpen(false)}
              className="rounded-lg px-3 py-2 transition hover:bg-white/70 hover:text-leaf lg:whitespace-nowrap lg:px-0 lg:py-2 lg:hover:bg-transparent"
            >
              {label}
            </Link>
          ))}
          <Link
            href="/login"
            onClick={() => setMenuOpen(false)}
            className="mt-1 inline-flex justify-center rounded-full bg-ink px-4 py-2.5 text-xs font-bold text-white transition hover:bg-leaf lg:hidden"
          >
            Portal login
          </Link>
        </nav>
        <Link href="/login" className="hidden whitespace-nowrap rounded-full bg-ink px-4 py-2.5 text-xs font-bold text-white transition hover:bg-leaf lg:inline-flex">
          Portal login
        </Link>
      </div>
    </header>
  );
}
