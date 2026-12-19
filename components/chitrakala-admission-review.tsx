"use client";

import { useCallback, useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type Payment = {
  amount: number;
  method: string;
  status: string;
  created_at: string;
} | null;
type Admission = {
  id: string;
  applicant_name: string;
  date_of_birth: string;
  phone: string;
  email: string;
  requested_class: string;
  status: string;
  created_at: string;
  payment: Payment;
  studentCode: string | null;
};

function money(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function dateLabel(value: string): string {
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN");
}

export function ChitrakalaAdmissionReview() {
  const supabase = createSupabaseBrowserClient();
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const loadAdmissions = useCallback(async () => {
    if (!supabase) {
      setMessage("Admission review is unavailable until Supabase is configured.");
      setError(true);
      setLoading(false);
      return;
    }
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        setMessage(sessionError?.message ?? "Sign in again to review admissions.");
        setError(true);
        setLoading(false);
        return;
      }
      const response = await fetch("/api/management/chitrakala/admissions", {
        headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
        cache: "no-store",
      });
      const result = await response.json() as { admissions?: Admission[]; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Chitrakala admissions could not be loaded.");
      setAdmissions(result.admissions ?? []);
      setError(false);
    } catch (loadError) {
      setMessage(loadError instanceof Error ? loadError.message : "Chitrakala admissions could not be loaded.");
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void loadAdmissions();
  }, [loadAdmissions]);

  async function decide(admission: Admission, decision: "approved" | "declined") {
    const prompt = decision === "approved"
      ? "Confirm that the cash admission fee has been received. Approval creates the student's login account."
      : "Decline this application and its cash-payment submission?";
    if (!window.confirm(prompt) || !supabase) return;

    setBusyId(admission.id);
    setMessage("");
    setError(false);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) throw new Error(sessionError?.message ?? "Sign in again to continue.");
      const response = await fetch("/api/management/chitrakala/admissions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessionData.session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ admissionId: admission.id, decision }),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error ?? "The admission review could not be saved.");
      setMessage(result.message ?? `Application ${decision}.`);
      await loadAdmissions();
    } catch (actionError) {
      setMessage(actionError instanceof Error ? actionError.message : "The admission review could not be saved.");
      setError(true);
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-ink">Chitrakala admission review</h2>
        <p className="mt-1 text-sm leading-6 text-ink/60">
          Verify the cash admission fee. Approving it creates the student account and records the payment.
        </p>
      </div>
      {message && (
        <p role={error ? "alert" : "status"} className={`mb-4 rounded-xl px-4 py-3 text-sm ${error ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>
          {message}
        </p>
      )}
      {loading ? (
        <p className="text-sm text-ink/60">Loading applications…</p>
      ) : admissions.length ? (
        <div className="space-y-3">
          {admissions.map((admission) => (
            <article key={admission.id} className="rounded-2xl border border-ink/10 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-ink">{admission.applicant_name}</h3>
                  <p className="mt-1 text-sm text-ink/65">{admission.requested_class} · {admission.phone}</p>
                  <p className="mt-1 text-xs text-ink/55">{admission.email} · DOB {dateLabel(admission.date_of_birth)}</p>
                  <p className="mt-1 text-xs text-ink/55">Applied {dateLabel(admission.created_at)}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${admission.status === "approved" ? "bg-emerald-50 text-emerald-800" : admission.status === "declined" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>
                  {admission.status}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-3 text-sm">
                <p className="text-ink/65">
                  Admission fee: <strong className="text-ink">{admission.payment ? money(Number(admission.payment.amount)) : "Not submitted"}</strong>
                  {" · "}Cash · <span className="capitalize">{admission.payment?.status ?? "pending"}</span>
                </p>
                {admission.studentCode && <p className="font-semibold text-leaf">Student ID: {admission.studentCode}</p>}
              </div>
              {admission.status === "pending" && admission.payment?.status === "pending" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={Boolean(busyId)}
                    onClick={() => void decide(admission, "approved")}
                    className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {busyId === admission.id ? "Saving…" : "Approve fee and create account"}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyId)}
                    onClick={() => void decide(admission, "declined")}
                    className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-800 disabled:opacity-50"
                  >
                    Decline
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink/55">No Chitrakala applications have been submitted.</p>
      )}
    </section>
  );
}
