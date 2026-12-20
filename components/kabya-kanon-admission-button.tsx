"use client";

import { FilePlus2 } from "lucide-react";

export function KabyaKanonAdmissionButton() {
  return (
    <button
      type="button"
      onClick={() => {
        window.dispatchEvent(new Event("kabya-kanon-admission-open"));
        document.getElementById("kabya-kanon-admission")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
      className="inline-flex w-fit items-center gap-2 rounded-full bg-leaf px-4 py-2.5 text-sm font-bold text-white transition hover:bg-leaf/90"
    >
      Apply for admission <FilePlus2 size={16} aria-hidden="true" />
    </button>
  );
}