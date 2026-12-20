"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { SANGEET_CLASS_OPTIONS, SANGEET_INSTRUMENT_OPTIONS } from "@/lib/sangeet-classes";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type TimetableSlot = {
  id: string;
  class_name: string;
  instrument: string;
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
  instrument?: string | null;
  slots?: TimetableSlot[];
  error?: string;
  message?: string;
};

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function timeLabel(value: string): string {
  return value.slice(0, 5);
}

export function SangeetKalaTimetableAdmin() {
  const supabase = createSupabaseBrowserClient();
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [selectedClass, setSelectedClass] = useState(SANGEET_CLASS_OPTIONS[0]);
  const [selectedInstrument, setSelectedInstrument] = useState(SANGEET_INSTRUMENT_OPTIONS[0]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const loadTimetable = useCallback(async () => {
    if (!supabase) {
      setMessage("Timetable management is unavailable until Supabase is configured.");
      setError(true);
      setLoading(false);
      return;
    }
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) throw new Error(sessionError?.message ?? "Sign in again to manage the timetable.");
      const response = await fetch("/api/sangeet/timetable", {
        headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
        cache: "no-store",
      });
      const result = await response.json() as TimetableResponse;
      if (!response.ok) throw new Error(result.error ?? "The timetable could not be loaded.");
      setSlots(result.slots ?? []);
      setError(false);
    } catch (loadError) {
      setMessage(loadError instanceof Error ? loadError.message : "The timetable could not be loaded.");
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void loadTimetable();
  }, [loadTimetable]);

  async function savePeriod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!supabase) {
      setMessage("Timetable management is unavailable until Supabase is configured.");
      setError(true);
      return;
    }
    setSaving(true);
    setMessage("");
    setError(false);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) throw new Error(sessionError?.message ?? "Sign in again to save the timetable.");
      const formData = new FormData(form);
      const response = await fetch("/api/sangeet/timetable", {
        method: "POST",
        headers: { Authorization: `Bearer ${sessionData.session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          className: selectedClass,
          instrument: selectedInstrument,
          subject: String(formData.get("subject") ?? ""),
          weekday: Number(formData.get("weekday")),
          periodNumber: Number(formData.get("periodNumber")),
          startsAt: String(formData.get("startsAt") ?? ""),
          endsAt: String(formData.get("endsAt") ?? ""),
          instructor: String(formData.get("instructor") ?? ""),
          room: String(formData.get("room") ?? ""),
        }),
      });
      const result = await response.json() as TimetableResponse;
      if (!response.ok) throw new Error(result.error ?? "The timetable period could not be saved.");
      setMessage(result.message ?? "Timetable period saved.");
      form.reset();
      await loadTimetable();
    } catch (saveError) {
      setMessage(saveError instanceof Error ? saveError.message : "The timetable period could not be saved.");
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  async function deletePeriod(slot: TimetableSlot) {
    if (!window.confirm(`Remove ${slot.instrument} Period ${slot.period_number} on ${WEEKDAYS[slot.weekday - 1]} for ${slot.class_name}?`)) return;
    if (!supabase) {
      setMessage("Timetable management is unavailable until Supabase is configured.");
      setError(true);
      return;
    }
    setDeletingId(slot.id);
    setMessage("");
    setError(false);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) throw new Error(sessionError?.message ?? "Sign in again to remove a timetable period.");
      const response = await fetch(`/api/sangeet/timetable?id=${encodeURIComponent(slot.id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
      });
      const result = await response.json() as TimetableResponse;
      if (!response.ok) throw new Error(result.error ?? "The timetable period could not be removed.");
      setMessage(result.message ?? "Timetable period removed.");
      await loadTimetable();
    } catch (deleteError) {
      setMessage(deleteError instanceof Error ? deleteError.message : "The timetable period could not be removed.");
      setError(true);
    } finally {
      setDeletingId("");
    }
  }

  const classSlots = slots
    .filter((slot) => slot.class_name === selectedClass && slot.instrument === selectedInstrument)
    .sort((left, right) => left.weekday - right.weekday || left.period_number - right.period_number);

  return (
    <section className="rounded-3xl border border-ink/10 bg-white p-5 shadow-card sm:p-6">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-ink">Sangeet Kala Academy timetable</h2>
        <p className="mt-1 text-sm leading-6 text-ink/60">Set class and instrument-specific periods. Saving the same weekday and period replaces its existing entry.</p>
      </div>
      {message && <p role={error ? "alert" : "status"} className={`mb-4 rounded-xl px-4 py-3 text-sm ${error ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{message}</p>}
      <form onSubmit={(event) => void savePeriod(event)} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-sm font-semibold text-ink">
          Course / class
          <select value={selectedClass} onChange={(event) => setSelectedClass(event.target.value)} className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5">
            {SANGEET_CLASS_OPTIONS.map((className) => <option key={className}>{className}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold text-ink">
          Instrument
          <select value={selectedInstrument} onChange={(event) => setSelectedInstrument(event.target.value)} className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5">
            {SANGEET_INSTRUMENT_OPTIONS.map((instrument) => <option key={instrument}>{instrument}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold text-ink">Subject / activity<input name="subject" required minLength={2} maxLength={120} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
        <label className="text-sm font-semibold text-ink">
          Weekday
          <select name="weekday" required defaultValue="1" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-normal">
            {WEEKDAYS.map((day, index) => <option key={day} value={index + 1}>{day}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold text-ink">Period number<input name="periodNumber" type="number" min="1" max="20" required defaultValue="1" className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
        <label className="text-sm font-semibold text-ink">Starts at<input name="startsAt" type="time" required className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
        <label className="text-sm font-semibold text-ink">Ends at<input name="endsAt" type="time" required className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
        <label className="text-sm font-semibold text-ink">Instructor (optional)<input name="instructor" maxLength={120} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
        <label className="text-sm font-semibold text-ink">Room (optional)<input name="room" maxLength={80} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 font-normal" /></label>
        <button type="submit" disabled={saving} className="w-fit rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2 xl:col-span-4">{saving ? "Saving…" : "Save timetable period"}</button>
      </form>

      <div className="mt-7 border-t border-ink/10 pt-5">
        <h3 className="font-bold text-ink">Published periods · {selectedClass} · {selectedInstrument}</h3>
        {loading ? <p className="mt-3 text-sm text-ink/60">Loading timetable…</p> : classSlots.length ? (
          <div className="mt-3 space-y-2">
            {classSlots.map((slot) => (
              <article key={slot.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/10 p-4">
                <div>
                  <p className="font-semibold text-ink">{WEEKDAYS[slot.weekday - 1] ?? "Day"} · Period {slot.period_number} · {slot.subject}</p>
                  <p className="mt-1 text-xs text-ink/55">{timeLabel(slot.starts_at)}–{timeLabel(slot.ends_at)}{slot.instructor ? ` · ${slot.instructor}` : ""}{slot.room ? ` · ${slot.room}` : ""}</p>
                </div>
                <button type="button" disabled={Boolean(deletingId)} onClick={() => void deletePeriod(slot)} className="inline-flex items-center gap-2 rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50">
                  <Trash2 size={14} aria-hidden="true" />{deletingId === slot.id ? "Removing…" : "Remove"}
                </button>
              </article>
            ))}
          </div>
        ) : <p className="mt-3 text-sm text-ink/55">No timetable periods are published for this course and instrument yet.</p>}
      </div>
    </section>
  );
}

export function SangeetKalaStudentTimetable() {
  const supabase = createSupabaseBrowserClient();
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [className, setClassName] = useState("");
  const [instrument, setInstrument] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const loadTimetable = useCallback(async () => {
    if (!supabase) {
      setMessage("Timetable is unavailable until Supabase is configured.");
      setLoading(false);
      return;
    }
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) throw new Error(sessionError?.message ?? "Sign in again to view your timetable.");
      const response = await fetch("/api/sangeet/timetable", {
        headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
        cache: "no-store",
      });
      const result = await response.json() as TimetableResponse;
      if (!response.ok) throw new Error(result.error ?? "Your timetable could not be loaded.");
      setClassName(result.className ?? "");
      setInstrument(result.instrument ?? "");
      setSlots(result.slots ?? []);
    } catch (loadError) {
      setMessage(loadError instanceof Error ? loadError.message : "Your timetable could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void loadTimetable();
  }, [loadTimetable]);

  if (loading) return <p className="text-sm text-ink/60">Loading timetable…</p>;
  if (message) return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{message}</p>;
  if (!className || !instrument) return <p className="text-sm text-ink/55">Your Sangeet course or instrument has not been assigned yet.</p>;
  if (!slots.length) return <p className="text-sm text-ink/55">No timetable has been published for {className} · {instrument} yet.</p>;

  return (
    <div>
      <p className="mb-3 text-sm font-semibold text-ink/60">{className} · {instrument}</p>
      <div className="space-y-3">
        {slots.map((slot) => (
          <article key={slot.id} className="rounded-xl bg-cream/60 p-3 text-sm">
            <p className="font-bold text-leaf">{WEEKDAYS[slot.weekday - 1] ?? "Day"} · Period {slot.period_number}</p>
            <p className="mt-1 font-semibold text-ink">{slot.subject} · {timeLabel(slot.starts_at)}–{timeLabel(slot.ends_at)}</p>
            {(slot.instructor || slot.room) && <p className="mt-1 text-xs text-ink/55">{[slot.instructor, slot.room].filter(Boolean).join(" · ")}</p>}
          </article>
        ))}
      </div>
    </div>
  );
}
