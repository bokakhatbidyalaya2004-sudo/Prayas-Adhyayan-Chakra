import Link from "next/link";
import { redirect } from "next/navigation";
import { ChangePasswordForm } from "@/components/change-password-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/login");
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError?.name === "AuthSessionMissingError") redirect("/login");
  if (userError) throw userError;
  if (!userData.user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, must_change_password, active")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile || !profile.active) redirect("/login");
  if (!profile.must_change_password) redirect("/portal");
  if (profile.role !== "student") redirect("/login");

  return (
    <main className="min-h-screen bg-[#ffffff] px-5 py-12">
      <section className="mx-auto max-w-xl rounded-[2rem] border border-ink/10 bg-white p-7 shadow-card sm:p-10">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-leaf">One-time setup</p>
        <h1 className="mt-3 text-3xl font-bold text-ink">Choose a private password</h1>
        <p className="mt-3 leading-7 text-ink/65">
          Your date of birth was only used to verify this first sign-in. Set a new password to unlock your student account.
        </p>
        <ChangePasswordForm />
        <Link href="/" className="mt-6 inline-block text-sm font-bold text-leaf hover:underline">Return to public website</Link>
      </section>
    </main>
  );
}
