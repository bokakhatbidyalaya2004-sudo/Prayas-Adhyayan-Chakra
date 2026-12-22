"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle } from "lucide-react";
import {
  SCHOOL_FEE_BREAKDOWN_CATEGORIES,
  SchoolFeeTotalIcon,
  type SchoolFeeBreakdownCategory,
} from "@/lib/school-fee-breakdown";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type FeeBreakdownRow = {
  class_name: string;
  fee_category: SchoolFeeBreakdownCategory;
  new_admission_amount: number | string;
  renewal_amount: number | string;
};

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function SchoolFeeBreakdown({ schoolId }: { schoolId: string }) {
  const [rows, setRows] = useState<FeeBreakdownRow[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadBreakdowns() {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setErrorMessage("Fee breakdowns are temporarily unavailable.");
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from("school_class_fee_breakdowns")
          .select("class_name, fee_category, new_admission_amount, renewal_amount")
          .eq("school_id", schoolId);

        if (cancelled) return;
        if (error) {
          console.error(`Unable to load fee breakdowns for school portal ${schoolId}:`, error);
          setErrorMessage("Fee breakdowns could not be loaded. Please contact the school office.");
        } else {
          setRows((data ?? []) as FeeBreakdownRow[]);
        }
      } catch (loadError) {
        if (!cancelled) {
          console.error(`Unable to load fee breakdowns for school portal ${schoolId}:`, loadError);
          setErrorMessage("Fee breakdowns could not be loaded. Please contact the school office.");
        }
      }
      if (!cancelled) setLoading(false);
    }

    void loadBreakdowns();
    return () => {
      cancelled = true;
    };
  }, [schoolId]);

  const classes = useMemo(
    () => [...new Set(rows.map(({ class_name }) => class_name))].sort((left, right) => left.localeCompare(right)),
    [rows],
  );
  const selectedRows = rows.filter(({ class_name }) => class_name === selectedClass);
  const rowsByCategory = new Map(selectedRows.map((row) => [row.fee_category, row]));
  const hasCompleteBreakdown = SCHOOL_FEE_BREAKDOWN_CATEGORIES.every(({ value }) => rowsByCategory.has(value));
  const newAdmissionTotal = hasCompleteBreakdown
    ? SCHOOL_FEE_BREAKDOWN_CATEGORIES.reduce(
      (total, { value }) => total + Number(rowsByCategory.get(value)?.new_admission_amount ?? 0),
      0,
    )
    : null;
  const renewalTotal = hasCompleteBreakdown
    ? SCHOOL_FEE_BREAKDOWN_CATEGORIES.reduce(
      (total, { value }) => total + Number(rowsByCategory.get(value)?.renewal_amount ?? 0),
      0,
    )
    : null;

  return (
    <section className="mt-8 rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-8" aria-labelledby="school-fee-breakdown">
      <p className="text-xs font-bold uppercase tracking-[.18em] text-leaf">Fee Structure</p>
      <h2 id="school-fee-breakdown" className="mt-2 text-2xl font-bold text-ink sm:text-3xl">Fee Breakdown</h2>

      {errorMessage ? (
        <p role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />{errorMessage}
        </p>
      ) : loading ? (
        <p role="status" className="mt-5 rounded-xl bg-cream px-4 py-5 text-sm text-ink/60">Loading fee breakdown…</p>
      ) : classes.length ? (
        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(15rem,.75fr)_minmax(0,1.25fr)]">
          <div className="h-fit rounded-2xl border border-ink/10 bg-cream/50 p-5">
            <label htmlFor="public-fee-breakdown-class" className="block text-sm font-bold text-ink">Select class</label>
            <select
              id="public-fee-breakdown-class"
              value={selectedClass}
              onChange={(event) => setSelectedClass(event.target.value)}
              className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-sm font-semibold text-ink outline-none focus:border-leaf"
            >
              <option value="">Choose a class</option>
              {classes.map((className) => <option key={className} value={className}>{className}</option>)}
            </select>
            <p className="mt-3 text-xs leading-5 text-ink/55">Amounts are shown in Indian rupees (₹).</p>
          </div>

          {selectedClass ? (
            <div aria-live="polite">
              <div className="overflow-hidden rounded-2xl border border-ink/10 sm:hidden">
                <h3 className="bg-leaf/[.045] px-4 py-3 font-bold text-ink">{selectedClass} fee breakdown</h3>
                <div className="divide-y divide-ink/10">
                  {SCHOOL_FEE_BREAKDOWN_CATEGORIES.map(({ value, label, icon: Icon }) => {
                    const row = rowsByCategory.get(value);
                    return (
                      <article key={value} className="px-4 py-3">
                        <h4 className="flex items-center gap-2 font-semibold text-ink">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-leaf/10 text-leaf">
                            <Icon size={16} aria-hidden="true" />
                          </span>
                          {label}
                        </h4>
                        <div className="mt-2 grid grid-cols-2 gap-3">
                          <div>
                            <p className="text-xs text-ink/55">New admission</p>
                            <p className="mt-1 font-semibold text-ink/80">
                              {row ? currency.format(Number(row.new_admission_amount)) : "—"}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-ink/55">Renewal</p>
                            <p className="mt-1 font-semibold text-ink/80">
                              {row ? currency.format(Number(row.renewal_amount)) : "—"}
                            </p>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
                <div className="border-t-2 border-ink/10 bg-cream/70 px-4 py-3 font-bold text-ink">
                  <h4 className="flex items-center gap-2">
                    <SchoolFeeTotalIcon size={18} aria-hidden="true" />TOTAL
                  </h4>
                  <div className="mt-2 grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs font-semibold">New admission</p>
                      <p className="mt-1">{newAdmissionTotal === null ? "—" : currency.format(newAdmissionTotal)}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold">Renewal</p>
                      <p className="mt-1">{renewalTotal === null ? "—" : currency.format(renewalTotal)}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="hidden overflow-x-auto rounded-2xl border border-ink/10 sm:block">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <caption className="border-b border-ink/10 bg-leaf/[.045] px-4 py-3 text-left font-bold text-ink">
                    {selectedClass} fee breakdown
                  </caption>
                  <thead className="bg-cream text-xs uppercase tracking-wide text-ink/65">
                    <tr>
                      <th scope="col" className="px-4 py-3">Fee head</th>
                      <th scope="col" className="px-4 py-3 text-right">New admission</th>
                      <th scope="col" className="px-4 py-3 text-right">Renewal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink/10">
                    {SCHOOL_FEE_BREAKDOWN_CATEGORIES.map(({ value, label, icon: Icon }) => {
                      const row = rowsByCategory.get(value);
                      return (
                        <tr key={value}>
                          <th scope="row" className="px-4 py-3 font-semibold text-ink">
                            <span className="inline-flex items-center gap-2">
                              <Icon size={16} className="shrink-0 text-leaf" aria-hidden="true" />{label}
                            </span>
                          </th>
                          <td className="px-4 py-3 text-right text-ink/75">
                            {row ? currency.format(Number(row.new_admission_amount)) : "—"}
                          </td>
                          <td className="px-4 py-3 text-right text-ink/75">
                            {row ? currency.format(Number(row.renewal_amount)) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="border-t-2 border-ink/10 bg-cream/70 font-bold text-ink">
                    <tr>
                      <th scope="row" className="px-4 py-4">
                        <span className="inline-flex items-center gap-2">
                          <SchoolFeeTotalIcon size={16} className="text-leaf" aria-hidden="true" />TOTAL
                        </span>
                      </th>
                      <td className="px-4 py-4 text-right">{newAdmissionTotal === null ? "—" : currency.format(newAdmissionTotal)}</td>
                      <td className="px-4 py-4 text-right">{renewalTotal === null ? "—" : currency.format(renewalTotal)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          ) : (
            <div className="flex min-h-40 items-center rounded-2xl border border-dashed border-ink/20 bg-white/70 p-6 text-sm text-ink/60">
              Select a class to view its fee breakdown.
            </div>
          )}
        </div>
      ) : (
        <p className="mt-5 rounded-xl border border-dashed border-ink/20 bg-cream/60 px-4 py-5 text-sm text-ink/60">
          Fee breakdown details have not been published yet.
        </p>
      )}
    </section>
  );
}
