import { NextRequest, NextResponse } from "next/server";
import { getRequestActor, type RequestActor } from "@/lib/auth/request-actor";
import { SANGEET_CLASS_OPTIONS, SANGEET_INSTRUMENT_OPTIONS } from "@/lib/sangeet-classes";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const SANGEET_WING_ID = "sangeet-kala-academy";
const TIMETABLE_COLUMNS = "id, class_name, instrument, subject, weekday, period_number, starts_at, ends_at, instructor, room";

function canManage(actor: RequestActor): boolean {
  return actor.role === "superadmin"
    || (actor.role === "wing_admin" && actor.wing_id === SANGEET_WING_ID);
}

async function authorize(request: NextRequest) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return { response: NextResponse.json({ error }, { status }), actor: null, service: null };
  if (!canManage(actor) && !(actor.role === "student" && actor.wing_id === SANGEET_WING_ID)) {
    return {
      response: NextResponse.json({ error: "You cannot access the Sangeet timetable." }, { status: 403 }),
      actor: null,
      service: null,
    };
  }
  const service = createSupabaseServiceClient();
  if (!service) {
    return {
      response: NextResponse.json({ error: "Sangeet timetable is not configured." }, { status: 503 }),
      actor: null,
      service: null,
    };
  }
  return { response: null, actor, service };
}

export async function GET(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service || !access.actor) return access.response;

  let className: string | null = null;
  let instrument: string | null = null;
  if (access.actor.role === "student") {
    const { data: student, error } = await access.service
      .from("students")
      .select("class_name, instrument, status")
      .eq("user_id", access.actor.id)
      .eq("wing_id", SANGEET_WING_ID)
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!student || student.status !== "active") {
      return NextResponse.json({ error: "An active Sangeet student record was not found." }, { status: 403 });
    }
    className = student.class_name;
    instrument = student.instrument;
    if (!className || !instrument) {
      return NextResponse.json({ className, instrument, slots: [] }, { headers: { "Cache-Control": "no-store" } });
    }
  }

  let query = access.service
    .from("sangeet_timetable_slots")
    .select(TIMETABLE_COLUMNS)
    .eq("wing_id", SANGEET_WING_ID)
    .order("weekday")
    .order("period_number");
  if (className) query = query.eq("class_name", className);
  if (instrument) query = query.eq("instrument", instrument);

  const { data: slots, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ className, instrument, slots: slots ?? [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service || !access.actor) return access.response;
  if (!canManage(access.actor)) {
    return NextResponse.json({ error: "Only Sangeet administrators can change the timetable." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid timetable entry." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid timetable entry." }, { status: 400 });
  }

  const values = body as Record<string, unknown>;
  const className = typeof values.className === "string" ? values.className : "";
  const instrument = typeof values.instrument === "string" ? values.instrument : "";
  const subject = typeof values.subject === "string" ? values.subject.trim() : "";
  const weekday = Number(values.weekday);
  const periodNumber = Number(values.periodNumber);
  const startsAt = typeof values.startsAt === "string" ? values.startsAt : "";
  const endsAt = typeof values.endsAt === "string" ? values.endsAt : "";
  const instructor = typeof values.instructor === "string" ? values.instructor.trim() : "";
  const room = typeof values.room === "string" ? values.room.trim() : "";
  const isTime = (time: string) => /^([01]\d|2[0-3]):([0-5]\d)$/.test(time);

  if (
    !SANGEET_CLASS_OPTIONS.includes(className)
    || !SANGEET_INSTRUMENT_OPTIONS.includes(instrument)
    || subject.length < 2
    || subject.length > 120
    || !Number.isInteger(weekday)
    || weekday < 1
    || weekday > 7
    || !Number.isInteger(periodNumber)
    || periodNumber < 1
    || periodNumber > 20
    || !isTime(startsAt)
    || !isTime(endsAt)
    || startsAt >= endsAt
    || instructor.length > 120
    || room.length > 80
  ) {
    return NextResponse.json({ error: "Enter a valid course, instrument, activity, weekday, period, and time range." }, { status: 400 });
  }

  const { error } = await access.service
    .from("sangeet_timetable_slots")
    .upsert({
      wing_id: SANGEET_WING_ID,
      class_name: className,
      instrument,
      subject,
      weekday,
      period_number: periodNumber,
      starts_at: startsAt,
      ends_at: endsAt,
      instructor: instructor || null,
      room: room || null,
      created_by: access.actor.id,
      updated_at: new Date().toISOString(),
    }, { onConflict: "wing_id,class_name,instrument,weekday,period_number" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ message: "Sangeet timetable period saved." });
}

export async function DELETE(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service || !access.actor) return access.response;
  if (!canManage(access.actor)) {
    return NextResponse.json({ error: "Only Sangeet administrators can change the timetable." }, { status: 403 });
  }

  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  if (!id) return NextResponse.json({ error: "Choose a timetable period to delete." }, { status: 400 });
  const { data, error } = await access.service
    .from("sangeet_timetable_slots")
    .delete()
    .eq("id", id)
    .eq("wing_id", SANGEET_WING_ID)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "That timetable period no longer exists." }, { status: 404 });
  return NextResponse.json({ message: "Sangeet timetable period removed." });
}
