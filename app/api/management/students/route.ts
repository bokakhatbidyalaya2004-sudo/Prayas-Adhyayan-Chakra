import { NextRequest, NextResponse } from "next/server";
import { getRequestActor } from "@/lib/auth/request-actor";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export async function PATCH(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (!["superadmin", "school_admin"].includes(actor.role)) {
    return NextResponse.json({ error: "Only school administrators can edit student records." }, { status: 403 });
  }

  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Student management is not configured." }, { status: 503 });

  let body: {
    studentId?: string;
    fullName?: string;
    phone?: string;
    guardianName?: string;
    guardianPhone?: string;
    dateOfBirth?: string;
    classSectionId?: string;
    rollNumber?: string;
    fatherName?: string;
    motherName?: string;
    gender?: string;
    casteCategory?: string;
    email?: string;
    address?: string;
    pinCode?: string;
    transportRequired?: boolean;
    hostelRequired?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (
    !body.studentId
    || !body.fullName?.trim()
    || !body.phone?.trim()
    || !body.guardianName?.trim()
    || !body.guardianPhone?.trim()
    || !body.dateOfBirth
    || !/^\d{4}-\d{2}-\d{2}$/.test(body.dateOfBirth)
    || !body.classSectionId
    || !body.rollNumber?.trim()
    || typeof body.transportRequired !== "boolean"
    || typeof body.hostelRequired !== "boolean"
  ) {
    return NextResponse.json({ error: "Enter the required student, guardian, class, and roll details." }, { status: 400 });
  }
  if (body.fullName.trim().length > 160 || body.phone.trim().length > 32
    || body.guardianName.trim().length > 160 || body.guardianPhone.trim().length > 32
    || body.rollNumber.trim().length > 30 || (body.pinCode?.trim().length ?? 0) > 12
    || (body.email?.trim().length ?? 0) > 254 || (body.address?.trim().length ?? 0) > 1000) {
    return NextResponse.json({ error: "One or more student details exceed the allowed length." }, { status: 400 });
  }

  let studentQuery = service.from("students")
    .select("id, school_id, admission_id")
    .eq("id", body.studentId);
  if (actor.role === "school_admin") {
    if (!actor.school_id) return NextResponse.json({ error: "Your account has no assigned school." }, { status: 403 });
    studentQuery = studentQuery.eq("school_id", actor.school_id);
  }
  const { data: student, error: studentLookupError } = await studentQuery.maybeSingle();
  if (studentLookupError) return NextResponse.json({ error: studentLookupError.message }, { status: 500 });
  if (!student) return NextResponse.json({ error: "Student not found in your school." }, { status: 404 });

  const { data: section, error: sectionError } = await service.from("class_sections")
    .select("id")
    .eq("id", body.classSectionId)
    .eq("school_id", student.school_id)
    .maybeSingle();
  if (sectionError) return NextResponse.json({ error: sectionError.message }, { status: 500 });
  if (!section) return NextResponse.json({ error: "Choose a class section in this student's school." }, { status: 400 });

  const studentUpdate = await service.from("students").update({
    full_name: body.fullName.trim(),
    phone: body.phone.trim(),
    guardian_name: body.guardianName.trim(),
    guardian_phone: body.guardianPhone.trim(),
    date_of_birth: body.dateOfBirth,
    class_section_id: body.classSectionId,
    roll_number: body.rollNumber.trim(),
  }).eq("id", student.id);
  if (studentUpdate.error) {
    const statusCode = studentUpdate.error.code === "23505" ? 409 : 500;
    return NextResponse.json({ error: studentUpdate.error.message }, { status: statusCode });
  }

  if (student.admission_id) {
    const admissionUpdate = await service.from("admissions").update({
      applicant_name: body.fullName.trim(),
      phone: body.phone.trim(),
      guardian_name: body.guardianName.trim(),
      guardian_phone: body.guardianPhone.trim(),
      date_of_birth: body.dateOfBirth,
      father_name: body.fatherName?.trim() || null,
      mother_name: body.motherName?.trim() || null,
      gender: body.gender?.trim() || null,
      caste_category: body.casteCategory?.trim() || null,
      email: body.email?.trim() || null,
      address: body.address?.trim() || null,
      pin_code: body.pinCode?.trim() || null,
      transport_required: body.transportRequired,
      hostel_required: body.hostelRequired,
    }).eq("id", student.admission_id).eq("school_id", student.school_id);
    if (admissionUpdate.error) {
      return NextResponse.json({
        error: `Student details were saved, but the linked application details could not be updated: ${admissionUpdate.error.message}`,
      }, { status: 500 });
    }
  }

  return NextResponse.json({ message: "Student record updated." });
}
