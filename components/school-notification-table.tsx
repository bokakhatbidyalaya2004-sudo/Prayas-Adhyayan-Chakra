"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { safeHttpUrl } from "@/lib/news";

type SchoolNotification = {
  id: string;
  title: string;
  link_url: string | null;
  created_at: string;
};

const initialNotificationCount = 5;

export function SchoolNotificationTable({ notices }: { notices: SchoolNotification[] }) {
  const [expanded, setExpanded] = useState(false);
  const visibleNotices = expanded ? notices : notices.slice(0, initialNotificationCount);

  return (
    <div className="mt-5">
      <div className="overflow-x-auto rounded-2xl border border-ink/10 bg-white shadow-card">
        <table className="w-full min-w-[560px] border-collapse text-left text-sm">
          <thead className="bg-cream text-xs uppercase tracking-wide text-ink/60">
            <tr>
              <th scope="col" className="px-4 py-3 sm:px-5">Date</th>
              <th scope="col" className="px-4 py-3 sm:px-5">Notification</th>
              <th scope="col" className="px-4 py-3 sm:px-5">Link</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/10">
            {visibleNotices.map((notice) => {
              const link = safeHttpUrl(notice.link_url);
              const date = new Intl.DateTimeFormat("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                timeZone: "Asia/Kolkata",
              }).format(new Date(notice.created_at));

              return (
                <tr key={notice.id}>
                  <td className="whitespace-nowrap px-4 py-4 text-ink/65 sm:px-5">{date}</td>
                  <td className="px-4 py-4 font-semibold text-ink sm:px-5">{notice.title}</td>
                  <td className="px-4 py-4 sm:px-5">
                    {link ? (
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-leaf px-3 py-2 text-xs font-bold text-white transition hover:bg-leaf/90"
                      >
                        Open link <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-ink/45">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {notices.length > initialNotificationCount && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((current) => !current)}
          className="mt-4 text-sm font-bold text-leaf hover:underline"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}
