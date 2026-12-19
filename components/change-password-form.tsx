"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function ChangePasswordForm() {
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setMessage("Password setup is unavailable until Supabase is configured.");
      return;
    }
    if (password.length < 12) {
      setMessage("Choose a password with at least 12 characters.");
      return;
    }
    if (password !== confirmation) {
      setMessage("The passwords do not match.");
      return;
    }
    setBusy(true);
    setMessage("");
    const { error: passwordError } = await supabase.auth.updateUser({ password });
    if (passwordError) {
      setMessage(passwordError.message);
      setBusy(false);
      return;
    }
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      setMessage(userError?.message ?? "Could not verify the student session.");
      setBusy(false);
      return;
    }
    const { error: profileError } = await supabase
      .from("profiles")
      .update({ must_change_password: false })
      .eq("id", userData.user.id);
    if (profileError) {
      setMessage(`Password was changed but account setup could not be completed: ${profileError.message}`);
      setBusy(false);
      return;
    }
    router.replace("/portal");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="mt-7 space-y-4">
      <label className="block text-sm font-semibold text-ink">
        New password
        <input required minLength={12} type="password" autoComplete="new-password" value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf" />
      </label>
      <label className="block text-sm font-semibold text-ink">
        Confirm new password
        <input required minLength={12} type="password" autoComplete="new-password" value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf" />
      </label>
      {message && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{message}</p>}
      <button disabled={busy} className="rounded-full bg-leaf px-6 py-3 font-bold text-white hover:bg-red-700 disabled:opacity-50">
        {busy ? "Saving…" : "Set password and continue"}
      </button>
    </form>
  );
}
