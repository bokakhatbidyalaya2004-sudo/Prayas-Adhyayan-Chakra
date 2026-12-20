"use client";

import { useState } from "react";
import { CalendarDays, GraduationCap, IndianRupee } from "lucide-react";

export type SchoolFeeBreakdownView = {
  id: string;
  label: string;
  amount: number | string;
  dueLabel: string | null;
};

export type SchoolFeeView = {
  id: string;
  feeName: string;
  feeType: string;
  amount: number | string;
  annualFeeAmount: number | string | null;
  academicYear: string;
  breakdowns: SchoolFeeBreakdownView[];
};

export type SchoolFeeClassOption = {
  value: string;
  label: string;
  fees: SchoolFeeView[];
};

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function amountLabel(value: number | string): string {
  const amount = Number(value);
  return Number.isFinite(amount) ? currency.format(amount) : "Contact the school";
}

export function SchoolFeeSelector({ classes }: { classes: SchoolFeeClassOption[] }) {
  const [selectedClass, setSelectedClass] = useState("");
  const selected = classes.find(({ value }) => value === selectedClass);

  return (
    <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(15rem,.75fr)_minmax(0,1.25fr)]">
      <div className="h-fit rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">
        <label htmlFor="school-fee-class" className="block text-sm font-bold text-ink">
          Select class
        </label>
        <select
          id="school-fee-class"
          value={selectedClass}
          onChange={(event) => setSelectedClass(event.target.value)}
          aria-controls="selected-school-fees"
          className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-sm font-semibold text-ink outline-none focus:border-leaf"
        >
          <option value="">Choose a class</option>
          {classes.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <p className="mt-3 text-xs leading-5 text-ink/55">
          Choose a class to view its current admission, monthly, yearly, and other fees.
        </p>
        {selected && (
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-leaf/10 px-3 py-2 text-xs font-bold text-leaf">
            <IndianRupee size={14} aria-hidden="true" />
            Amounts in INR
          </p>
        )}
      </div>

      <div id="selected-school-fees" aria-live="polite" aria-atomic="true">
        {selected ? (
          <article className="overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-leaf/10 bg-leaf/[.045] px-5 py-4 sm:px-6">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[.16em] text-leaf">Selected class</p>
                <h3 className="mt-1 text-xl font-bold text-ink">{selected.label}</h3>
              </div>
              <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-leaf ring-1 ring-leaf/15">
                {selected.fees.length} {selected.fees.length === 1 ? "fee" : "fees"}
              </span>
            </div>
            <div className="divide-y divide-ink/10 px-5 sm:px-6">
              {selected.fees.map((fee) => {
                const annualFee = fee.annualFeeAmount === null ? null : Number(fee.annualFeeAmount);
                const isSeparateYearlyFee = fee.feeType === "yearly" && annualFee !== null && annualFee > 0;
                const isMonthly = fee.feeType === "monthly";

                return (
                  <div key={fee.id} className="py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-ink">{fee.feeName || fee.feeType}</p>
                        <p className="mt-1 text-xs text-ink/55">Academic year {fee.academicYear}</p>
                      </div>
                      <p className="text-right text-base font-bold text-leaf">
                        {isSeparateYearlyFee ? amountLabel(annualFee) : amountLabel(fee.amount)}
                        {isMonthly ? <span className="ml-1 text-xs font-semibold text-ink/55">/ month</span> : null}
                        {fee.feeType === "yearly" && !isSeparateYearlyFee ? <span className="ml-1 text-xs font-semibold text-ink/55">/ year</span> : null}
                      </p>
                    </div>
                    {isSeparateYearlyFee && (
                      <p className="mt-2 text-xs leading-5 text-ink/60">
                        Separate yearly fee · installment total {amountLabel(fee.amount)}
                      </p>
                    )}
                    {fee.breakdowns.length > 0 && (
                      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
                        {fee.breakdowns.map((breakdown) => (
                          <li key={breakdown.id} className="rounded-xl bg-cream px-3 py-2 text-xs">
                            <span className="block font-semibold text-ink">{breakdown.label}</span>
                            <span className="mt-1 block text-leaf">{amountLabel(breakdown.amount)}</span>
                            {breakdown.dueLabel && <span className="mt-1 block text-ink/50">{breakdown.dueLabel}</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </article>
        ) : (
          <div className="flex min-h-44 items-center gap-4 rounded-3xl border border-dashed border-ink/20 bg-white/70 p-6 text-sm leading-6 text-ink/60">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-leaf/10 text-leaf">
              <GraduationCap size={24} aria-hidden="true" />
            </span>
            <div>
              <p className="font-bold text-ink">Fee details will appear here</p>
              <p className="mt-1">Select a class to view its fee schedule.</p>
            </div>
            <CalendarDays className="ml-auto hidden shrink-0 text-leaf/45 sm:block" size={22} aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  );
}
