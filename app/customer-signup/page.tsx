"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function CustomerSignupPage() {
  const supabase = createSupabaseBrowserClient();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setMessage("Customer registration is unavailable until Supabase is configured.");
      return;
    }
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: String(form.get("email") ?? "").trim(),
      password: String(form.get("password") ?? ""),
      options: { data: { account_type: "customer", full_name: String(form.get("full_name") ?? "").trim() } },
    });
    if (error) {
      setMessage(error.message);
    } else if (data.session) {
      window.location.assign("/portal");
    } else {
      setMessage("Check your email to confirm the customer account, then sign in.");
    }
    setBusy(false);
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
          <p className="mt-2 text-sm leading-6 text-ink/65">Create an account to see orders placed with PACB initiatives.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm font-semibold text-ink">Full name
              <input required name="full_name" maxLength={120} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3" />
            </label>
            <label className="block text-sm font-semibold text-ink">Email
              <input required type="email" name="email" autoComplete="email" className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3" />
            </label>
            <label className="block text-sm font-semibold text-ink">Password (minimum 12 characters)
              <input required type="password" minLength={12} name="password" autoComplete="new-password" className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3" />
            </label>
            {message && <p role="status" className="rounded-xl bg-[#fff5f6] px-4 py-3 text-sm text-ink">{message}</p>}
            <button disabled={busy} className="w-full rounded-full bg-leaf px-6 py-3.5 font-bold text-white hover:bg-red-700 disabled:opacity-50">
              {busy ? "Creating account…" : "Create customer account"}
            </button>
          </form>
          <p className="mt-5 text-sm text-ink/60">Already registered? <Link href="/login" className="font-bold text-leaf hover:underline">Sign in</Link></p>
        </section>
      </div>
    </main>
  );
}
