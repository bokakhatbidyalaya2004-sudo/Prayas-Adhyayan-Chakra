"use client";

import { FormEvent, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Save } from "lucide-react";
import {
  SCHOOL_FEE_BREAKDOWN_CATEGORIES,
  SchoolFeeTotalIcon,
  type SchoolFeeBreakdownCategory,
} from "@/lib/school-fee-breakdown";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type AmountPair = {
  newAdmission: string;
  renewal: string;
};

type ClassAmounts = Record<SchoolFeeBreakdownCategory, AmountPair>;
type AmountColumn = keyof AmountPair;
type FeeBreakdownRow = {
  class_name: string;
  fee_category: SchoolFeeBreakdownCategory;
  new_admission_amount: number | string;
  renewal_amount: number | string;
};

function emptyAmounts(): ClassAmounts {
  return Object.fromEntries(
    SCHOOL_FEE_BREAKDOWN_CATEGORIES.map(({ value }) => [
      value,
      { newAdmission: "", renewal: "" },
    ]),
  ) as ClassAmounts;
}

function valuesByClass(rows: FeeBreakdownRow[]): Record<string, ClassAmounts> {
  const grouped: Record<string, ClassAmounts> = {};
  for (const row of rows) {
    const values = grouped[row.class_name] ?? emptyAmounts();
    values[row.fee_category] = {
      newAdmission: String(row.new_admission_amount),
      renewal: String(row.renewal_amount),
    };
    grouped[row.class_name] = values;
  }
  return grouped;
}

