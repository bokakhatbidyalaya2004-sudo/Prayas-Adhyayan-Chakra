"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, LogOut, ShoppingBag } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type PublicationOrder = Record<string, unknown>;

export function PrayasPublicationCustomerAccount({
  name,
  orders,
}: {
  name: string;
  orders: PublicationOrder[];
}) {
  const supabase = createSupabaseBrowserClient();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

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
    window.location.assign("/prayas-publication");
  }

  return (
    <main className="min-h-screen bg-[#f7f3e8] px-5 py-8 text-[#252b25] sm:py-12">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <Link href="/prayas-publication" className="flex items-center gap-3">
            <Image src="/images/Prayas/logo.jpg" alt="Prayas Adhyayan Chakra logo" width={48} height={48} priority className="h-11 w-11 rounded-xl object-contain" />
            <span><span className="block text-lg font-extrabold">PRAYAS PUBLICATION</span><span className="block text-[10px] font-bold uppercase tracking-[.2em] text-[#846b46]">Customer account</span></span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/prayas-publication" className="inline-flex items-center gap-2 rounded-full bg-[#7b2f32] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#66272a]">Browse books <ArrowRight size={16} /></Link>
            <button type="button" onClick={() => void signOut()} disabled={signingOut} className="inline-flex items-center gap-2 rounded-full border border-[#342d23]/15 px-4 py-2.5 text-sm font-bold text-[#5b3931] hover:bg-white disabled:opacity-50"><LogOut size={16} />{signingOut ? "Signing out…" : "Sign out"}</button>
          </div>
        </header>

        {signOutError && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{signOutError}</p>}

        <section className="mt-8 rounded-3xl bg-[#652a30] p-6 text-[#fff6e3] sm:p-9">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#e7ca83]">Your reading account</p>
          <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Welcome, {name || "reader"}.</h1>
          <p className="mt-3 max-w-2xl leading-7 text-white/75">Keep track of your Prayas Publication book orders and delivery status.</p>
        </section>

        <section className="mt-6 rounded-3xl border border-[#342d23]/10 bg-white p-5 sm:p-7">
          <div className="flex items-center gap-3"><ShoppingBag className="text-[#7b2f32]" size={21} /><div><h2 className="text-xl font-extrabold">My book orders</h2><p className="text-sm text-[#79776c]">Prayas Publication purchases and delivery status.</p></div></div>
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
            <p className="mt-4 rounded-xl bg-[#f7f3e8] px-4 py-5 text-sm leading-6 text-[#706e62]">No Prayas Publication orders yet. Checkout will appear here once purchases are enabled.</p>
          )}
        </section>
      </div>
    </main>
  );
}
