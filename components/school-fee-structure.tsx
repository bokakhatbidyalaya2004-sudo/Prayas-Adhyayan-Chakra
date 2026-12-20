import { CalendarDays, CircleAlert } from "lucide-react";
import { SchoolFeeSelector, type SchoolFeeClassOption } from "@/components/school-fee-selector";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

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

const feeOrder = ["admission", "monthly", "yearly", "exam", "other"];
const classOrder = [
  "Ankur", "Sopan", "Kuhi", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
  "XI-SCIENCE", "XI-ARTS", "XI-COMMERCE", "XII-SCIENCE", "XII-ARTS", "XII-COMMERCE",
];
const monthNames = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });

function classLabel(className: string | null): string {
  if (!className) return "All classes";
  const [grade, stream] = className.split("-");
  return stream ? `${grade} ${stream[0]}${stream.slice(1).toLowerCase()}` : className;
}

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
    const leftClassOrder = classOrder.indexOf(left.class_name ?? "");
    const rightClassOrder = classOrder.indexOf(right.class_name ?? "");
    if (leftClassOrder !== rightClassOrder && leftClassOrder >= 0 && rightClassOrder >= 0) {
      return leftClassOrder - rightClassOrder;
    }
    const labelOrder = classLabel(left.class_name).localeCompare(classLabel(right.class_name));
    if (labelOrder !== 0) return labelOrder;
    return feeOrder.indexOf(left.fee_type) - feeOrder.indexOf(right.fee_type);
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
        error
          ? "border-red-200 bg-red-50 text-red-800"
          : "border-ink/10 bg-white text-ink/65"
      }`}
    >
      <Icon className={`mt-0.5 shrink-0 ${error ? "text-red-600" : "text-leaf"}`} size={18} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

export async function SchoolFeeStructure({ schoolId }: { schoolId: string }) {
  const service = createSupabaseServiceClient();
  if (!service) {
    return (
      <section className="mt-10" aria-labelledby="school-fees">
        <h2 id="school-fees" className="text-2xl font-bold text-ink sm:text-3xl">Fee structure</h2>
        <FeeNotice error>Fee information is temporarily unavailable. Please contact the school office.</FeeNotice>
      </section>
    );
  }

  const { data, error } = await service
    .from("fee_structures")
    .select("id, class_name, fee_name, fee_type, amount, annual_fee_amount, academic_year")
    .eq("school_id", schoolId)
    .eq("active", true)
    .order("academic_year", { ascending: false })
    .order("class_name")
    .order("fee_type");

  if (error) {
    console.error(`Unable to load fee structures for school portal ${schoolId}:`, error);
    return (
      <section className="mt-10" aria-labelledby="school-fees">
        <h2 id="school-fees" className="text-2xl font-bold text-ink sm:text-3xl">Fee structure</h2>
        <FeeNotice error>Fee information could not be loaded. Please try again later or contact the school office.</FeeNotice>
      </section>
    );
  }

  const latestStructures = latestFeeStructures((data ?? []) as FeeStructure[]);
  if (!latestStructures.length) {
    return (
      <section className="mt-10" aria-labelledby="school-fees">
        <h2 id="school-fees" className="text-2xl font-bold text-ink sm:text-3xl">Fee structure</h2>
        <FeeNotice>No active fee schedule has been published yet. Please contact the school office for current details.</FeeNotice>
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
    console.error(`Unable to load fee breakdowns for school portal ${schoolId}:`, breakdownError);
  }

  const breakdownsByStructure = new Map<string, FeeBreakdown[]>();
  for (const breakdown of (breakdownData ?? []) as FeeBreakdown[]) {
    const entries = breakdownsByStructure.get(breakdown.fee_structure_id) ?? [];
    entries.push(breakdown);
    breakdownsByStructure.set(breakdown.fee_structure_id, entries);
  }

  const feesByClass = new Map<string, FeeStructure[]>();
  for (const structure of latestStructures) {
    const key = structure.class_name ?? "";
    const entries = feesByClass.get(key) ?? [];
    entries.push(structure);
    feesByClass.set(key, entries);
  }

  const feeClasses: SchoolFeeClassOption[] = [...feesByClass.entries()].map(([className, fees]) => ({
    value: className || "__all_classes__",
    label: classLabel(className || null),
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
    <section className="mt-10" aria-labelledby="school-fees">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-leaf">
            Current active schedule
          </p>
          <h2 id="school-fees" className="mt-2 text-2xl font-bold text-ink sm:text-3xl">Fee structure</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/65">
            Select a class to view its published fees. The latest academic year is shown for each fee.
          </p>
        </div>
      </div>

      {breakdownError && (
        <FeeNotice error>Some installment details could not be loaded. Contact the school office to confirm the schedule.</FeeNotice>
      )}

      <SchoolFeeSelector classes={feeClasses} />
    </section>
  );
}
