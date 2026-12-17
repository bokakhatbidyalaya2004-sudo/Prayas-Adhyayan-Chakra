"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, GraduationCap, ShieldCheck } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type LoginMode = "student" | "staff";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();
  const [mode, setMode] = useState<LoginMode>("student");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [dob, setDob] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    if (!supabase) {
      setMessage("Sign-in is unavailable until Supabase is configured.");
      setBusy(false);
      return;
    }

    if (mode === "student") {
      const response = await fetch("/api/auth/student-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, dob, password }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.error ?? "Student sign-in failed.");
        setBusy(false);
        return;
      }
      const authResult =
        result.mode === "initial"
          ? await supabase.auth.verifyOtp({
              token_hash: result.tokenHash,
              type: "magiclink",
            })
          : await supabase.auth.setSession(result.session);
      if (authResult.error) {
        setMessage(authResult.error.message);
        setBusy(false);
        return;
      }
    } else {
      const value = identifier.trim();
      const credentials = value.includes("@")
        ? { email: value, password }
        : { phone: value, password };
      const { error } = await supabase.auth.signInWithPassword(credentials);
      if (error) {
        setMessage(error.message);
        setBusy(false);
        return;
      }
    }

    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      setMessage(error?.message ?? "Could not verify the signed-in account.");
      setBusy(false);
      return;
    }
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, active, must_change_password")
      .eq("id", data.user.id)
      .maybeSingle();
    if (profileError) {
      setMessage(profileError.message);
      setBusy(false);
      return;
    }
    if (!profile || !profile.active) {
      await supabase.auth.signOut();
      setMessage("This account is not active yet. Ask the PACB administrator for help.");
      setBusy(false);
      return;
    }
    if (mode === "student" && profile.role !== "student") {
      await supabase.auth.signOut();
      setMessage("This account is not set up as a student account.");
      setBusy(false);
      return;
    }
    if (mode === "staff" && profile.role === "student") {
      await supabase.auth.signOut();
      setMessage("Use the student sign-in option for this account.");
      setBusy(false);
      return;
    }
    router.replace(profile.must_change_password ? "/portal/change-password" : "/portal");
  }

  return (
    <main className="min-h-screen bg-[#f1f3eb] px-5 py-8 sm:py-12">
      <div className="mx-auto max-w-xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-leaf hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> Back to website
        </Link>
        <section className="mt-8 rounded-[2rem] border border-ink/10 bg-white p-6 shadow-card sm:p-10">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-[#e9eee5] p-3 text-leaf">
              <ShieldCheck size={26} aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">PACB account</p>
              <h1 className="mt-2 text-3xl font-bold text-ink">Sign in</h1>
              <p className="mt-2 text-sm leading-6 text-ink/60">
                Private student, teacher, school, wing, and organization workspaces.
              </p>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-2 rounded-full bg-[#eef1e8] p-1">
            {([
              ["student", "Student"],
              ["staff", "Teacher / Admin"],
            ] as const).map(([value, label]) => (
              <button
                type="button"
                key={value}
                onClick={() => {
                  setMode(value);
                  setMessage("");
                }}
                aria-pressed={mode === value}
                className={`rounded-full px-3 py-3 text-sm font-bold ${
                  mode === value ? "bg-ink text-white" : "text-ink/65"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm font-semibold text-ink">
              {mode === "student" ? "Student ID or registered phone" : "Email or phone"}
              <input
                required
                autoComplete="username"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf"
              />
            </label>
            {mode === "student" ? (
              <>
                <label className="block text-sm font-semibold text-ink">
                  Date of birth (first sign-in only)
                  <input
                    type="date"
                    value={dob}
                    onChange={(event) => setDob(event.target.value)}
                    className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf"
                  />
                </label>
                <label className="block text-sm font-semibold text-ink">
                  Password (after first sign-in)
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf"
                  />
                </label>
                <p className="text-xs leading-5 text-ink/55">
                  Your date of birth is a one-time credential. You must set a private password after your first sign-in.
                </p>
              </>
            ) : (
              <label className="block text-sm font-semibold text-ink">
                Password
                <input
                  required
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf"
                />
              </label>
            )}
            {message && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{message}</p>}
            <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 font-bold text-white hover:bg-leaf disabled:opacity-50">
              <GraduationCap size={18} aria-hidden="true" />
              {busy ? "Verifying…" : "Continue securely"}
            </button>
          </form>
          <p className="mt-5 text-xs leading-5 text-ink/50">
            Student, teacher, and admin accounts are created by PACB administrators. Customers can register separately.
          </p>
          <p className="mt-4 text-sm text-ink/60">
            Shopping with a PACB initiative? <Link href="/customer-signup" className="font-bold text-leaf hover:underline">Create a customer account</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
