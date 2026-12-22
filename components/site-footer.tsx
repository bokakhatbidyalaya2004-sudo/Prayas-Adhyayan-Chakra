import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  CreditCard,
  Facebook,
  FileText,
  Instagram,
  Landmark,
  Mail,
  MapPin,
  Phone,
  Youtube,
  type LucideIcon,
} from "lucide-react";
import { ConfidentialResolutionDialog } from "@/components/confidential-resolution-dialog";
import { portals } from "@/lib/portals";

const initiatives = portals.filter((portal) => portal.type === "initiative");
const socialLinks: { name: string; href: string; Icon?: LucideIcon }[] = [
  { name: "Facebook", href: "https://www.facebook.com/people/Prayas-Adhyayan-Chakra/100080221380779/", Icon: Facebook },
  { name: "Instagram", href: "https://www.instagram.com/prayasadhyayanchakra/", Icon: Instagram },
  { name: "X", href: "https://x.com/Prayasadyayan" },
  { name: "YouTube", href: "https://www.youtube.com/@PrayasAdyayanChakra", Icon: Youtube },
];

export function SiteFooter() {
  return (
    <footer id="contact" className="relative isolate overflow-hidden bg-[#183b2c] text-white">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#dc2626] via-[#f0d48e] to-[#dc2626]" />
      <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full border border-white/10" />
      <div className="pointer-events-none absolute -right-8 -top-12 h-48 w-48 rounded-full border border-white/10" />
      <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
        <div className="grid grid-cols-2 gap-x-5 gap-y-7 py-8 sm:gap-10 sm:py-12 lg:grid-cols-[1.4fr_.8fr_1fr_.9fr_1.2fr] lg:gap-8 lg:py-16">
          <div className="col-span-2 sm:col-span-1">
            <Link href="/#home" className="inline-flex items-center gap-3 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f0d48e]">
              <Image
                src="/images/Prayas/logo.jpg"
                alt="Prayas Adhyayan Chakra logo"
                width={56}
                height={56}
                className="h-11 w-11 rounded-xl border border-white/20 bg-white object-contain p-0.5 sm:h-14 sm:w-14"
              />
              <span>
                <span className="block text-base font-extrabold tracking-tight sm:text-lg">Prayas Adhyayan Chakra</span>
                <span className="mt-1 block text-[10px] font-bold uppercase tracking-[.2em] text-[#f0d48e]">Education · Culture · Community</span>
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-xs leading-5 text-white/70 sm:mt-5 sm:text-sm sm:leading-6">
              Working for equitable education and the preservation of Assam&apos;s living cultures since 1996.
            </p>
            <p className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-white/85 sm:mt-4 sm:text-sm">
              <Landmark size={16} className="text-[#f0d48e]" aria-hidden="true" />
              Bokakhat, Assam
            </p>
            <div className="mt-4">
              <p className="text-[9px] font-bold uppercase tracking-[.16em] text-white/55">Follow Prayas</p>
              <div className="mt-2 flex items-center gap-2">
                {socialLinks.map(({ name, href, Icon }) => (
                  <a
                    key={name}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Prayas Adhyayan Chakra on ${name}`}
                    title={name}
                    className="grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-white/5 text-white/80 transition hover:border-[#f0d48e]/60 hover:bg-white/10 hover:text-[#f0d48e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d48e]"
                  >
                    {Icon ? <Icon size={15} aria-hidden="true" /> : <span className="text-sm font-extrabold" aria-hidden="true">X</span>}
                  </a>
                ))}
              </div>
            </div>
          </div>

          <nav aria-label="Explore Prayas">
            <h2 className="text-xs font-extrabold uppercase tracking-[.18em] text-[#f0d48e]">Explore</h2>
            <ul className="mt-3 space-y-2 text-xs text-white/75 sm:mt-4 sm:space-y-3 sm:text-sm">
              <li><Link href="/#about" className="transition hover:text-white">About PACB</Link></li>
              <li><Link href="/#schools" className="transition hover:text-white">Our schools</Link></li>
              <li><Link href="/#wings" className="transition hover:text-white">Wings and programs</Link></li>
              <li><Link href="/#news" className="transition hover:text-white">News and updates</Link></li>
            </ul>
          </nav>

          <nav aria-label="Prayas initiatives">
            <h2 className="text-xs font-extrabold uppercase tracking-[.18em] text-[#f0d48e]">Initiatives</h2>
            <ul className="mt-3 space-y-2 text-xs text-white/75 sm:mt-4 sm:space-y-3 sm:text-sm">
              {initiatives.map((initiative) => {
                const href = initiative.slug === "amar-pathar"
                  ? "/amar-pather"
                  : initiative.slug === "publications"
                    ? "/prayas-publication"
                    : initiative.slug === "prayas-book-rally"
                      ? "/prayas-book-rally"
                      : `/portals/${initiative.slug}`;
                const label = initiative.slug === "publications" ? "Prayas Publication" : initiative.name;
                return <li key={initiative.slug}><Link href={href} className="transition hover:text-white">{label}</Link></li>;
              })}
            </ul>
          </nav>

          <nav aria-label="Account and administration">
            <h2 className="text-xs font-extrabold uppercase tracking-[.18em] text-[#f0d48e]">Account</h2>
            <ul className="mt-3 space-y-2 text-xs text-white/75 sm:mt-4 sm:space-y-3 sm:text-sm">
              <li><Link href="/login" className="transition hover:text-white">Portal / admin login</Link></li>
              <li><Link href="/confidential" className="transition hover:text-white">Confidential area</Link></li>
              <li>
                <a
                  href="/documents/Prayas_Adhyayan_Chakra_Teacher_Recruitment_Form.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 transition hover:text-white"
                >
                  <FileText size={15} className="shrink-0 text-[#f0d48e]" aria-hidden="true" />
                  Teacher recruitment form (PDF)
                </a>
              </li>
            </ul>
            <div className="mt-4"><ConfidentialResolutionDialog /></div>
          </nav>

          <section aria-labelledby="footer-contact-heading">
            <h2 id="footer-contact-heading" className="text-xs font-extrabold uppercase tracking-[.18em] text-[#f0d48e]">Contact us</h2>
            <p className="mt-2 text-xs leading-5 text-white/65 sm:mt-4 sm:text-sm sm:leading-6">Questions about Prayas? Get in touch.</p>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-white/80 sm:flex-col sm:gap-3 sm:text-sm">
              <li>
                <a href="tel:+916000803714" className="inline-flex items-center gap-2 transition hover:text-white">
                  <Phone size={15} className="shrink-0 text-[#f0d48e]" aria-hidden="true" />
                  +91 60008 03714
                </a>
              </li>
              <li>
                <a href="mailto:prayasadyayanchakra@gmail.com" className="inline-flex items-center gap-2 break-all transition hover:text-white">
                  <Mail size={15} className="shrink-0 text-[#f0d48e]" aria-hidden="true" />
                  prayasadyayanchakra@gmail.com
                </a>
              </li>
              <li>
                <a href="https://maps.app.goo.gl/JZJSSCbz2iC5QuYE6" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 transition hover:text-white">
                  <MapPin size={15} className="shrink-0 text-[#f0d48e]" aria-hidden="true" />
                  Bokakhat, Assam · View map
                </a>
              </li>
            </ul>
          </section>
        </div>

        <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-white/5 p-3 sm:mb-5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:p-5">
          <div className="flex items-start gap-3">
            <CreditCard size={19} className="mt-0.5 shrink-0 text-[#f0d48e]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold text-white">SBIePay payment gateway</h2>
              <p className="mt-1 text-xs leading-5 text-white/65">Gateway integration is pending. Online payments and checkout are currently unavailable.</p>
            </div>
          </div>
          <span className="w-fit rounded-full border border-[#f0d48e]/30 bg-[#f0d48e]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-[#f0d48e]">Integration pending</span>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/15 py-4 text-[11px] text-white/60 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-5 sm:text-xs">
          <p>&copy; {new Date().getFullYear()} Prayas Adhyayan Chakra. All rights reserved.</p>
          <nav aria-label="Policies" className="flex items-center gap-4">
            <Link href="/privacy-policy" className="transition hover:text-white">Privacy policy</Link>
            <Link href="/refund-policy" className="transition hover:text-white">Refund policy</Link>
          </nav>
          <div className="flex items-center gap-2">
            <a
              href="https://www.ashishalamkabir.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1.5 pl-1.5 pr-3 transition hover:border-white/30 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d48e]"
              aria-label="Created by Ashish Alam Kabir; open creator website in a new tab"
            >
              <Image
                src="/images/ashish-alam-kabir.png"
                alt=""
                width={36}
                height={36}
                className="h-9 w-9 rounded-full border border-white/20 object-cover"
              />
              <span>
                <span className="block text-[9px] font-bold uppercase tracking-[.15em] text-[#f0d48e]">Created by</span>
                <span className="mt-0.5 block text-xs font-semibold text-white/90">Ashish Alam Kabir</span>
              </span>
              <ArrowUpRight size={13} className="ml-1 text-white/65" aria-hidden="true" />
            </a>
            <a
              href="https://www.instagram.com/atheist_arian/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Ashish Alam Kabir on Instagram; opens in a new tab"
              title="Ashish Alam Kabir on Instagram"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/5 text-white/75 transition hover:border-[#f0d48e]/60 hover:bg-white/10 hover:text-[#f0d48e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d48e]"
            >
              <Instagram size={17} aria-hidden="true" />
            </a>
          </div>
          <Link href="/#home" className="inline-flex w-fit items-center gap-2 font-semibold text-white/75 transition hover:text-white">
            Back to top <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
