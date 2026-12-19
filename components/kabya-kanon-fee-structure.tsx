import { CalendarDays, CircleAlert } from "lucide-react";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const KABYA_KANON_WING_ID = "prayas-kabya-kanon";

type FeeRow = {
  id: string;
  class_name: string | null;
  fee_name: string;
  amount: number | string;
  academic_year: string;
};

function Notice({ children, error = false }: { children: string; error?: boolean }) {
  const Icon = error ? CircleAlert : CalendarDays;
  return (
    <div role={error ? "alert" : "status"} className={`mt-5 flex items-start gap-3 rounded-2xl border p-5 text-sm leading-6 ${error ? "border-red-200 bg-red-50 text-red-800" : "border-ink/10 bg-white text-ink/65"}`}>
      <Icon className={`mt-0.5 shrink-0 ${error ? "text-red-600" : "text-leaf"}`} size={18} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

export async function KabyaKanonFeeStructure() {
  const service = createSupabaseServiceClient();
  if (!service) {
    return <section id="kabya-kanon-fees" className="mt-8 scroll-mt-24"><h2 className="text-2xl font-bold text-ink sm:text-3xl">Fee Structure</h2><Notice error>Fee information is temporarily unavailable. Please contact Prayas Kabya Kanon.</Notice></section>;
  }
  const { data, error } = await service.from("fee_structures")
    .select("id, class_name, fee_name, amount, academic_year")
    .eq("wing_id", KABYA_KANON_WING_ID)
    .eq("fee_name", "Monthly fee")
    .eq("fee_type", "monthly")
    .eq("active", true)
    .order("academic_year", { ascending: false })
    .order("class_name");
  if (error) {
    console.error("Unable to load Kabya Kanon fee structures:", error);
    return <section id="kabya-kanon-fees" className="mt-8 scroll-mt-24"><h2 className="text-2xl font-bold text-ink sm:text-3xl">Fee Structure</h2><Notice error>Fee information could not be loaded. Please try again later or contact Prayas Kabya Kanon.</Notice></section>;
  }
  const latest = new Map<string, FeeRow>();
  for (const fee of (data ?? []) as FeeRow[]) {
    const key = fee.class_name ?? "";
    if (!latest.has(key)) latest.set(key, fee);
  }
  const rows = [...latest.values()].sort((left, right) => (left.class_name ?? "").localeCompare(right.class_name ?? ""));
  const money = (amount: number | string) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(amount));

  return (
    <section id="kabya-kanon-fees" className="mt-8 scroll-mt-24">
      <p className="text-xs font-bold uppercase tracking-[.18em] text-leaf">Current active schedule</p>
      <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">Fee Structure</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/65">Monthly fees by Kabya Kanon course. No admission fee is charged.</p>
      {rows.length ? (
        <div className="mt-5 overflow-x-auto rounded-2xl border border-ink/10 bg-white">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="border-b border-ink/10 bg-cream/60 text-xs uppercase text-ink/50">
              <tr><th className="px-4 py-3">Course / class</th><th className="px-4 py-3">Monthly fee</th></tr>
            </thead>
            <tbody>{rows.map((row) => (
              <tr key={row.id} className="border-b border-ink/5">
                <td className="px-4 py-3">{row.class_name || "All classes"}</td>
                <td className="px-4 py-3 font-semibold">{money(row.amount)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <Notice>No active monthly fee schedule has been published yet. Please contact Prayas Kabya Kanon.</Notice>}
    </section>
  );
}