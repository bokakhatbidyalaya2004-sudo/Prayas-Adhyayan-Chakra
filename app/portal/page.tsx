import { redirect } from "next/navigation";
import { RoleDashboard } from "@/components/role-dashboard";
import { DepartmentFundDashboard } from "@/components/department-fund-dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PortalPage({
  searchParams,
}: {
  searchParams: Promise<{ store?: string }>;
}) {
  const { store } = await searchParams;
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/login");

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError?.name === "AuthSessionMissingError") redirect("/login");
  if (userError) throw userError;
  if (!userData.user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, school_id, wing_id, student_id, staff_id, must_change_password, active")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile || !profile.active) redirect("/login?pending=1");
  if (profile.must_change_password) redirect("/portal/change-password");
  if (!["student", "teacher", "school_admin", "superadmin", "wing_admin", "commerce_admin", "customer", "department_admin"].includes(profile.role)) {
    redirect("/login");
  }
  if (profile.role === "department_admin") {
    const { data: departmentProfile, error: departmentProfileError } = await supabase
      .from("profiles")
      .select("department_id")
      .eq("id", userData.user.id)
      .maybeSingle();
    if (departmentProfileError) throw departmentProfileError;
    if (!departmentProfile?.department_id) redirect("/login?pending=1");
    return <DepartmentFundDashboard />;
  }

  const accountLabel = profile.role === "customer"
    ? String(userData.user.user_metadata.full_name ?? "Customer")
    : userData.user.email ?? userData.user.phone ?? "";
  const customerStore = profile.role === "customer" && store === "amar-pather"
    ? "amar-pather"
    : profile.role === "customer" && store === "prayas-book-rally"
      ? "prayas-book-rally"
      : profile.role === "customer" && store === "prayas-publication"
        ? "prayas-publication"
        : undefined;
  return <RoleDashboard profile={profile} email={accountLabel} customerStore={customerStore} />;
}
