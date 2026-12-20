"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { normalizeCustomerPhone } from "@/lib/customer-auth";

const AMAR_PATHER_ACCOUNT = "/portal?store=amar-pather";
const PRAYAS_BOOK_RALLY_ACCOUNT = "/portal?store=prayas-book-rally";
const PRAYAS_PUBLICATION_ACCOUNT = "/portal?store=prayas-publication";

function customerDestination() {
  const returnTo = new URLSearchParams(window.location.search).get("returnTo");
  return returnTo === AMAR_PATHER_ACCOUNT
    || returnTo === PRAYAS_BOOK_RALLY_ACCOUNT
    || returnTo === PRAYAS_PUBLICATION_ACCOUNT
    ? returnTo
    : "/portal";
}

export default function CustomerSignupPage() {
  const supabase = createSupabaseBrowserClient();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [signInHref, setSignInHref] = useState("/login");

  useEffect(() => {
    setSignInHref(`/login?returnTo=${encodeURIComponent(customerDestination())}`);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setMessage("Customer registration is unavailable until Supabase is configured.");
      return;
    }
    const form = new FormData(event.currentTarget);
    const phone = String(form.get("phone") ?? "").trim();
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const dob = String(form.get("dob") ?? "");
    const normalizedPhone = normalizeCustomerPhone(phone);
    if (!normalizedPhone) {
      setMessage("Enter a valid phone number. Indian numbers can be entered as 10 digits.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/customer-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: String(form.get("full_name") ?? "").trim(),
          phone,
          email,
          dob,
        }),
      });
      const result = await response.json() as {
        error?: string;
        accessToken?: string;
        refreshToken?: string;
      };

      const establishSession = async (tokens: typeof result) => {
        if (!tokens.accessToken || !tokens.refreshToken) {
          return tokens.error ?? "Could not start your customer session.";
        }
        const { error } = await supabase.auth.setSession({
          access_token: tokens.accessToken,
          refresh_token: tokens.refreshToken,
        });
        return error?.message ?? null;
      };

      if (!response.ok) {
        if (response.status === 409) {
          const signInExistingAccount = async (identifier: string) => {
            const loginResponse = await fetch("/api/customer-login", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ identifier, dob }),
            });
            const loginResult = await loginResponse.json() as typeof result;
            if (!loginResponse.ok) return loginResult.error ?? "Customer sign-in failed.";
            return establishSession(loginResult);
          };

          let signInError = await signInExistingAccount(normalizedPhone);
          if (signInError && email) signInError = await signInExistingAccount(email);
          if (!signInError) {
            window.location.assign(customerDestination());
            return;
          }
        }
        setMessage(result.error ?? "Customer registration failed.");
        return;
      }

      const sessionError = await establishSession(result);
      if (sessionError) {
        setMessage("Your account was created, but automatic sign-in failed. Sign in with your phone or email and date of birth.");
        return;
      }
      window.location.assign(customerDestination());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Customer registration failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#ffffff] px-5 py-8 sm:py-12">
      <div className="mx-auto max-w-xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-leaf hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> Back to website
        </Link>
        <section className="mt-8 rounded-[2rem] border border-ink/10 bg-white p-7 shadow-card sm:p-10">
          <ShoppingBag className="text-leaf" size={27} aria-hidden="true" />
          <h1 className="mt-4 text-3xl font-bold text-ink">Customer account</h1>
          <p className="mt-2 text-sm leading-6 text-ink/65">Create an account to shop local products and keep track of your orders.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm font-semibold text-ink">Full name
              <input required name="full_name" maxLength={120} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3" />
            </label>
            <label className="block text-sm font-semibold text-ink">Phone number
              <input required type="tel" name="phone" autoComplete="tel" maxLength={24} placeholder="10-digit number or +country code" className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3" />
            </label>
            <label className="block text-sm font-semibold text-ink">Email <span className="font-normal text-ink/50">(optional)</span>
              <input type="email" name="email" autoComplete="email" maxLength={254} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3" />
            </label>
            <label className="block text-sm font-semibold text-ink">Date of birth
              <input required type="date" name="dob" autoComplete="bday" max={new Date().toISOString().slice(0, 10)} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3" />
            </label>
            <div className="space-y-2 rounded-xl bg-[#fff9e9] px-4 py-3 text-xs leading-5 text-[#6d5a35]">
              <p>Your date of birth is your password. Sign in using it in YYYY-MM-DD format; anyone who knows it may access your account.</p>
              <p>There is no OTP or contact verification. Only register phone and email addresses you control.</p>
            </div>
            {message && <p role="status" className="rounded-xl bg-[#fff5f6] px-4 py-3 text-sm text-ink">{message}</p>}
            <button disabled={busy} className="w-full rounded-full bg-leaf px-6 py-3.5 font-bold text-white hover:bg-red-700 disabled:opacity-50">
              {busy ? "Creating account…" : "Create account"}
            </button>
          </form>
          <p className="mt-5 text-sm text-ink/60">Already registered? <Link href={signInHref} className="font-bold text-leaf hover:underline">Sign in</Link></p>
        </section>
      </div>
    </main>
  );
}
