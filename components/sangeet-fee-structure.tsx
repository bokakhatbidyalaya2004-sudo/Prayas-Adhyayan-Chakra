import { CalendarDays, CircleAlert } from "lucide-react";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const SANGEET_WING_ID = "sangeet-kala-academy";

type FeeRow = {
  id: string;
  class_name: string | null;
  fee_name: string;
  fee_type: string;
  amount: number | string;
  academic_year: string;
};

function FeeNotice({ children, error = false }: { children: string; error?: boolean }) {
  const Icon = error ? CircleAlert : CalendarDays;
  return (
    <div role={error ? "alert" : "status"} className={`mt-5 flex items-start gap-3 rounded-2xl border p-5 text-sm leading-6 ${error ? "border-red-200 bg-red-50 text-red-800" : "border-ink/10 bg-white text-ink/65"}`}>
      <Icon className={`mt-0.5 shrink-0 ${error ? "text-red-600" : "text-leaf"}`} size={18} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

export async function SangeetFeeStructure() {
  const service = createSupabaseServiceClient();
  if (!service) {
    return <section id="sangeet-fees" className="mt-8 scroll-mt-24"><h2 className="text-2xl font-bold text-ink sm:text-3xl">Fee Structure</h2><FeeNotice error>Fee information is temporarily unavailable. Please contact Sangeet Kala Academy.</FeeNotice></section>;
  }

  const { data, error } = await service
    .from("fee_structures")
    .select("id, class_name, fee_name, fee_type, amount, academic_year")
    .eq("wing_id", SANGEET_WING_ID)
    .eq("active", true)
    .in("fee_type", ["admission", "monthly"])
    .order("academic_year", { ascending: false })
    .order("class_name")
    .order("fee_name");
  if (error) {
    console.error("Unable to load Sangeet fee structures:", error);
    return <section id="sangeet-fees" className="mt-8 scroll-mt-24"><h2 className="text-2xl font-bold text-ink sm:text-3xl">Fee Structure</h2><FeeNotice error>Fee information could not be loaded. Please try again later or contact Sangeet Kala Academy.</FeeNotice></section>;
  }

  const latest = new Map<string, FeeRow>();
  for (const fee of (data ?? []) as FeeRow[]) {
    const key = `${fee.class_name ?? ""}|${fee.fee_name}|${fee.fee_type}`;
    if (!latest.has(key)) latest.set(key, fee);
  }
  const grouped = new Map<string, { className: string; instrument: string; admission?: FeeRow; monthly?: FeeRow }>();
  for (const fee of latest.values()) {
    const key = `${fee.class_name ?? ""}|${fee.fee_name}`;
    const row = grouped.get(key) ?? { className: fee.class_name ?? "", instrument: fee.fee_name };
    if (fee.fee_type === "admission") row.admission = fee;
    if (fee.fee_type === "monthly") row.monthly = fee;
    grouped.set(key, row);
  }
  const feeRows = [...grouped.values()].sort((left, right) =>
    left.className.localeCompare(right.className) || left.instrument.localeCompare(right.instrument),
  );
  const money = (value: number | string) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value));

  return (
    <section id="sangeet-fees" className="mt-8 scroll-mt-24">
      <p className="text-xs font-bold uppercase tracking-[.18em] text-leaf">Current active schedule</p>
      <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">Fee Structure</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/65">Fees are shown by Sangeet course and instrument.</p>
      {feeRows.length ? (
        <div className="mt-5 overflow-x-auto rounded-2xl border border-ink/10 bg-white">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="border-b border-ink/10 bg-cream/60 text-xs uppercase text-ink/50">
              <tr><th className="px-4 py-3">Course / class</th><th className="px-4 py-3">Instrument</th><th className="px-4 py-3">Admission fee</th><th className="px-4 py-3">Monthly fee</th></tr>
            </thead>
            <tbody>{feeRows.map((row) => (
              <tr key={`${row.className}|${row.instrument}`} className="border-b border-ink/5">
                <td className="px-4 py-3">{row.className || "All classes"}</td>
                <td className="px-4 py-3">{row.instrument}</td>
                <td className="px-4 py-3 font-semibold">{row.admission ? money(row.admission.amount) : "—"}</td>
                <td className="px-4 py-3 font-semibold">{row.monthly ? money(row.monthly.amount) : "—"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <FeeNotice>No active fee schedule has been published yet. Please contact Sangeet Kala Academy.</FeeNotice>}
    </section>
  );
}