function totalFor(amounts: ClassAmounts, column: AmountColumn): number | null {
  const values = SCHOOL_FEE_BREAKDOWN_CATEGORIES.map(({ value }) => amounts[value][column].trim());
  if (values.some((value) => !value || !Number.isFinite(Number(value)) || Number(value) < 0)) return null;
  return values.reduce((total, value) => total + Number(value), 0);
}

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function SchoolClassFeeBreakdownManager({
  schoolId,
  classes,
}: {
  schoolId: string;
  classes: string[];
}) {
  const [selectedClass, setSelectedClass] = useState(classes[0] ?? "");
  const [amountsByClass, setAmountsByClass] = useState<Record<string, ClassAmounts>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadBreakdowns() {
      if (!schoolId) {
        setErrorMessage("This school admin account is not assigned to a school.");
        setLoading(false);
        return;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setErrorMessage("Fee breakdowns are unavailable because the database connection is not configured.");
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
          setErrorMessage(`Fee breakdowns could not be loaded: ${error.message}`);
        } else {
          setAmountsByClass(valuesByClass((data ?? []) as FeeBreakdownRow[]));
        }
      } catch (loadError) {
        if (!cancelled) {
          setErrorMessage(
            `Fee breakdowns could not be loaded: ${loadError instanceof Error ? loadError.message : "Unexpected database error."}`,
          );
        }
      }
      if (!cancelled) setLoading(false);
    }

    void loadBreakdowns();
    return () => {
      cancelled = true;
    };
  }, [schoolId]);

  useEffect(() => {
    if (!selectedClass && classes.length) setSelectedClass(classes[0]);
  }, [classes, selectedClass]);

  const amounts = amountsByClass[selectedClass] ?? emptyAmounts();
  const newAdmissionTotal = totalFor(amounts, "newAdmission");
  const renewalTotal = totalFor(amounts, "renewal");

  function updateAmount(category: SchoolFeeBreakdownCategory, column: AmountColumn, value: string) {
    setAmountsByClass((current) => {
      const currentClassAmounts = current[selectedClass] ?? emptyAmounts();
      return {
        ...current,
        [selectedClass]: {
          ...currentClassAmounts,
          [category]: { ...currentClassAmounts[category], [column]: value },
        },
      };
    });
    setErrorMessage("");
    setSuccessMessage("");
  }

  async function saveBreakdown(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!schoolId || !selectedClass) {
      setErrorMessage("Select a class before saving its fee breakdown.");
      return;
    }

    const invalidAmount = SCHOOL_FEE_BREAKDOWN_CATEGORIES.some(({ value }) =>
      (["newAdmission", "renewal"] as const).some((column) => {
        const amount = amounts[value][column].trim();
        return !amount || !Number.isFinite(Number(amount)) || Number(amount) < 0;
      }),
    );
    if (invalidAmount) {
      setErrorMessage("Enter a valid non-negative amount for every fee head and both admission types.");
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMessage("Fee breakdowns cannot be saved because the database connection is not configured.");
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from("school_class_fee_breakdowns").upsert(
        SCHOOL_FEE_BREAKDOWN_CATEGORIES.map(({ value }) => ({
          school_id: schoolId,
          class_name: selectedClass,
          fee_category: value,
          new_admission_amount: Number(amounts[value].newAdmission),
          renewal_amount: Number(amounts[value].renewal),
          updated_at: new Date().toISOString(),
        })),
        { onConflict: "school_id,class_name,fee_category" },
      );

      if (error) {
        setErrorMessage(`Fee breakdown could not be saved: ${error.message}`);
        return;
      }
      setSuccessMessage(`Fee breakdown saved for ${selectedClass}.`);
    } catch (saveError) {
      setErrorMessage(
        `Fee breakdown could not be saved: ${saveError instanceof Error ? saveError.message : "Unexpected database error."}`,
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-7" aria-labelledby="school-admin-fee-breakdown">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-leaf">Fee Structure</p>
          <h2 id="school-admin-fee-breakdown" className="mt-2 text-2xl font-bold text-ink">Fee Breakdown</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/60">
            Set the new admission and renewal amount for every fee head. Totals are calculated automatically.
          </p>
        </div>
        <label className="min-w-52 text-sm font-bold text-ink">
          Select class
          <select
            value={selectedClass}
            onChange={(event) => {
              setSelectedClass(event.target.value);
              setErrorMessage("");
              setSuccessMessage("");
            }}
            disabled={!classes.length || loading || saving}
            className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-sm font-semibold outline-none focus:border-leaf disabled:bg-ink/[.04]"
          >
            {!classes.length && <option value="">No active classes</option>}
            {classes.map((className) => <option key={className} value={className}>{className}</option>)}
          </select>
        </label>
      </div>

      {errorMessage && (
        <p role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />{errorMessage}
        </p>
      )}
      {successMessage && (
        <p role="status" className="mt-5 flex items-start gap-2 rounded-xl border border-leaf/20 bg-leaf/5 px-4 py-3 text-sm text-leaf">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />{successMessage}
        </p>
      )}

      {loading ? (
        <p role="status" className="mt-6 rounded-xl bg-cream px-4 py-5 text-sm text-ink/60">Loading saved fee breakdowns…</p>
      ) : classes.length ? (
        <form onSubmit={saveBreakdown} className="mt-6">
          <div className="space-y-3 sm:hidden">
            {SCHOOL_FEE_BREAKDOWN_CATEGORIES.map(({ value, label, icon: Icon }) => (
              <article key={value} className="rounded-xl border border-ink/10 p-4">
                <h3 className="flex items-center gap-2 font-semibold text-ink">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-leaf/10 text-leaf">
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  {label}
                </h3>
                <div className="mt-3 grid gap-3">
                  {(["newAdmission", "renewal"] as const).map((column) => (
                    <label key={column} className="block text-xs font-semibold text-ink/65">
                      {column === "newAdmission" ? "New admission (₹)" : "Renewal (₹)"}
                      <input
                        aria-label={`${label} — ${column === "newAdmission" ? "new admission" : "renewal"}`}
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        required
                        disabled={saving}
                        value={amounts[value][column]}
                        onChange={(event) => updateAmount(value, column, event.target.value)}
                        className="mt-1 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-right text-sm font-semibold text-ink outline-none focus:border-leaf"
                      />
                    </label>
                  ))}
                </div>
              </article>
            ))}
            <div className="rounded-xl border-t-2 border-ink/10 bg-cream/70 px-4 py-3 font-bold text-ink">
              <h3 className="flex items-center gap-2">
                <SchoolFeeTotalIcon size={18} aria-hidden="true" />TOTAL
              </h3>
              <div className="mt-2 grid gap-2">
                <p className="flex justify-between gap-3">
                  <span className="text-xs font-semibold">New admission</span>
                  <span>{newAdmissionTotal === null ? "—" : currency.format(newAdmissionTotal)}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span className="text-xs font-semibold">Renewal</span>
                  <span>{renewalTotal === null ? "—" : currency.format(renewalTotal)}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="hidden overflow-x-auto rounded-2xl border border-ink/10 sm:block">
            <table className="w-full min-w-[620px] border-collapse text-left text-sm">
              <thead className="bg-cream text-xs uppercase tracking-wide text-ink/65">
                <tr>
                  <th scope="col" className="px-4 py-3">Fee head</th>
                  <th scope="col" className="px-4 py-3">New admission (₹)</th>
                  <th scope="col" className="px-4 py-3">Renewal (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {SCHOOL_FEE_BREAKDOWN_CATEGORIES.map(({ value, label, icon: Icon }) => (
                  <tr key={value}>
                    <th scope="row" className="px-4 py-3 font-semibold text-ink">
                      <span className="inline-flex items-center gap-2">
                        <Icon size={16} className="shrink-0 text-leaf" aria-hidden="true" />{label}
                      </span>
                    </th>
                    {(["newAdmission", "renewal"] as const).map((column) => (
                      <td key={column} className="px-4 py-2">
                        <input
                          aria-label={`${label} — ${column === "newAdmission" ? "new admission" : "renewal"}`}
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          required
                          disabled={saving}
                          value={amounts[value][column]}
                          onChange={(event) => updateAmount(value, column, event.target.value)}
                          className="w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-right font-semibold text-ink outline-none focus:border-leaf"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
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
          <button type="submit" disabled={saving} className="mt-5 inline-flex items-center gap-2 rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white transition hover:bg-leaf/90 disabled:cursor-not-allowed disabled:opacity-60">
            <Save size={16} aria-hidden="true" />{saving ? "Saving…" : "Save fee breakdown"}
          </button>
        </form>
      ) : (
        <p className="mt-6 rounded-xl border border-dashed border-ink/20 bg-cream/60 px-4 py-6 text-sm text-ink/60">
          Add an active class in Classes before setting its fee breakdown.
        </p>
      )}
    </section>
  );
}
