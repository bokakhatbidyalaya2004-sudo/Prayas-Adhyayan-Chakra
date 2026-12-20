"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  CalendarDays,
  CircleDollarSign,
  Download,
  FilePlus2,
  Home,
  Info,
  Layers3,
  LogIn,
  LogOut,
  Menu,
  Music2,
  Palette,
  ReceiptText,
  School,
  ShoppingBag,
  TrendingDown,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type NavigationItem = {
  label: string;
  href?: string;
  section?: string;
  Icon: typeof Home;
};

const publicNavigation: NavigationItem[] = [
  { label: "Home", href: "/#home", Icon: Home },
  { label: "Schools", href: "/#schools", Icon: School },
  { label: "Wings", href: "/#wings", Icon: Layers3 },
  { label: "Shop Assam", href: "/amar-pather", Icon: ShoppingBag },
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

function chitrakalaAdminNavigation(): NavigationItem[] {
  return [
    { label: "Dashboard", section: "overview", Icon: Home },
    { label: "Applications", section: "applications", Icon: FilePlus2 },
    { label: "Students", section: "students", Icon: School },
    { label: "Payments", section: "payments", Icon: CircleDollarSign },
    { label: "Timetable", section: "timetable", Icon: CalendarDays },
    { label: "Fee Structure", section: "fees", Icon: ReceiptText },
    { label: "Expenses", section: "expenses", Icon: TrendingDown },
    { label: "Artwork Gallery", section: "artworks", Icon: Palette },
  ];
}

function sangeetNavigation(): NavigationItem[] {
  return [
    { label: "Home", href: "#sangeet-home", Icon: Home },
    { label: "Admission", href: "#sangeet-admission", Icon: FilePlus2 },
    { label: "Fee Structure", href: "#sangeet-fees", Icon: ReceiptText },
    { label: "Gallery", href: "#sangeet-gallery", Icon: Music2 },
    { label: "About Us", href: "#sangeet-about", Icon: Info },
    { label: "Login", href: "/login", Icon: LogIn },
  ];
}

function sangeetAdminNavigation(): NavigationItem[] {
  return [
    { label: "Dashboard", section: "overview", Icon: Home },
    { label: "Applications", section: "applications", Icon: FilePlus2 },
    { label: "Approved students", section: "students", Icon: School },
    { label: "Fee payments", section: "payments", Icon: CircleDollarSign },
    { label: "Timetable", section: "timetable", Icon: CalendarDays },
    { label: "Music gallery", section: "gallery", Icon: Music2 },
    { label: "Wing overview", section: "wing-overview", Icon: Layers3 },
    { label: "Fee structure", section: "fees", Icon: ReceiptText },
    { label: "Expenses", section: "expenses", Icon: TrendingDown },
  ];
}

function kabyaKanonNavigation(): NavigationItem[] {
  return [
    { label: "Home", href: "#kabya-kanon-home", Icon: Home },
    { label: "Admission", href: "#kabya-kanon-admission", Icon: FilePlus2 },
    { label: "Fee Structure", href: "#kabya-kanon-fees", Icon: ReceiptText },
    { label: "Literary Gallery", href: "#kabya-kanon-literature", Icon: BookOpen },
    { label: "About Us", href: "#kabya-kanon-about", Icon: Info },
    { label: "Login", href: "/login", Icon: LogIn },
  ];
}

function kabyaKanonAdminNavigation(): NavigationItem[] {
  return [
    { label: "Dashboard", section: "overview", Icon: Home },
    { label: "Applications", section: "applications", Icon: FilePlus2 },
    { label: "Approved students", section: "students", Icon: School },
    { label: "Fee payments", section: "payments", Icon: CircleDollarSign },
    { label: "Timetable", section: "timetable", Icon: CalendarDays },
    { label: "Literary gallery", section: "gallery", Icon: BookOpen },
    { label: "Fee structure", section: "fees", Icon: ReceiptText },
    { label: "Expenses", section: "expenses", Icon: TrendingDown },
  ];
}

export function SiteHeader({
  schoolSlug,
  wingSlug,
  backLink,
  adminMode = false,
  adminSection,
  onAdminNavigate,
  onSignOut,
}: {
  schoolSlug?: string;
  wingSlug?: string;
  backLink?: { href: string; label: string };
  adminMode?: boolean;
  adminSection?: string;
  onAdminNavigate?: (section: string) => void;
  onSignOut?: () => void | Promise<void>;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [appInstalled, setAppInstalled] = useState(false);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const isChitrakala = wingSlug === "bokakhat-chitrakala-bidyalay";
  const isSangeet = wingSlug === "sangeet-kala-academy";
  const isKabyaKanon = wingSlug === "prayas-kabya-kanon";
  const compactNavigation = Boolean(schoolSlug || isChitrakala || isSangeet || isKabyaKanon);
  const compactNavigationText = isChitrakala
    ? "text-xs xl:gap-1.5 xl:px-1"
    : "text-xs xl:gap-1.5 xl:px-1 xl:text-[11px]";
  const navigation = schoolSlug
    ? schoolNavigation(schoolSlug)
    : isChitrakala
      ? adminMode ? chitrakalaAdminNavigation() : chitrakalaNavigation()
      : isSangeet
        ? adminMode ? sangeetAdminNavigation() : sangeetNavigation()
        : isKabyaKanon
          ? adminMode ? kabyaKanonAdminNavigation() : kabyaKanonNavigation()
      : publicNavigation;
  const homeHref = schoolSlug
    ? "#school-home"
    : isChitrakala
      ? adminMode ? "#chitrakala-admin-overview" : "#chitrakala-home"
      : isSangeet
        ? adminMode ? "#sangeet-admin-overview" : "#sangeet-home"
        : isKabyaKanon
          ? adminMode ? "#kabya-kanon-admin-overview" : "#kabya-kanon-home"
        : "/#home";
  const backNavigation = schoolSlug
    ? { href: "/#schools", label: "Back to schools" }
    : backLink;

  useEffect(() => {
    const displayMode = window.matchMedia("(display-mode: standalone)");
    setAppInstalled(
      displayMode.matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true,
    );

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
      setShowInstallHelp(false);
    };
    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setAppInstalled(true);
      setShowInstallHelp(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) {
      setShowInstallHelp((show) => !show);
      return;
    }

    try {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (outcome === "accepted") setAppInstalled(true);
    } catch (error) {
      console.error("Could not open the app installation prompt.", error);
      setInstallPrompt(null);
      setShowInstallHelp(true);
    }
  };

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
        <div className="relative flex items-center gap-2">
          {!appInstalled && (
            <button
              type="button"
              onClick={() => void handleInstall()}
              aria-label="Install Prayas Adhyayan Chakra"
              title="Install app"
              aria-expanded={showInstallHelp}
              aria-controls="install-app-help"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink/15 text-ink transition hover:bg-white/70 hover:text-leaf"
            >
              <Download size={19} aria-hidden="true" />
            </button>
          )}
          {showInstallHelp && !installPrompt && !appInstalled && (
            <p
              id="install-app-help"
              role="status"
              className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-ink/10 bg-white p-3 text-xs leading-5 text-ink shadow-card"
            >
              On iPhone or iPad, tap Share, then Add to Home Screen. Otherwise, choose Install app or Add to Home Screen from your browser menu.
            </p>
          )}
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
        </div>
        <nav
          id="main-navigation"
          aria-label={schoolSlug ? "School navigation" : isChitrakala ? adminMode ? "Chitrakala admin navigation" : "Chitrakala navigation" : isSangeet ? adminMode ? "Sangeet admin navigation" : "Sangeet navigation" : isKabyaKanon ? adminMode ? "Kabya Kanon admin navigation" : "Kabya Kanon navigation" : "Main navigation"}
          className={`${menuOpen ? "flex" : "hidden"} absolute left-0 right-0 top-full z-40 max-h-[calc(100dvh-5rem)] flex-col gap-1 overflow-y-auto border-b border-ink/10 bg-cream px-5 py-3 text-sm font-semibold text-ink/75 shadow-card lg:static lg:max-h-none lg:overflow-visible lg:flex-row lg:items-center lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none ${compactNavigation ? "lg:flex lg:gap-1 xl:gap-1" : "lg:flex lg:gap-7"}`}
        >
          {navigation.map(({ label, href, section, Icon }) => {
            const className = `inline-flex items-center gap-2 rounded-lg px-3 py-2 transition hover:bg-white/70 hover:text-leaf lg:whitespace-nowrap lg:px-2 lg:py-2 lg:hover:bg-transparent ${compactNavigation ? compactNavigationText : "lg:px-0"}`;
            if (adminMode && section) {
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onAdminNavigate?.(section);
                  }}
                  aria-current={adminSection === section ? "page" : undefined}
                  className={`${className} ${adminSection === section ? "text-leaf" : "text-ink/75"}`}
                >
                  <Icon size={15} className="shrink-0" aria-hidden="true" />
                  {label}
                </button>
              );
            }
            return (
              <Link
                key={label}
                href={href ?? "/"}
                onClick={() => {
                  setMenuOpen(false);
                  if (href === "#sangeet-admission") window.dispatchEvent(new Event("sangeet-admission-open"));
                  if (href === "#kabya-kanon-admission") window.dispatchEvent(new Event("kabya-kanon-admission-open"));
                }}
                className={`${className} text-ink/75`}
              >
                <Icon size={15} className="shrink-0" aria-hidden="true" />
                {label}
              </Link>
            );
          })}
          {onSignOut && (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                void onSignOut();
              }}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-ink/75 transition hover:bg-white/70 hover:text-leaf"
            >
              <LogOut size={15} aria-hidden="true" />
              Sign out
            </button>
          )}
          {!schoolSlug && !isChitrakala && !isSangeet && !isKabyaKanon && (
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
        {!schoolSlug && !isChitrakala && !isSangeet && !isKabyaKanon && (
          <Link href="/login" className="hidden items-center gap-2 whitespace-nowrap rounded-full bg-leaf px-4 py-2.5 text-xs font-bold text-white transition hover:bg-red-700 lg:inline-flex">
            <LogIn size={14} aria-hidden="true" />
            Portal login
          </Link>
        )}
      </div>
    </header>
  );
}
