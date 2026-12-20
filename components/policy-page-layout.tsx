import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";

export function PolicyPageLayout({
  title,
  summary,
  children,
}: {
  title: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-cream">
      <SiteHeader />
      <main className="px-5 py-10 sm:py-16">
        <article className="mx-auto max-w-4xl rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-9 lg:p-12">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">Prayas Adhyayan Chakra · Policies</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">{title}</h1>
          <p className="mt-4 leading-7 text-ink/65">{summary}</p>
          <p className="mt-3 text-xs text-ink/50">Last updated: December 20, 2026</p>
          <div className="mt-8 space-y-7 text-sm leading-7 text-ink/75">{children}</div>
          <div className="mt-9 rounded-2xl bg-[#fef2f2] p-5">
            <h2 className="font-bold text-ink">Questions or requests?</h2>
            <p className="mt-1 text-sm leading-6 text-ink/65">
              Contact Prayas Adhyayan Chakra at{" "}
              <a href="mailto:prayasadyayanchakra@gmail.com" className="font-semibold text-leaf underline underline-offset-2">
                prayasadyayanchakra@gmail.com
              </a>{" "}
              or <a href="tel:+916000803714" className="font-semibold text-leaf underline underline-offset-2">+91 60008 03714</a>.
            </p>
          </div>
        </article>
      </main>
    </div>
  );
}
