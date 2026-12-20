"use client";

import { FormEvent, useEffect, useState } from "react";
import { KABYA_KANON_CLASS_OPTIONS } from "@/lib/kabya-kanon-classes";

export function KabyaKanonAdmissionForm() {
  const [isVisible, setIsVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    const revealAdmission = () => setIsVisible(true);
    window.addEventListener("kabya-kanon-admission-open", revealAdmission);
    return () => window.removeEventListener("kabya-kanon-admission-open", revealAdmission);
  }, []);

  useEffect(() => {
    if (isVisible) document.getElementById("kabya-kanon-admission")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [isVisible]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setMessage("");
    setError(false);
    const formData = new FormData(form);
    try {
      const response = await fetch("/api/kabya-kanon/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: formData.get("fullName"),
          dateOfBirth: formData.get("dateOfBirth"),
          phone: formData.get("phone"),
          email: formData.get("email"),
          className: formData.get("className"),
        }),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error ?? "The application could not be submitted.");
      setMessage(result.message ?? "Application submitted for review.");
      form.reset();
    } catch (submitError) {
      setMessage(submitError instanceof Error ? submitError.message : "The application could not be submitted.");
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (!isVisible) return null;

  return (
    <section id="kabya-kanon-admission" className="mt-8 scroll-mt-24 rounded-[2rem] border border-ink/10 bg-white p-5 shadow-card sm:p-8">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">Admissions</p>
        <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">Apply to Prayas Kabya Kanon</h2>
        <p className="mt-2 text-sm leading-6 text-ink/65">
          Submit an application for admin review. There is no admission fee; a student account is created after approval.
        </p>
      </div>
      {message && <p role={error ? "alert" : "status"} className={`mt-5 rounded-xl px-4 py-3 text-sm ${error ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{message}</p>}
      <form onSubmit={(event) => void submit(event)} className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold text-ink">Full name<input name="fullName" required minLength={2} maxLength={120} autoComplete="name" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal outline-none focus:border-leaf" /></label>
        <label className="text-sm font-semibold text-ink">Date of birth<input name="dateOfBirth" required type="date" max={new Date().toISOString().slice(0, 10)} autoComplete="bday" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal outline-none focus:border-leaf" /></label>
        <label className="text-sm font-semibold text-ink">Phone number<input name="phone" required type="tel" inputMode="tel" maxLength={20} autoComplete="tel" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal outline-none focus:border-leaf" /></label>
        <label className="text-sm font-semibold text-ink">Email<input name="email" required type="email" maxLength={254} autoComplete="email" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal outline-none focus:border-leaf" /></label>
        <label className="text-sm font-semibold text-ink sm:col-span-2">
          Course / class
          <select name="className" required defaultValue="" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal outline-none focus:border-leaf">
            <option value="">Select a course</option>
            {KABYA_KANON_CLASS_OPTIONS.map((className) => <option key={className}>{className}</option>)}
          </select>
        </label>
        <p className="text-xs leading-5 text-ink/55 sm:col-span-2">There is no admission payment. If approved, sign in with the student ID provided by the Kabya Kanon admin and the student&apos;s date of birth.</p>
        <button type="submit" disabled={busy} className="w-fit rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white transition hover:bg-leaf/90 disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? "Submitting…" : "Submit application"}
        </button>
      </form>
    </section>
  );
}