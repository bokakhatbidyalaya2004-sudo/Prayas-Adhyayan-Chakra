"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { ArrowRight, LoaderCircle, LogOut, MessageSquareText, ShoppingBag } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type BookRallyOrder = Record<string, unknown>;

type CustomerProposal = {
  id: string;
  title: string;
  author_name: string;
  category: string;
  status: string;
  created_at: string;
};

export function PrayasBookRallyCustomerAccount({
  name,
  orders,
}: {
  name: string;
  orders: BookRallyOrder[];
}) {
  const supabase = createSupabaseBrowserClient();
  const [proposals, setProposals] = useState<CustomerProposal[]>([]);
  const [loadingProposals, setLoadingProposals] = useState(true);
  const [proposalError, setProposalError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadProposals() {
      if (!supabase) {
        setProposalError("Customer sign-in is unavailable.");
        setLoadingProposals(false);
        return;
      }
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!data.session) throw new Error("Your session has expired. Sign in again to view your proposals.");
        const response = await fetch("/api/prayas-book-rally/publication-requests", {
          headers: { Authorization: `Bearer ${data.session.access_token}` },
          cache: "no-store",
        });
        const result = await response.json() as { requests?: CustomerProposal[]; error?: string };
        if (!response.ok) throw new Error(result.error ?? "Your proposals could not be loaded.");
        if (active) setProposals(result.requests ?? []);
      } catch (error) {
        if (active) setProposalError(error instanceof Error ? error.message : "Your proposals could not be loaded.");
      } finally {
        if (active) setLoadingProposals(false);
      }
    }
    void loadProposals();
    return () => { active = false; };
  }, [supabase]);

  async function signOut() {
    if (!supabase || signingOut) return;
    setSigningOut(true);
    setSignOutError("");
    const { error } = await supabase.auth.signOut();
    if (error) {
      setSignOutError(error.message);
      setSigningOut(false);
      return;
    }
    window.location.assign("/prayas-book-rally");
  }

  return (
    <main className="min-h-screen bg-[#f7f3e8] px-5 py-8 text-[#252b25] sm:py-12">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <Link href="/prayas-book-rally" className="flex items-center gap-3">
            <Image
              src="/images/Prayas/PRAYAS BOOK RALLY.jpeg"
              alt="Prayas Book Rally logo"
              width={48}
              height={48}
              priority
              className="h-11 w-11 rounded-xl object-contain"
            />
            <span><span className="block text-lg font-extrabold">PRAYAS BOOK RALLY</span><span className="block text-[10px] font-bold uppercase tracking-[.2em] text-[#846b46]">Customer account</span></span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/prayas-book-rally" className="inline-flex items-center gap-2 rounded-full bg-[#7b2f32] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#66272a]">Browse books <ArrowRight size={16} /></Link>
            <button type="button" onClick={() => void signOut()} disabled={signingOut} className="inline-flex items-center gap-2 rounded-full border border-[#342d23]/15 px-4 py-2.5 text-sm font-bold text-[#5b3931] hover:bg-white disabled:opacity-50"><LogOut size={16} />{signingOut ? "Signing out…" : "Sign out"}</button>
          </div>
        </header>

        {signOutError && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{signOutError}</p>}

        <section className="mt-8 rounded-3xl bg-[#652a30] p-6 text-[#fff6e3] sm:p-9">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#e7ca83]">Your reading account</p>
          <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Welcome, {name || "reader"}.</h1>
          <p className="mt-3 max-w-2xl leading-7 text-white/75">Track your book proposals and keep your Prayas Book Rally activity in one place.</p>
          <Link href="/prayas-book-rally#publish" className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#f0d48e] px-5 py-3 text-sm font-extrabold text-[#342d23] hover:bg-[#f6e2ae]">Submit a book proposal <MessageSquareText size={17} /></Link>
        </section>

        <section className="mt-6 rounded-3xl border border-[#342d23]/10 bg-white p-5 sm:p-7">
          <div className="flex items-center gap-3"><ShoppingBag className="text-[#7b2f32]" size={21} /><div><h2 className="text-xl font-extrabold">My book orders</h2><p className="text-sm text-[#79776c]">Prayas Book Rally purchases and delivery status.</p></div></div>
          {orders.length ? (
            <div className="mt-4 divide-y divide-[#342d23]/10">
              {orders.map((order) => (
                <article key={String(order.id)} className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center">
                  <div><h3 className="font-bold">{String(order.order_number ?? "Order")}</h3><p className="mt-1 text-sm capitalize text-[#79776c]">{String(order.order_status ?? "placed")} · payment {String(order.payment_status ?? "pending")} · {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(String(order.created_at)))}</p></div>
                  <strong>₹{Number(order.total_amount ?? 0).toLocaleString("en-IN")}</strong>
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-[#f7f3e8] px-4 py-5 text-sm leading-6 text-[#706e62]">No Prayas Book Rally orders yet. Checkout will appear here once purchases are enabled.</p>
          )}
        </section>

        <section className="mt-6 rounded-3xl border border-[#342d23]/10 bg-white p-5 sm:p-7">
          <div className="flex items-center gap-3"><MessageSquareText className="text-[#7b2f32]" size={21} /><div><h2 className="text-xl font-extrabold">My book proposals</h2><p className="text-sm text-[#79776c]">Review status updates from the editorial team.</p></div></div>
          {loadingProposals ? (
            <p className="mt-4 flex items-center gap-2 text-sm text-[#79776c]"><LoaderCircle size={16} className="animate-spin" />Loading proposals…</p>
          ) : proposalError ? (
            <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{proposalError}</p>
          ) : proposals.length ? (
            <div className="mt-4 divide-y divide-[#342d23]/10">
              {proposals.map((proposal) => (
                <article key={proposal.id} className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center">
                  <div><h3 className="font-bold">{proposal.title}</h3><p className="mt-1 text-sm text-[#79776c]">{proposal.author_name} · {proposal.category} · {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(proposal.created_at))}</p></div>
                  <span className="w-fit rounded-full bg-[#eee6d4] px-3 py-1 text-xs font-bold capitalize">{proposal.status}</span>
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-[#f7f3e8] px-4 py-5 text-sm leading-6 text-[#706e62]">You have not submitted a book proposal yet.</p>
          )}
        </section>
      </div>
    </main>
  );
}
