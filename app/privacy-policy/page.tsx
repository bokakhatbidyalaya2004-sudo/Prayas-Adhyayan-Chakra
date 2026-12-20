import type { Metadata } from "next";
import { PolicyPageLayout } from "@/components/policy-page-layout";

export const metadata: Metadata = {
  title: "Privacy policy | Prayas Adhyayan Chakra",
  description: "How Prayas Adhyayan Chakra's website and portals handle personal information.",
};

export default function PrivacyPolicyPage() {
  return (
    <PolicyPageLayout
      title="Privacy policy"
      summary="This notice describes personal information handled by the Prayas Adhyayan Chakra (PACB) website and its education, community, and book-shop portals."
    >
      <section>
        <h2 className="text-lg font-bold text-ink">Information the portals may collect</h2>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>Customer accounts may use your name, phone number, date of birth, and optional email address. Customer date of birth is currently used as the sign-in password; use care when choosing and sharing it.</li>
          <li>School and program applications may collect student and guardian contact details, dates of birth, education information, and documents requested by the relevant form. Some workflows may request identity documents.</li>
          <li>Book Rally proposals may include an author name and contact details, a synopsis, sample text, and an optional manuscript PDF.</li>
          <li>When you sign in, the site uses session information needed to authenticate you and provide account features.</li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold text-ink">How information is used and accessed</h2>
        <p className="mt-2">
          Information is used to create and maintain accounts, administer applications and program records, respond to requests, review book proposals, and operate the portals. Records are stored and processed using Supabase services configured for the site. PACB administrators can access records needed for their assigned responsibilities.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold text-ink">Payments and external services</h2>
        <p className="mt-2">
          Online shop checkout is currently unavailable while SBIePay integration is pending. The site does not collect card or payment details through shop checkout at this time. Links to Facebook, Instagram, X, YouTube, and Google Maps open third-party services; their own privacy practices apply when you use them.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold text-ink">Retention, access, and correction</h2>
        <p className="mt-2">
          Retention depends on the type of education, account, or administrative record. This site does not publish a fixed retention schedule. To ask about or request access to, correction of, or deletion of your information, contact PACB using the details below. Some records may need to be retained for ongoing program administration or applicable requirements.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold text-ink">Children&apos;s and student information</h2>
        <p className="mt-2">
          Education portals may handle information about students, including minors. Please provide information only when authorized to do so and contact PACB if a student record needs to be corrected or reviewed.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold text-ink">Changes to this notice</h2>
        <p className="mt-2">
          This notice may be updated when site features or PACB practices change. The latest revision date appears above.
        </p>
      </section>
    </PolicyPageLayout>
  );
}
