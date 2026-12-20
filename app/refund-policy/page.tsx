import type { Metadata } from "next";
import { PolicyPageLayout } from "@/components/policy-page-layout";

export const metadata: Metadata = {
  title: "Refund policy | Prayas Adhyayan Chakra",
  description: "Current refund and payment status for Prayas Adhyayan Chakra online shops.",
};

export default function RefundPolicyPage() {
  return (
    <PolicyPageLayout
      title="Refund and cancellation policy"
      summary="This is a temporary status notice. Final return, cancellation, and refund terms will be published before online checkout is enabled."
    >
      <section className="rounded-2xl border border-[#e4d7b4] bg-[#fff9e9] p-5">
        <h2 className="text-lg font-bold text-[#624a1f]">Online checkout is currently unavailable</h2>
        <p className="mt-2 text-[#806b44]">
          SBIePay integration is pending, and online checkout is disabled for Amar Pather, Prayas Book Rally, and Prayas Publication. The site is not currently accepting online orders or payments through these shops.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold text-ink">Refund terms are not yet active</h2>
        <p className="mt-2">
          Because online checkout is not enabled, this page does not promise a return window, eligible refund cases, cancellation rules, or refund processing time. PACB will publish those terms before accepting online purchases.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold text-ink">Questions about an earlier transaction</h2>
        <p className="mt-2">
          For questions about an earlier order or a payment made outside online checkout, contact PACB with the order reference and relevant details. Do not send passwords, one-time codes, card security codes, or UPI PINs.
        </p>
      </section>
    </PolicyPageLayout>
  );
}
