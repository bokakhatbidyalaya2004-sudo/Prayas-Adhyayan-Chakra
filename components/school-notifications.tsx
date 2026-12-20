import { Bell, CalendarDays, CircleAlert } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SchoolNotification = {
  id: string;
  title: string;
  body: string;
  created_at: string;
};

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

export async function SchoolNotifications({ schoolId }: { schoolId: string }) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = supabase
    ? await supabase
      .from("school_notifications")
      .select("id, title, body, created_at")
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
      <div>
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-leaf">
          <Bell size={15} aria-hidden="true" />
          School updates
        </p>
        <h2 id="school-notifications" className="mt-2 text-2xl font-bold text-ink sm:text-3xl">Notifications</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/65">
          Published school-wide notices for students, families, and the community.
        </p>
      </div>

      {error || !supabase ? (
        <div role="alert" className="mt-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm leading-6 text-red-800">
          <CircleAlert className="mt-0.5 shrink-0 text-red-600" size={18} aria-hidden="true" />
          <p>Notifications are temporarily unavailable. Please check back later.</p>
        </div>
      ) : notices.length ? (
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {notices.map((notice) => (
            <article key={notice.id} className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-lg font-bold text-ink">{notice.title}</h3>
                <Bell className="mt-1 shrink-0 text-leaf" size={18} aria-hidden="true" />
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-ink/70">{notice.body}</p>
              <p className="mt-5 flex items-center gap-2 text-xs font-medium text-ink/50">
                <CalendarDays size={14} aria-hidden="true" />
                <time dateTime={notice.created_at}>{dateFormatter.format(new Date(notice.created_at))}</time>
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div role="status" className="mt-5 rounded-2xl border border-dashed border-ink/20 bg-white/70 p-5 text-sm text-ink/60">
          No public school notifications have been posted yet.
        </div>
      )}
    </section>
  );
}
