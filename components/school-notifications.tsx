import { CircleAlert } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SchoolNotificationTable } from "@/components/school-notification-table";

type SchoolNotification = {
  id: string;
  title: string;
  link_url: string | null;
  created_at: string;
};

export async function SchoolNotifications({ schoolId }: { schoolId: string }) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = supabase
    ? await supabase
      .from("school_notifications")
      .select("id, title, link_url, created_at")
      .eq("school_id", schoolId)
      .eq("audience", "all")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(20)
    : { data: null, error: null };

  if (error) {
    console.error(`Unable to load public notifications for school portal ${schoolId}:`, error);
  }

  const notices = (data ?? []) as SchoolNotification[];

  return (
    <section id="notifications" className="section-anchor mt-10" aria-labelledby="school-notifications">
      <h2 id="school-notifications" className="text-2xl font-bold text-ink sm:text-3xl">Notifications</h2>

      {error || !supabase ? (
        <div role="alert" className="mt-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm leading-6 text-red-800">
          <CircleAlert className="mt-0.5 shrink-0 text-red-600" size={18} aria-hidden="true" />
          <p>Notifications are temporarily unavailable. Please check back later.</p>
        </div>
      ) : notices.length ? (
        <SchoolNotificationTable notices={notices} />
      ) : (
        <div role="status" className="mt-5 rounded-2xl border border-dashed border-ink/20 bg-white/70 p-5 text-sm text-ink/60">
          No public school notifications have been posted yet.
        </div>
      )}
    </section>
  );
}
