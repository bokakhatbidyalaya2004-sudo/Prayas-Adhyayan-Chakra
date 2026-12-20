import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PrayasBookRallyAdmin } from "@/components/prayas-book-rally-admin";

export const metadata: Metadata = {
  title: "Bookshop administration | Prayas Publication",
  robots: { index: false, follow: false },
};

export default function PrayasPublicationAdminPage() {
  return (
    <main className="min-h-screen bg-[#f7f3e8] px-5 py-8 text-[#252b25] sm:py-12">
      <div className="mx-auto max-w-7xl">
        <Link href="/prayas-publication" className="inline-flex items-center gap-2 text-sm font-bold text-[#5b3931] hover:text-[#8b5a3c]">
          <ArrowLeft size={16} /> Back to Prayas Publication
        </Link>
        <PrayasBookRallyAdmin publication />
      </div>
    </main>
  );
}
