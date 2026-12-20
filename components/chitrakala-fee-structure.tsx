import { CalendarDays, CircleAlert } from "lucide-react";
import { SchoolFeeSelector, type SchoolFeeClassOption } from "@/components/school-fee-selector";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const CHITRAKALA_WING_ID = "bokakhat-chitrakala-bidyalay";
const FEE_ORDER = ["admission", "monthly", "yearly", "exam", "other"];
const monthNames = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });

type FeeStructure = {
  id: string;
  class_name: string | null;
  fee_name: string;
  fee_type: string;
  amount: number | string;
  annual_fee_amount: number | string | null;
  academic_year: string;
};

type FeeBreakdown = {
  id: string;
  fee_structure_id: string;
  label: string;
  amount: number | string;
  due_month: number | null;
  due_day: number | null;
};

function latestFeeStructures(structures: FeeStructure[]): FeeStructure[] {
  const latest = new Map<string, FeeStructure>();
  for (const structure of structures) {
    const key = `${structure.class_name ?? ""}:${structure.fee_type}`;
    const current = latest.get(key);
    if (!current || structure.academic_year.localeCompare(current.academic_year) > 0) {
      latest.set(key, structure);
    }
  }

  return [...latest.values()].sort((left, right) => {
    const classOrder = (left.class_name ?? "").localeCompare(right.class_name ?? "");
    if (classOrder !== 0) return classOrder;
    return FEE_ORDER.indexOf(left.fee_type) - FEE_ORDER.indexOf(right.fee_type);
  });
}

function dueLabel(breakdown: FeeBreakdown): string | null {
  if (!breakdown.due_month || breakdown.due_month < 1 || breakdown.due_month > 12) return null;
  const month = monthNames.format(new Date(Date.UTC(2020, breakdown.due_month - 1, 1)));
  return breakdown.due_day ? `Due ${month} ${breakdown.due_day}` : `Due ${month}`;
}

function FeeNotice({ children, error = false }: { children: string; error?: boolean }) {
  const Icon = error ? CircleAlert : CalendarDays;
  return (
    <div
      role={error ? "alert" : "status"}
      className={`mt-5 flex items-start gap-3 rounded-2xl border p-5 text-sm leading-6 ${
        error ? "border-red-200 bg-red-50 text-red-800" : "border-ink/10 bg-white text-ink/65"
      }`}
    >
      <Icon className={`mt-0.5 shrink-0 ${error ? "text-red-600" : "text-leaf"}`} size={18} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

export async function ChitrakalaFeeStructure() {
  const service = createSupabaseServiceClient();
  if (!service) {
    return (
      <section id="chitrakala-fees" className="mt-8 scroll-mt-24" aria-labelledby="chitrakala-fee-title">
        <h2 id="chitrakala-fee-title" className="text-2xl font-bold text-ink sm:text-3xl">Fee Structure</h2>
        <FeeNotice error>Fee information is temporarily unavailable. Please contact the Chitrakala office.</FeeNotice>
      </section>
    );
  }

  const { data, error } = await service
    .from("fee_structures")
    .select("id, class_name, fee_name, fee_type, amount, annual_fee_amount, academic_year")
    .eq("wing_id", CHITRAKALA_WING_ID)
    .eq("active", true)
    .order("academic_year", { ascending: false })
    .order("class_name")
    .order("fee_type");

  if (error) {
    console.error("Unable to load Chitrakala fee structures:", error);
    return (
      <section id="chitrakala-fees" className="mt-8 scroll-mt-24" aria-labelledby="chitrakala-fee-title">
        <h2 id="chitrakala-fee-title" className="text-2xl font-bold text-ink sm:text-3xl">Fee Structure</h2>
        <FeeNotice error>Fee information could not be loaded. Please try again later or contact the Chitrakala office.</FeeNotice>
      </section>
    );
  }

  const latestStructures = latestFeeStructures((data ?? []) as FeeStructure[]);
  if (!latestStructures.length) {
    return (
      <section id="chitrakala-fees" className="mt-8 scroll-mt-24" aria-labelledby="chitrakala-fee-title">
        <h2 id="chitrakala-fee-title" className="text-2xl font-bold text-ink sm:text-3xl">Fee Structure</h2>
        <FeeNotice>No active fee schedule has been published yet. Please contact the Chitrakala office.</FeeNotice>
      </section>
    );
  }

  const { data: breakdownData, error: breakdownError } = await service
    .from("fee_breakdowns")
    .select("id, fee_structure_id, label, amount, due_month, due_day")
    .in("fee_structure_id", latestStructures.map(({ id }) => id))
    .order("due_month")
    .order("label")
    .order("id");
  if (breakdownError) {
    console.error("Unable to load Chitrakala fee breakdowns:", breakdownError);
  }

  const breakdownsByStructure = new Map<string, FeeBreakdown[]>();
  for (const breakdown of (breakdownData ?? []) as FeeBreakdown[]) {
    const entries = breakdownsByStructure.get(breakdown.fee_structure_id) ?? [];
    entries.push(breakdown);
    breakdownsByStructure.set(breakdown.fee_structure_id, entries);
  }

  const feesByClass = new Map<string, FeeStructure[]>();
  for (const structure of latestStructures) {
    const className = structure.class_name ?? "";
    const entries = feesByClass.get(className) ?? [];
    entries.push(structure);
    feesByClass.set(className, entries);
  }
  const feeClasses: SchoolFeeClassOption[] = [...feesByClass.entries()].map(([className, fees]) => ({
    value: className || "__all_classes__",
    label: className || "All classes",
    fees: fees.map((fee) => ({
      id: fee.id,
      feeName: fee.fee_name,
      feeType: fee.fee_type,
      amount: fee.amount,
      annualFeeAmount: fee.annual_fee_amount,
      academicYear: fee.academic_year,
      breakdowns: (breakdownsByStructure.get(fee.id) ?? []).map((breakdown) => ({
        id: breakdown.id,
        label: breakdown.label,
        amount: breakdown.amount,
        dueLabel: dueLabel(breakdown),
      })),
    })),
  }));

  return (
    <section id="chitrakala-fees" className="mt-8 scroll-mt-24" aria-labelledby="chitrakala-fee-title">
      <p className="text-xs font-bold uppercase tracking-[.18em] text-leaf">Current active schedule</p>
      <h2 id="chitrakala-fee-title" className="mt-2 text-2xl font-bold text-ink sm:text-3xl">Fee Structure</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/65">
        Select a course to see the latest active fees set by the PACB superadmin.
      </p>
      {breakdownError && (
        <FeeNotice error>Some installment details could not be loaded. Contact the Chitrakala office to confirm the schedule.</FeeNotice>
      )}
      <SchoolFeeSelector classes={feeClasses} />
    </section>
  );
}