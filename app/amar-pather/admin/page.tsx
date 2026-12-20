import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AmarPatherAdmin } from "@/components/amar-pather-admin";

export const metadata: Metadata = {
  title: "Store administration | Amar Pather",
  robots: { index: false, follow: false },
};

export default function AmarPatherAdminPage() {
  return (
    <main className="min-h-screen bg-[#f7f5ef] px-5 py-8 text-[#24352b] sm:py-12">
      <div className="mx-auto max-w-7xl">
        <Link href="/amar-pather" className="inline-flex items-center gap-2 text-sm font-bold text-[#31553f] hover:text-[#a2622f]">
          <ArrowLeft size={16} /> Back to Amar Pather
        </Link>
        <AmarPatherAdmin />
      </div>
    </main>
  );
}
