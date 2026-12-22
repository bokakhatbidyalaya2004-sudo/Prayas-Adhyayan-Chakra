"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, GraduationCap, ShieldCheck, ShoppingBag } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { normalizeCustomerPhone } from "@/lib/customer-auth";
import { departmentAuthEmail, normalizeDepartmentUsername } from "@/lib/department-auth";

type LoginMode = "student" | "customer" | "teacher" | "admin" | "department";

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

export default function LoginPage() {
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();
  const [signupHref, setSignupHref] = useState("/customer-signup");
  const [mode, setMode] = useState<LoginMode>("student");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [dob, setDob] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (customerDestination() === AMAR_PATHER_ACCOUNT) {
      setSignupHref("/customer-signup?returnTo=%2Fportal%3Fstore%3Damar-pather");
    } else if (customerDestination() === PRAYAS_BOOK_RALLY_ACCOUNT) {
      setSignupHref("/customer-signup?returnTo=%2Fportal%3Fstore%3Dprayas-book-rally");
    } else if (customerDestination() === PRAYAS_PUBLICATION_ACCOUNT) {
      setSignupHref("/customer-signup?returnTo=%2Fportal%3Fstore%3Dprayas-publication");
    }
  }, []);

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
        body: JSON.stringify({ identifier, dob }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.error ?? "Student sign-in failed.");
        setBusy(false);
        return;
      }
      const authResult = await supabase.auth.verifyOtp({
        token_hash: result.tokenHash,
        type: "magiclink",
      });
      if (authResult.error) {
        setMessage(authResult.error.message);
        setBusy(false);
        return;
      }
    } else if (mode === "customer") {
      const value = identifier.trim();
      const phone = value.includes("@") ? null : normalizeCustomerPhone(value);
      if (!value.includes("@") && !phone) {
        setMessage("Enter a valid phone number or use your registered email.");
        setBusy(false);
        return;
      }
      const response = await fetch("/api/customer-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: phone ?? value.toLowerCase(), dob }),
      });
      const result = await response.json() as {
        error?: string;
        accessToken?: string;
        refreshToken?: string;
      };
      if (!response.ok || !result.accessToken || !result.refreshToken) {
        setMessage(result.error ?? "Customer sign-in failed. Check your phone/email and date of birth, then try again.");
        setBusy(false);
        return;
      }
      const { error } = await supabase.auth.setSession({
        access_token: result.accessToken,
        refresh_token: result.refreshToken,
      });
      if (error) {
        setMessage("Could not establish the customer session. Try again.");
        setBusy(false);
        return;
      }
    } else {
      const value = identifier.trim();
      if (mode === "department" && !normalizeDepartmentUsername(value)) {
        setMessage("Enter a department username using 3–30 letters, numbers, dots, underscores, or hyphens.");
        setBusy(false);
        return;
      }
      const credentials = mode === "department"
        ? { email: departmentAuthEmail(value), password }
        : value.includes("@")
          ? { email: value, password }
          : { phone: value, password };
      const { error } = await supabase.auth.signInWithPassword(credentials);
      if (error) {
        const phoneLoginDisabled = !value.includes("@")
          && /phone.*disabled|disabled.*phone/i.test(error.message);
        setMessage(phoneLoginDisabled
          ? `${error.message} Use your registered teacher email for now. To enable phone sign-in, a Supabase administrator must enable Authentication → Sign In / Providers → Phone.`
          : error.message);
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
    if (mode === "customer" && profile.role !== "customer") {
      await supabase.auth.signOut();
      setMessage("This account is not set up as a customer account.");
      setBusy(false);
      return;
    }
    if (mode === "department" && profile.role !== "department_admin") {
      await supabase.auth.signOut();
      setMessage("This account is not set up as a department administrator.");
      setBusy(false);
      return;
    }
    if (mode === "teacher" && profile.role !== "teacher") {
      await supabase.auth.signOut();
      setMessage(profile.role === "customer"
        ? "Use the Customer sign-in option for this account."
        : profile.role === "student"
          ? "Use the Student sign-in option for this account."
          : profile.role === "department_admin"
            ? "Use the Department sign-in option for this account."
            : "Use the Admin sign-in option for this account.");
      setBusy(false);
      return;
    }
    if (mode === "admin" && !["superadmin", "school_admin", "wing_admin", "commerce_admin"].includes(profile.role)) {
      await supabase.auth.signOut();
      setMessage(profile.role === "customer"
        ? "Use the Customer sign-in option for this account."
        : profile.role === "student"
          ? "Use the Student sign-in option for this account."
          : profile.role === "department_admin"
            ? "Use the Department sign-in option for this account."
            : "Use the Teacher sign-in option for this account.");
      setBusy(false);
      return;
    }
    router.replace((mode === "teacher" || mode === "admin") && profile.must_change_password
      ? "/portal/change-password"
      : mode === "customer" ? customerDestination() : "/portal");
  }

  return (
    <main className="min-h-screen bg-[#ffffff] px-5 py-8 sm:py-12">
      <div className="mx-auto max-w-xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-leaf hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> Back to website
        </Link>
        <section className="mt-8 rounded-[2rem] border border-ink/10 bg-white p-6 shadow-card sm:p-10">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-[#fff0f2] p-3 text-leaf">
              <ShieldCheck size={26} aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">PACB account</p>
              <h1 className="mt-2 text-3xl font-bold text-ink">Sign in</h1>
              <p className="mt-2 text-sm leading-6 text-ink/60">
                Access your customer, student, teacher, administrator, or department workspace.
              </p>
            </div>
          </div>

          <label className="mt-7 block text-sm font-semibold text-ink">
            User type
            <select
              value={mode}
              onChange={(event) => {
                setMode(event.target.value as LoginMode);
                setIdentifier("");
                setPassword("");
                setDob("");
                setMessage("");
              }}
              className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3 outline-none focus:border-leaf"
            >
              <option value="customer">Customer</option>
              <option value="student">Student</option>
              <option value="teacher">Teacher</option>
              <option value="department">Department</option>
              <option value="admin">Admin</option>
            </select>
          </label>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm font-semibold text-ink">
              {mode === "student" ? "Student ID or registered phone" : mode === "customer" ? "Phone number or email" : mode === "department" ? "Department username" : "Email or phone"}
              <input
                required
                autoComplete="username"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf"
              />
            </label>
            {mode === "student" || mode === "customer" ? (
              <>
                <label className="block text-sm font-semibold text-ink">
                  {mode === "customer" ? "Date of birth (password)" : "Date of birth"}
                  <input
                    required
                    type="date"
                    value={dob}
                    onChange={(event) => setDob(event.target.value)}
                    className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf"
                  />
                </label>
                <p className="text-xs leading-5 text-ink/55">{mode === "customer"
                  ? "Sign in with the phone number or optional email you registered and your date of birth in YYYY-MM-DD format."
                  : "Sign in with your Student ID or registered phone number and your date of birth. If the phone is shared, use your own date of birth."}</p>
              </>
            ) : (
              <>
                <p className="text-xs leading-5 text-ink/55">
                  {mode === "department"
                    ? "Use the username and temporary password assigned by the PACB Super Admin."
                    : "If phone sign-in is disabled, use the email registered with your teacher account."}
                </p>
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
              </>
            )}
            {message && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{message}</p>}
            <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full bg-leaf px-6 py-3.5 font-bold text-white hover:bg-red-700 disabled:opacity-50">
              {mode === "customer" ? <ShoppingBag size={18} aria-hidden="true" /> : <GraduationCap size={18} aria-hidden="true" />}
              {busy ? "Verifying…" : "Continue securely"}
            </button>
          </form>
          <p className="mt-5 text-xs leading-5 text-ink/50">
            Student, teacher, and administrator accounts are created by PACB administrators.
          </p>
          <p className="mt-4 text-sm text-ink/60">
            Shopping with a PACB initiative? <Link href={signupHref} className="font-bold text-leaf hover:underline">Create a customer account</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
