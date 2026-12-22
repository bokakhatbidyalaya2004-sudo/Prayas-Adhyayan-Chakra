# Prayas Adhyayan Chakra website

The site uses Next.js, TypeScript, Tailwind CSS, and Supabase. It is designed to deploy on Vercel and store published news in Supabase. The confidential resolution page is restricted to users whose Supabase profile role is `superadmin`.

## 1. Run the website locally

1. Install Node.js 20.9 or newer.
2. Open this project folder in VS Code.
3. Open **Terminal → New Terminal**.
4. In Windows PowerShell, run `npm.cmd install`. (Using `npm.cmd` avoids PowerShell's script-execution restriction on `npm.ps1`.)
5. Copy `.env.example` to `.env.local`.
6. Keep the Supabase placeholders until you create the Supabase project.
7. Run `npm.cmd run dev`.
8. Open the local address printed in the terminal (normally `http://localhost:3000`).

## 2. Create and configure Supabase

1. Sign in at [supabase.com](https://supabase.com) and click **New project**.
2. Choose the PACB organization, enter a project name, create a strong database password, select a nearby region, then click **Create new project**.
3. Wait until the project is ready. Open **SQL Editor → New query**.
4. Open `supabase/schema.sql` in VS Code, copy all of it, paste it into the SQL Editor, and click **Run**.
5. Create another SQL Editor query. Open `supabase/portal_migration.sql`, copy all of it, paste it into the query, and click **Run**. This adds the school, student, staff, fees, attendance, timetable, payments, withdrawal requests, and portal permissions. Rerun this migration on existing projects to add the separate senior-school yearly-fee amount, monthly late-fee tracking, and withdrawal approvals.
   If an existing project reports `permission denied for table schools`, `staff`, or `profiles`, rerun `supabase/school_table_permissions.sql` in a new SQL Editor query. Existing row-level security policies continue to limit staff records and profile reads.
6. Create one more SQL Editor query. Open `supabase/admissions_migration.sql`, copy all of it, paste it into the query, and click **Run**. This adds the conditional application fields, private document storage, and manual admission-payment review. Confirm the admission fee before approving an application; the student account is created only after both are approved.
   For an existing project, also run `supabase/admission_payment_methods.sql` in a new SQL Editor query to update the accepted admission payment methods.
7. Run `supabase/chitrakala_admissions_migration.sql` after the portal and admissions migrations. It enables Chitrakala-scoped applications, student accounts, invoices, and payment review while keeping fee-structure changes superadmin-only. Run it on both fresh and existing projects before using the Chitrakala admission form.
8. Run `supabase/chitrakala_artworks_migration.sql` after the Chitrakala admissions migration. It creates the artwork gallery table and public image bucket used by Chitrakala admins to upload art with artist names.
   Run `supabase/amar_pather_migration.sql` after `supabase/portal_migration.sql` to create the Amar Pather catalog, sample listings, order records, legacy payment settings, and product-image bucket. Checkout stays disabled until SBI Pay is integrated. For existing installs, also run `supabase/amar_pather_public_catalog_policy_migration.sql` to allow anonymous shoppers to read active products, `supabase/amar_pather_product_images_migration.sql` to create the product-image bucket, and `supabase/amar_pather_disable_manual_checkout.sql` to revoke the legacy order RPC.
   Run `supabase/customer_auth_migration.sql` after `supabase/portal_migration.sql` to enable customer phone/email lookup without Supabase phone sign-in or OTP.
   Run `supabase/prayas_book_rally_migration.sql` after the portal, Amar Pather, and customer-auth migrations. It creates the Prayas Book Rally book catalog, customer publishing proposals, order-item records, public cover-image storage (JPEG, PNG, or WebP up to 8 MB), and private PDF-manuscript storage (up to 10 MB). If an installation ran an earlier version of this migration and cover uploads report a missing bucket, also run `supabase/prayas_book_rally_cover_storage_migration.sql`. Checkout is disabled until the official SBIePay merchant documentation and server-side credentials are available, the gateway flow is implemented, and payment verification is tested; do not accept orders before then.
   Run `supabase/prayas_publication_migration.sql` after the portal, Amar Pather, and customer-auth migrations. It creates a separate Prayas Publication book catalog and cover-image bucket; this storefront does not accept book proposals.
9. If the project already has the portal and admissions migrations, open `supabase/school_admin_fee_types.sql` in a new SQL Editor query and click **Run**. It enables exam fees and typed student invoices for the School Admin payment workflow. Fresh installs already receive these changes from `portal_migration.sql`.
10. Run `supabase/school_admit_cards_migration.sql` after the portal and fee migrations. It adds school exam schedules and the row-level policies used for student admit-card eligibility. School administrators can set dates and fee cutoff months for the 1st Unit Test, Half-Yearly Examination, 2nd Unit Test, and Annual Examination under **Admit Cards**. Eligibility includes scheduled monthly, annual, and installment fees due by the cutoff even when a student has not yet attempted payment and no invoice exists; only approved payments count. Student and administrator downloads recheck eligibility on the server. Administrators can look up students by class, section, and roll number; each profile shows an eligible or ineligible status, and only eligible students can be selected. Select one or two students for printing. A single selection prints one card; two selected students share one A4 sheet. Student downloads contain two copies of that student's card.
11. Run `supabase/school_class_fee_breakdown_migration.sql` after `supabase/portal_migration.sql`. School admins can configure New Admission and Renewal amounts for each fee head in **Fee Breakdown**; totals are calculated automatically, and the published breakdown appears under **Fee Structure** on the school portal.
12. Run `supabase/department_fund_management_migration.sql` after `supabase/portal_migration.sql`. Super Admins can create department accounts, provision username/password access, record opening balances and allocations, and review department fund requests and transfer approvals. Departments use the **Department** option on `/login` and can view only their own ledger and financial activity. Then run `supabase/department_fund_workflow_migration.sql`. This makes fund-request approval create an order from a selected department: that department sends the funds, and the requesting department confirms receipt to complete the transfer. Neither department's available balance changes on approval or send; both ledger balances update together on receipt. Department expenses remain pending and do not debit the ledger until a Super Admin approves them. If you already ran an earlier version of the workflow migration, rerun the updated file to apply the receipt-time balance behavior.
13. In Supabase, open **Project Settings → API Keys** (or **Project Settings → API** on the older screen). Copy the **Project URL**, a **publishable/anon key**, and a **secret/service_role key**. Keep the secret/service-role key private.
14. Paste the values into `.env.local`:

   ```text
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
   SUPABASE_SERVICE_ROLE_KEY=your-private-service-role-key
   STUDENT_LOGIN_RATE_LIMIT_SECRET=your-random-32-byte-secret
   ADMISSIONS_ENCRYPTION_KEY=base64-encoded-random-32-byte-key
   ```

   If your project shows the newer key names, use `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` instead of `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SECRET_KEY` instead of `SUPABASE_SERVICE_ROLE_KEY`. Use one key name from each pair. In the VS Code terminal, run `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` twice to generate separate server-only secrets; paste one into each secret variable. Never put a secret in a `NEXT_PUBLIC_` variable, commit it, or share it.
15. Open **Authentication → URL Configuration** and add your local site URL (`http://localhost:3000`) to the allowed redirect URLs.
16. Keep Supabase email/password authentication enabled. Customer accounts use date of birth as their password; the server maps phone numbers and optional emails to private internal login addresses, so customer phone sign-in does not require the Supabase Phone provider or SMS/OTP setup. Customer contact details are not verified. Staff and administrator accounts still require administrator provisioning.
17. Stop and restart the local development server so it reads the new environment variables.
18. For a local production check, run `npm.cmd run build`.

Do not put the Supabase service-role/secret key in client-side code or in any `NEXT_PUBLIC_` variable. The public key is protected by the row-level security policies installed by the SQL scripts.

The sample environment file must contain placeholders only. If real Supabase keys or database passwords were previously stored in it or committed, rotate them in Supabase before deploying. Keep `ADMISSIONS_ENCRYPTION_KEY` stable: changing it makes previously stored Aadhaar ciphertext unreadable.

## 3. Create administrator accounts

1. In Supabase, open **Authentication → Users → Add user → Create new user**.
2. Enter the administrator's email and a temporary password.
3. Copy the new user's UUID from the Users list.
4. Open **SQL Editor → New query** and assign the profile to the Auth user using its UUID. For all three school administrators, open `supabase/create_school_admin_profiles.sql`, replace each placeholder with the matching Auth user UUID, then run the script. It assigns each account only to its listed school.

   To create only one school administrator instead, run this query with the user's Auth UUID and the intended school slug:

   ```sql
   insert into public.profiles (id, role, school_id)
   values ('AUTH-USER-UUID', 'school_admin', 'bokakhat-jatiya-bidyalay');
   ```

   The provisioning script updates an existing profile with the same UUID to the listed school-admin role and school. Use only the intended school-admin Auth UUIDs.

5. Share the temporary password securely and have the user change it after signing in. Never grant a school account the `superadmin` role.
6. Sign in at `/login`, then open `/portal` to use the role dashboard. `/admin` is for scoped news publishing; school admins can publish school news, and superadmins can publish organization-wide updates.
7. Only superadmins can view `/confidential`. Do not grant the `superadmin` role to school accounts.

For other school profiles, use the school slugs `mohuramukh-jatiya-bidyalay` and `brahmaputra-jatiya-bidyalay`.

## 4. Use the role portals

1. A student or guardian submits the application at `/apply`. New admission choices are Ankur, Sopan, Kuhi, I through IX (excluding X), and XI-SCIENCE, XI-COMMERCE, or XI-ARTS. Direct admission to Classes X and XII is not allowed. Class XI applications collect the matching subjects and Class X results. The server rejects any class outside the permitted list. Required documents are uploaded to private storage.
2. When an admission fee is configured, applicants can choose Cash and submit the application. After verifying receipt of cash, the school administrator can approve the application and cash payment together with **Approve & confirm cash**; the student record and login are created by that action. Non-cash admission payments must be reviewed separately under admission payment approvals. Razorpay is shown as coming soon and cannot be used until checkout integration is configured. If no admission fee is configured, the application can be approved without payment.
3. The student opens `/login`, chooses **Student**, and signs in with their student ID or registered phone number and date of birth. If multiple student accounts share a phone number, the date of birth identifies the matching account; it must match exactly one active student. Teacher and administrator accounts continue to use passwords. For Ankur through Class X, student accounts show the upcoming March–February monthly fee cycle (12 months), with every month in the cycle payable in advance; fees are due on the 5th and accrue a ₹5/day fine starting on the 6th. Approved admission and fee payments appear in **Previous payments**. Annual fees remain due by March 31 for the academic year ending that March, starting after the student's admission academic year. Student accounts show annual fees and senior-class installments for the current academic year only; future academic-year annual fees appear when that academic year becomes current. A fee-row **Pay** action offers Cash and Razorpay; Cash submissions go to the school for review, while Razorpay remains disabled until checkout is configured.
4. Students or guardians can submit a withdrawal request from the student portal. The account stays active until a school administrator approves the request. Approval marks the student inactive and blocks further student sign-in; declining the request leaves the account active.
5. A school admin adds a teacher from the staff section with a phone number, email, and password. The teacher account is active immediately and can sign in with phone or email and password. If phone sign-in is disabled, use the registered email; a Supabase administrator can enable it under **Authentication → Sign In / Providers → Phone**.
6. School admins manage teachers and staff, subjects, weekly timetables, attendance, fee invoices, payment review, withdrawal requests, expenses, and school notices from `/portal`. Superadmins use the same portal for organization-wide dashboards, school/admin management, and school-scoped teacher management. **Fee setup** has its own school/wing selector. School fees cover Ankur through Class X and Classes XI/XII in Science, Arts, and Commerce; senior streams have a separate yearly fee and three installment amounts configured independently. Sangeet Kala Academy fees are entered per class and instrument for admission and monthly fees. Bokakhat Chitrakala Bidyalay has admission and monthly fee inputs for its Motivation, PP, Diploma, and Condence classes; Prayas Kabya Kanon has monthly fees for PP-1, PP-2, PP-3, Primary, and 1st through 7th Year. Computer Education Center has admission and monthly fees per course. The Wings dashboard shows enrollment and configured-fee counts alongside all-time paid-order collections and recorded wing expenses. E-commerce analytics show all-time order count, paid sale value, recorded expenses, and net profit per commerce portal and in aggregate. The superadmin dashboard's top-bar selector continues to filter school dashboards independently.
7. Applicants can apply to Bokakhat Chitrakala Bidyalay from its wing portal by choosing a course with an active superadmin-configured admission fee and submitting their name, date of birth, phone, email, and cash-payment claim. A Chitrakala wing admin verifies the cash payment; approval creates the student account and displays its student ID. Students sign in with that ID and date of birth, see upcoming monthly fees from the configured fee structure, and can submit cash payments for admin review.
6. Customers register at `/customer-signup` with their name, phone number, optional email, and date of birth; storefront sign-up/login links return them to the relevant Amar Pather, Prayas Book Rally, or Prayas Publication account view. Customer accounts are shared and can shop at all three stores. They can later sign in at `/login` with either registered phone/email and their date of birth. The customer auth migration is required. Existing customer accounts with a phone but no email are upgraded to internal email login on their first phone-and-DOB sign-in.
7. Shop at `/amar-pather`. Customers can browse and build a bag, but checkout is disabled until SBI Pay is integrated; cash on delivery and manual UPI are not accepted for new orders. For existing installations, apply `supabase/amar_pather_disable_manual_checkout.sql` after `supabase/amar_pather_migration.sql` to revoke direct access to the legacy order RPC. Amar Pather admins manage listings, categories, stock, payment settings for historical orders, and fulfilment at `/amar-pather/admin`; its overview includes paid-sales trends, best sellers, inventory alerts, and order CSV export. The new-listing form opens above the catalog, and deleting a product permanently removes it while preserving order history. Assign the account `commerce_admin` with wing `amar-pathar` (or use a superadmin).
8. Visit `/prayas-book-rally` to browse books and submit a publishing proposal from a customer account, with an optional private PDF manuscript up to 10 MB. Customers can review proposal status in the storefront; authorized Prayas Book Rally administrators can download the attachment and manage books, uploaded cover images, stock, proposals, and (after checkout is enabled) order fulfilment at `/prayas-book-rally/admin` or from `/portal`. Assign the admin account the `commerce_admin` role and `prayas-book-rally` wing. Book checkout is intentionally disabled until the official SBIePay merchant integration details and server-side credentials are available and verified.
9. Visit `/prayas-publication` to browse Prayas books without proposal submissions. The Prayas Publication admin manages books, uploaded covers, stock, and fulfilment at `/prayas-publication/admin` or from `/portal`; its account uses the `commerce_admin` role and existing `publications` wing. Customer accounts use `/portal?store=prayas-publication`. Checkout remains disabled until a verified payment integration is available.
10. The PACB footer links to `/privacy-policy` and `/refund-policy` and the official Facebook, Instagram, X, and YouTube profiles. The privacy notice describes current site practices; the refund page is a temporary notice because online checkout is disabled and final refund terms have not been supplied.

## 5. Publish news

1. Open `/admin` and sign in.
2. Enter a headline, choose a category, and add a short description.
3. Add either an image URL or a YouTube URL (or both), then optionally add the full story and a related link.
4. Click **Publish news**. Published stories appear in the News section and its category filters.

The form accepts publicly accessible `http`/`https` media URLs. Uploading files directly to Supabase Storage is not part of this first version.

## 6. Push to GitHub

1. On GitHub, click **New repository**, name it, choose visibility, and create it without adding a README or license.
2. In VS Code, open **Source Control → Initialize Repository** if prompted.
3. Stage the project files. Confirm `.env.local` is not staged (it is ignored by `.gitignore`).
4. Enter a commit message, click **Commit**, then choose **Publish Branch** and select the new GitHub repository.

## 7. Deploy with Vercel

1. Sign in at [vercel.com](https://vercel.com) using GitHub.
2. Click **Add New → Project**, find the PACB repository, and click **Import**.
3. Keep the detected Next.js settings and open **Environment Variables**.
4. Add `NEXT_PUBLIC_SUPABASE_URL` and either `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` with the same values used locally. Add them for **Production**, **Preview**, and **Development**.
5. Add `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`), `STUDENT_LOGIN_RATE_LIMIT_SECRET`, and `ADMISSIONS_ENCRYPTION_KEY` as server-only environment variables. Do not prefix them with `NEXT_PUBLIC_`.
6. Click **Deploy** and wait for the deployment to finish.
7. In Supabase **Authentication → URL Configuration**, add the deployed Vercel URL to the allowed redirect URLs.
8. Open the generated Vercel URL and verify the site, news, `/login`, `/portal`, and (while signed in as a superadmin) `/confidential`.
9. To use a custom domain, open the Vercel project **Settings → Domains**, add the domain, and follow the DNS instructions Vercel displays. Add the custom domain to Supabase's allowed redirect URLs too.

Every push to the connected GitHub branch triggers a new Vercel deployment. If environment variables change, redeploy from **Deployments** so the new values take effect.
# Prayas-Adhyayan-Chakra
