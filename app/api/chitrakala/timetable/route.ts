import { NextRequest, NextResponse } from "next/server";
import { CHITRAKALA_CLASS_OPTIONS } from "@/lib/chitrakala-classes";
import { getRequestActor, type RequestActor } from "@/lib/auth/request-actor";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const CHITRAKALA_WING_ID = "bokakhat-chitrakala-bidyalay";

function canManage(actor: RequestActor): boolean {
  return actor.role === "superadmin"
    || (actor.role === "wing_admin" && actor.wing_id === CHITRAKALA_WING_ID);
}

async function authorize(request: NextRequest) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return { response: NextResponse.json({ error }, { status }), actor: null, service: null };
  if (!canManage(actor) && !(actor.role === "student" && actor.wing_id === CHITRAKALA_WING_ID)) {
    return {
      response: NextResponse.json({ error: "You cannot access the Chitrakala timetable." }, { status: 403 }),
      actor: null,
      service: null,
    };
  }
  const service = createSupabaseServiceClient();
  if (!service) {
    return {
      response: NextResponse.json({ error: "Chitrakala timetable is not configured." }, { status: 503 }),
      actor: null,
      service: null,
    };
  }
  return { response: null, actor, service };
}

const timetableColumns = "id, class_name, subject, weekday, period_number, starts_at, ends_at, instructor, room";

export async function GET(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service || !access.actor) return access.response;

  let className: string | null = null;
  if (access.actor.role === "student") {
    const { data: profile, error: profileError } = await access.service
      .from("profiles")
      .select("student_id")
      .eq("id", access.actor.id)
      .eq("role", "student")
      .maybeSingle();
    if (profileError) return NextResponse.json({ error: profileError.message }, { status: 500 });
    if (!profile?.student_id) {
      return NextResponse.json({ error: "Your student record is not linked to this account." }, { status: 403 });
    }

    const { data: student, error: studentError } = await access.service
      .from("students")
      .select("class_name, status")
      .eq("id", profile.student_id)
      .eq("user_id", access.actor.id)
      .eq("wing_id", CHITRAKALA_WING_ID)
      .maybeSingle();
    if (studentError) return NextResponse.json({ error: studentError.message }, { status: 500 });
    if (!student || student.status !== "active") {
      return NextResponse.json({ error: "An active Chitrakala student record was not found." }, { status: 403 });
    }
    className = student.class_name;
    if (!className) {
      return NextResponse.json({ className: null, slots: [] }, { headers: { "Cache-Control": "no-store" } });
    }
  }

  let query = access.service
    .from("chitrakala_timetable_slots")
    .select(timetableColumns)
    .eq("wing_id", CHITRAKALA_WING_ID)
    .order("weekday")
    .order("period_number");
  if (className) query = query.eq("class_name", className);

  const { data: slots, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ className, slots: slots ?? [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service || !access.actor) return access.response;
  if (!canManage(access.actor)) {
    return NextResponse.json({ error: "Only Chitrakala administrators can change the timetable." }, { status: 403 });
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
  const subject = typeof values.subject === "string" ? values.subject.trim() : "";
  const weekday = Number(values.weekday);
  const periodNumber = Number(values.periodNumber);
  const startsAt = typeof values.startsAt === "string" ? values.startsAt : "";
  const endsAt = typeof values.endsAt === "string" ? values.endsAt : "";
  const instructor = typeof values.instructor === "string" ? values.instructor.trim() : "";
  const room = typeof values.room === "string" ? values.room.trim() : "";
  const isTime = (time: string) => {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
    return Boolean(match);
  };

  if (
    !CHITRAKALA_CLASS_OPTIONS.includes(className)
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
    return NextResponse.json({ error: "Enter a valid class, subject, weekday, period, and time range." }, { status: 400 });
  }

  const { error } = await access.service
    .from("chitrakala_timetable_slots")
    .upsert({
      wing_id: CHITRAKALA_WING_ID,
      class_name: className,
      subject,
      weekday,
      period_number: periodNumber,
      starts_at: startsAt,
      ends_at: endsAt,
      instructor: instructor || null,
      room: room || null,
      created_by: access.actor.id,
      updated_at: new Date().toISOString(),
    }, { onConflict: "wing_id,class_name,weekday,period_number" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ message: "Chitrakala timetable period saved." });
}

export async function DELETE(request: NextRequest) {
  const access = await authorize(request);
  if (access.response || !access.service || !access.actor) return access.response;
  if (!canManage(access.actor)) {
    return NextResponse.json({ error: "Only Chitrakala administrators can change the timetable." }, { status: 403 });
  }

  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  if (!id) return NextResponse.json({ error: "Choose a timetable period to delete." }, { status: 400 });
  const { data, error } = await access.service
    .from("chitrakala_timetable_slots")
    .delete()
    .eq("id", id)
    .eq("wing_id", CHITRAKALA_WING_ID)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "That timetable period no longer exists." }, { status: 404 });
  return NextResponse.json({ message: "Timetable period removed." });
}
