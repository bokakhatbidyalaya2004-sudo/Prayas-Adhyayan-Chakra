"use client";

import { useCallback, useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type TimetableSlot = {
  id: string;
  class_name: string;
  subject: string;
  weekday: number;
  period_number: number;
  starts_at: string;
  ends_at: string;
  instructor: string | null;
  room: string | null;
};

type TimetableResponse = {
  className?: string | null;
  slots?: TimetableSlot[];
  error?: string;
};

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function timeLabel(value: string): string {
  return value.slice(0, 5);
}

export function ChitrakalaStudentTimetable() {
  const supabase = createSupabaseBrowserClient();
  const [className, setClassName] = useState("");
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const loadTimetable = useCallback(async () => {
    if (!supabase) {
      setMessage("Timetable is unavailable until Supabase is configured.");
      setError(true);
      setLoading(false);
      return;
    }

    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        throw new Error(sessionError?.message ?? "Sign in again to view your timetable.");
      }
      const response = await fetch("/api/chitrakala/timetable", {
        headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
        cache: "no-store",
      });
      const result = await response.json() as TimetableResponse;
      if (!response.ok) throw new Error(result.error ?? "Your timetable could not be loaded.");
      setClassName(result.className ?? "");
      setSlots(result.slots ?? []);
      setMessage("");
      setError(false);
    } catch (loadError) {
      setMessage(loadError instanceof Error ? loadError.message : "Your timetable could not be loaded.");
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void loadTimetable();
  }, [loadTimetable]);

  if (loading) return <p className="text-sm text-ink/60">Loading timetable…</p>;
  if (message) {
    return <p role={error ? "alert" : "status"} className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{message}</p>;
  }
  if (!className) return <p className="text-sm text-ink/55">Your Chitrakala course has not been assigned yet.</p>;
  if (!slots.length) return <p className="text-sm text-ink/55">No timetable has been published for {className} yet.</p>;

  return (
    <div>
      <p className="mb-3 text-sm font-semibold text-ink/60">{className}</p>
      <div className="space-y-3">
        {slots.map((slot) => (
          <article key={slot.id} className="rounded-xl bg-cream/60 p-3 text-sm">
            <p className="font-bold text-leaf">{WEEKDAYS[slot.weekday - 1] ?? "Day"} · Period {slot.period_number}</p>
            <p className="mt-1 font-semibold text-ink">{slot.subject} · {timeLabel(slot.starts_at)}–{timeLabel(slot.ends_at)}</p>
            {(slot.instructor || slot.room) && (
              <p className="mt-1 text-xs text-ink/55">
                {[slot.instructor, slot.room].filter(Boolean).join(" · ")}
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
