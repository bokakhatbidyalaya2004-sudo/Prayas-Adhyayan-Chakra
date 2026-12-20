"use client";

import { FormEvent, useEffect, useState } from "react";

type FeeOption = {
  className: string;
  feeName: string;
  amount: number;
  academicYear: string;
};

function money(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function ChitrakalaAdmissionForm() {
  const [isVisible, setIsVisible] = useState(false);
  const [fees, setFees] = useState<FeeOption[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [loadingFees, setLoadingFees] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    const revealAdmission = () => {
      setIsVisible(true);
    };
    window.addEventListener("chitrakala-admission-open", revealAdmission);
    return () => window.removeEventListener("chitrakala-admission-open", revealAdmission);
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    document.getElementById("chitrakala-admission")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible) return;
    let active = true;
    async function loadFees() {
      try {
        const response = await fetch("/api/chitrakala/admissions", { cache: "no-store" });
        const result = await response.json() as { fees?: FeeOption[]; error?: string };
        if (!response.ok) throw new Error(result.error ?? "Admission fees could not be loaded.");
        if (active) setFees(result.fees ?? []);
      } catch (loadError) {
        if (active) {
          setMessage(loadError instanceof Error ? loadError.message : "Admission fees could not be loaded.");
          setError(true);
        }
      } finally {
        if (active) setLoadingFees(false);
      }
    }
    void loadFees();
    return () => {
      active = false;
    };
  }, [isVisible]);

  const selectedFee = fees.find((fee) => fee.className === selectedClass);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError(false);
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      const response = await fetch("/api/chitrakala/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: formData.get("fullName"),
          dateOfBirth: formData.get("dateOfBirth"),
          phone: formData.get("phone"),
          email: formData.get("email"),
          className: formData.get("className"),
          confirmCashPayment: formData.get("confirmCashPayment") === "on",
        }),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error ?? "The application could not be submitted.");
      setMessage(result.message ?? "Application submitted for review.");
      form.reset();
      setSelectedClass("");
    } catch (submitError) {
      setMessage(submitError instanceof Error ? submitError.message : "The application could not be submitted.");
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (!isVisible) return null;

  return (
    <section id="chitrakala-admission" className="mt-8 rounded-[2rem] border border-ink/10 bg-white p-5 shadow-card sm:p-8">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">Admissions</p>
        <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">Apply to Chitrakala</h2>
        <p className="mt-2 text-sm leading-6 text-ink/65">
          Select a course to see its configured admission fee. Chitrakala admin will verify the cash payment before creating a student account.
        </p>
      </div>
      {message && (
        <p role={error ? "alert" : "status"} className={`mt-5 rounded-xl px-4 py-3 text-sm ${error ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>
          {message}
        </p>
      )}
      <form onSubmit={(event) => void submit(event)} className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold text-ink">
          Full name
          <input name="fullName" required minLength={2} maxLength={120} autoComplete="name" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal outline-none focus:border-leaf" />
        </label>
        <label className="text-sm font-semibold text-ink">
          Date of birth
          <input name="dateOfBirth" required type="date" max={new Date().toISOString().slice(0, 10)} autoComplete="bday" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal outline-none focus:border-leaf" />
        </label>
        <label className="text-sm font-semibold text-ink">
          Phone number
          <input name="phone" required type="tel" inputMode="tel" maxLength={20} autoComplete="tel" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal outline-none focus:border-leaf" />
        </label>
        <label className="text-sm font-semibold text-ink">
          Email
          <input name="email" required type="email" maxLength={254} autoComplete="email" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal outline-none focus:border-leaf" />
        </label>
        <label className="text-sm font-semibold text-ink sm:col-span-2">
          Course / class
          <select
            name="className"
            required
            value={selectedClass}
            onChange={(event) => setSelectedClass(event.target.value)}
            disabled={loadingFees || fees.length === 0}
            className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal outline-none focus:border-leaf disabled:bg-ink/5"
          >
            <option value="">{loadingFees ? "Loading available courses…" : "Select a course"}</option>
            {fees.map((fee) => (
              <option key={fee.className} value={fee.className}>
                {fee.className} · {money(fee.amount)}
              </option>
            ))}
          </select>
        </label>
        {selectedFee && (
          <p className="text-sm text-ink/65 sm:col-span-2">
            Admission fee: <strong className="text-ink">{money(selectedFee.amount)}</strong>
            {" · "}{selectedFee.feeName} · Academic year {selectedFee.academicYear}
          </p>
        )}
        {!loadingFees && fees.length === 0 && !error && (
          <p className="text-sm text-amber-800 sm:col-span-2">No active Chitrakala admission fees are configured yet. Please check back later.</p>
        )}
        <label className="flex items-start gap-3 text-sm leading-6 text-ink/70 sm:col-span-2">
          <input name="confirmCashPayment" type="checkbox" required className="mt-1 h-4 w-4 accent-leaf" />
          <span>I am submitting the admission fee in cash for Chitrakala admin verification.</span>
        </label>
        <p className="text-xs leading-5 text-ink/55 sm:col-span-2">
          Your application stays pending until the payment is approved. After approval, the admin will share a student ID; sign in using that ID and your date of birth.
        </p>
        <button
          type="submit"
          disabled={busy || loadingFees || fees.length === 0}
          className="w-fit rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white transition hover:bg-leaf/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Submitting…" : "Submit application and cash payment"}
        </button>
      </form>
    </section>
  );
}
