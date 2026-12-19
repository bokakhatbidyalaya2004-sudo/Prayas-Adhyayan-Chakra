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
9. If the project already has the portal and admissions migrations, open `supabase/school_admin_fee_types.sql` in a new SQL Editor query and click **Run**. It enables exam fees and typed student invoices for the School Admin payment workflow. Fresh installs already receive these changes from `portal_migration.sql`.
10. In Supabase, open **Project Settings → API Keys** (or **Project Settings → API** on the older screen). Copy the **Project URL**, a **publishable/anon key**, and a **secret/service_role key**. Keep the secret/service-role key private.
11. Paste the values into `.env.local`:

   ```text
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
   SUPABASE_SERVICE_ROLE_KEY=your-private-service-role-key
   STUDENT_LOGIN_RATE_LIMIT_SECRET=your-random-32-byte-secret
   ADMISSIONS_ENCRYPTION_KEY=base64-encoded-random-32-byte-key
   ```

   If your project shows the newer key names, use `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` instead of `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SECRET_KEY` instead of `SUPABASE_SERVICE_ROLE_KEY`. Use one key name from each pair. In the VS Code terminal, run `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` twice to generate separate server-only secrets; paste one into each secret variable. Never put a secret in a `NEXT_PUBLIC_` variable, commit it, or share it.
12. Open **Authentication → URL Configuration** and add your local site URL (`http://localhost:3000`) to the allowed redirect URLs.
13. Open **Authentication → Settings** and enable email signups if you want customers to register. The signup page only marks customer accounts; staff and administrator accounts still require administrator provisioning. Enable email confirmation for customer registrations.
14. Stop and restart the local development server so it reads the new environment variables.
15. For a local production check, run `npm.cmd run build`.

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
2. When an admission fee is configured, applicants can choose Cash and submit the application. The school must confirm the payment before approving the application; the student record and login are created only after both steps. Razorpay is shown as coming soon and cannot be used until checkout integration is configured. If no admission fee is configured, the application can be approved without payment.
3. The student opens `/login`, chooses **Student**, and signs in with their student ID or registered phone number and date of birth. Teacher and administrator accounts continue to use passwords. For Ankur through Class X, monthly fees are due on the 5th; an unpaid monthly fee accrues a ₹5/day fine starting on the 6th. Annual fees are due by March 31 for the academic year ending that March, starting after the student's admission academic year. Student accounts project monthly and annual fees through Class X, and project Class XI/XII annual fees and three installments through the final Class XII installment. Future academic-year fees are shown but become payable only when that academic year begins. A fee-row **Pay** action offers Cash and Razorpay; Cash submissions go to the school for review, while Razorpay remains disabled until checkout is configured. Approved payments appear in **Previous payments**.
4. Students or guardians can submit a withdrawal request from the student portal. The account stays active until a school administrator approves the request. Approval marks the student inactive and blocks further student sign-in; declining the request leaves the account active.
5. A school admin adds a teacher from the staff section with a phone number, email, and password. The teacher account is active immediately and can sign in with phone or email and password. If phone sign-in is disabled, use the registered email; a Supabase administrator can enable it under **Authentication → Sign In / Providers → Phone**.
6. School admins manage teachers and staff, subjects, weekly timetables, attendance, fee invoices, payment review, withdrawal requests, expenses, and school notices from `/portal`. Superadmins use the same portal for organization-wide dashboards, school/admin management, and school-scoped teacher management. **Fee setup** has its own school/wing selector. School fees cover Ankur through Class X and Classes XI/XII in Science, Arts, and Commerce; senior streams have a separate yearly fee and three installment amounts configured independently. Sangeet Kala Academy fees are entered per class and instrument for admission and monthly fees. Bokakhat Chitrakala Bidyalay has admission and monthly fee inputs for its Motivation, PP, Diploma, and Condence classes; Prayas Kabya Kanon has monthly fees for PP-1, PP-2, PP-3, Primary, and 1st through 7th Year. Computer Education Center has admission and monthly fees per course. The Wings dashboard shows enrollment and configured-fee counts alongside all-time paid-order collections and recorded wing expenses. E-commerce analytics show all-time order count, paid sale value, recorded expenses, and net profit per commerce portal and in aggregate. The superadmin dashboard's top-bar selector continues to filter school dashboards independently.
7. Applicants can apply to Bokakhat Chitrakala Bidyalay from its wing portal by choosing a course with an active superadmin-configured admission fee and submitting their name, date of birth, phone, email, and cash-payment claim. A Chitrakala wing admin verifies the cash payment; approval creates the student account and displays its student ID. Students sign in with that ID and date of birth, see upcoming monthly fees from the configured fee structure, and can submit cash payments for admin review.
6. Customers create accounts at `/customer-signup`. Customer signup requires Supabase email signup to be enabled and email confirmation configured.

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
