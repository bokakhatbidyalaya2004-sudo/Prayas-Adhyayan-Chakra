"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function SangeetAdmissionButton() {
  return (
    <Link
      href="#sangeet-admission"
      onClick={() => window.dispatchEvent(new Event("sangeet-admission-open"))}
      className="inline-flex w-fit items-center gap-2 rounded-full bg-leaf px-4 py-2.5 text-sm font-bold text-white transition hover:bg-leaf/90"
    >
      Admission <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}
