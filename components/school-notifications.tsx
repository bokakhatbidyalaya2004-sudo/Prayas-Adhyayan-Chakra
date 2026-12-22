import { ArrowUpRight, Bell, CircleAlert } from "lucide-react";
import { safeHttpUrl } from "@/lib/news";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SchoolNotification = {
  id: string;
  title: string;
  link_url: string | null;
};

export async function SchoolNotifications({ schoolId }: { schoolId: string }) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = supabase
    ? await supabase
      .from("school_notifications")
      .select("id, title, link_url")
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
      </div>

      {error || !supabase ? (
        <div role="alert" className="mt-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm leading-6 text-red-800">
          <CircleAlert className="mt-0.5 shrink-0 text-red-600" size={18} aria-hidden="true" />
          <p>Notifications are temporarily unavailable. Please check back later.</p>
        </div>
      ) : notices.length ? (
        <div
          role="region"
          aria-label="Scrollable school notifications"
          tabIndex={0}
          className="mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2 focus-visible:rounded-xl lg:grid lg:grid-cols-2 lg:overflow-visible lg:pb-0"
        >
          {notices.map((notice) => {
            const link = safeHttpUrl(notice.link_url);
            return (
              <article key={notice.id} className="w-full shrink-0 snap-start rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6 lg:w-auto lg:shrink">
                <h3 className="text-lg font-bold text-ink">{notice.title}</h3>
                {link ? (
                  <a
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-leaf hover:underline"
                  >
                    Open link <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                ) : (
                  <p className="mt-3 text-xs text-ink/50">Link not available.</p>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div role="status" className="mt-5 rounded-2xl border border-dashed border-ink/20 bg-white/70 p-5 text-sm text-ink/60">
          No public school notifications have been posted yet.
        </div>
      )}
    </section>
  );
}
