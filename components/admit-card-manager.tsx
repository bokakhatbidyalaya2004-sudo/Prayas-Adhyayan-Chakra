"use client";

import Image from "next/image";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type Schedule = {
  id: string;
  school_id: string;
  exam_name: string;
  exam_start_date: string;
  exam_end_date: string;
  fee_cutoff_month: string;
  active: boolean;
};

type StudentProfile = {
  id: string;
  studentCode: string;
  fullName: string;
  phone: string;
  dateOfBirth: string;
  guardianName: string;
  guardianPhone: string;
  className: string;
  sectionName: string;
  rollNumber: string;
};
type RosterStudent = StudentProfile & {
  eligible: boolean;
  outstandingAmount: number;
};

type PrintResponse = {
  schedule: Schedule;
  school: { id: string; name: string };
  students: Array<{
    student: Omit<StudentProfile, "id">;
    photoUrl: string | null;
  }>;
  error?: string;
};

const EXAM_OPTIONS = [
  "1st Unit Test",
  "Half-Yearly Examination",
  "2nd Unit Test",
  "Annual Examination",
];
const MONTH_OPTIONS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const SCHOOL_LOGOS: Record<string, string> = {
  "bokakhat-jatiya-bidyalay": "/images/SCHOOLS/s1l.png",
  "mohuramukh-jatiya-bidyalay": "/images/SCHOOLS/s2l.jpg",
  "brahmaputra-jatiya-bidyalay": "/images/SCHOOLS/s3l.jpg",
};
const SCHOOL_SIGNATURES: Record<string, string> = {
  "bokakhat-jatiya-bidyalay": "/images/SCHOOLS/s1s.png",
  "mohuramukh-jatiya-bidyalay": "/images/SCHOOLS/s2s.png",
  "brahmaputra-jatiya-bidyalay": "/images/SCHOOLS/S3s.jpeg",
};

function formatFeeCutoff(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

function downloadPdf(bytes: Uint8Array, fileName: string) {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const blob = new Blob([buffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AdmitCardManager({ schools }: { schools: Array<{ id: string; name: string }> }) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [previewExam, setPreviewExam] = useState("");
  const [previewStartDate, setPreviewStartDate] = useState("");
  const [previewEndDate, setPreviewEndDate] = useState("");
  const [previewFeeMonth, setPreviewFeeMonth] = useState("");
  const [selectedScheduleId, setSelectedScheduleId] = useState("");
  const [rosterStudents, setRosterStudents] = useState<RosterStudent[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [classFilter, setClassFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [rollFilter, setRollFilter] = useState("");
  const [searchPerformed, setSearchPerformed] = useState(false);
  const [rosterBusy, setRosterBusy] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [rosterMessage, setRosterMessage] = useState("");
  const [rosterSuccess, setRosterSuccess] = useState("");
  const school = schools[0];
  const schoolLogo = school ? SCHOOL_LOGOS[school.id] ?? "/images/Prayas/SCHOOLLOGO.png" : "/images/Prayas/SCHOOLLOGO.png";
  const schoolSignature = school ? SCHOOL_SIGNATURES[school.id] : undefined;
  const availableClasses = [...new Set(rosterStudents.map((student) => student.className))]
    .sort((left, right) => left.localeCompare(right));
  const availableSections = [...new Set(rosterStudents
    .filter((student) => student.className === classFilter)
    .map((student) => student.sectionName))]
    .sort((left, right) => left.localeCompare(right));
  const matchingStudent = searchPerformed
    ? rosterStudents.find((student) => (
      student.className === classFilter
      && student.sectionName === sectionFilter
      && student.rollNumber.trim().toLocaleLowerCase() === rollFilter.trim().toLocaleLowerCase()
    ))
    : undefined;

  function formatPreviewDate(value: string): string {
    if (!value) return "";
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  }

  async function getAuthorizationHeader(): Promise<string> {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) throw new Error("Sign-in is not configured.");
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) throw new Error(error?.message ?? "Sign in again to manage exam schedules.");
    return `Bearer ${data.session.access_token}`;
  }

  const loadSchedules = useCallback(async (preserveMessage = false) => {
    setBusy(true);
    if (!preserveMessage) setMessage("");
    try {
      const authorization = await getAuthorizationHeader();
      const response = await fetch("/api/school-admit-card", {
        headers: { Authorization: authorization },
        cache: "no-store",
      });
      const result = await response.json() as { schedules?: Schedule[]; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Exam schedules could not be loaded.");
      setSchedules(result.schedules ?? []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Exam schedules could not be loaded.");
    } finally {
      setBusy(false);
    }
  }, []);

  async function loadStudentRoster(scheduleId: string) {
    setRosterBusy(true);
    setRosterMessage("");
    setRosterSuccess("");
    setRosterStudents([]);
    setSelectedStudentIds([]);
    setClassFilter("");
    setSectionFilter("");
    setRollFilter("");
    setSearchPerformed(false);
    try {
      const authorization = await getAuthorizationHeader();
      const response = await fetch(`/api/school-admit-card?scheduleId=${encodeURIComponent(scheduleId)}`, {
        headers: { Authorization: authorization },
        cache: "no-store",
      });
      const result = await response.json() as { students?: RosterStudent[]; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Student roster could not be loaded.");
      setRosterStudents(result.students ?? []);
    } catch (error) {
      setRosterMessage(error instanceof Error ? error.message : "Student roster could not be loaded.");
    } finally {
      setRosterBusy(false);
    }
  }

  useEffect(() => {
    void loadSchedules();
  }, [loadSchedules]);

  async function saveSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setMessage("");
    try {
      const authorization = await getAuthorizationHeader();
      const response = await fetch("/api/school-admit-card", {
        method: "POST",
        headers: {
          Authorization: authorization,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          schoolId: form.get("school_id"),
          examName: form.get("exam_name"),
          examStartDate: form.get("exam_start_date"),
          examEndDate: form.get("exam_end_date"),
          feeCutoffMonth: form.get("fee_cutoff_month"),
        }),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error ?? "The exam schedule could not be saved.");
      setMessage(result.message ?? "Exam schedule saved.");
      formElement.reset();
      setPreviewExam("");
      setPreviewStartDate("");
      setPreviewEndDate("");
      setPreviewFeeMonth("");
      await loadSchedules(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The exam schedule could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function printSelectedStudents() {
    if (!selectedScheduleId || !selectedStudentIds.length) return;
    setPrinting(true);
    setRosterMessage("");
    setRosterSuccess("");
    try {
      const authorization = await getAuthorizationHeader();
      const response = await fetch("/api/school-admit-card", {
        method: "POST",
        headers: {
          Authorization: authorization,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "print",
          scheduleId: selectedScheduleId,
          studentIds: selectedStudentIds,
        }),
      });
      const result = await response.json() as PrintResponse;
      if (response.status === 409) {
        await loadStudentRoster(selectedScheduleId);
        return;
      }
      if (!response.ok) throw new Error(result.error ?? "Admit cards could not be prepared.");

      const { createSelectedAdmitCardsPdf } = await import("@/lib/admit-card-pdf");
      const bytes = await createSelectedAdmitCardsPdf({
        examName: result.schedule.exam_name,
        examStartDate: result.schedule.exam_start_date,
        examEndDate: result.schedule.exam_end_date,
        feeCutoffMonth: result.schedule.fee_cutoff_month,
        schoolName: result.school.name,
        schoolLogoUrl: SCHOOL_LOGOS[result.school.id] ?? "/images/Prayas/SCHOOLLOGO.png",
        signatureUrl: SCHOOL_SIGNATURES[result.school.id],
      }, result.students);
      downloadPdf(bytes, `Admit-Cards-${result.schedule.exam_name.replace(/[^a-zA-Z0-9_-]/g, "-")}.pdf`);
      setRosterSuccess("Print-ready PDF downloaded. Open it to print the admit cards.");
    } catch (error) {
      setRosterMessage(error instanceof Error ? error.message : "Admit cards could not be prepared.");
    } finally {
      setPrinting(false);
    }
  }

  const previewCard = (copy: number) => (
    <article key={copy} className="flex min-h-0 flex-1 flex-col px-4 py-3 sm:px-5 sm:py-4">
      <header className="grid grid-cols-[32px_minmax(0,1fr)_32px] items-center gap-2 border-b border-leaf pb-2 sm:grid-cols-[40px_minmax(0,1fr)_40px]">
        <Image src="/images/Prayas/logo.jpg" alt="Prayas Adhyayan Chakra logo" width={42} height={42} className="h-7 w-7 object-contain sm:h-9 sm:w-9" />
        <div className="min-w-0 flex-1 text-center">
          <p className="text-[6px] font-bold tracking-wider text-leaf sm:text-[8px]">PRAYAS ADHYAYAN CHAKRA</p>
          <p className="truncate text-[8px] font-bold text-ink sm:text-[11px]">{school?.name ?? "School name"}</p>
          <p className="text-[7px] font-bold uppercase text-red-700 sm:text-[9px]">Admit card · {previewExam || "Examination"}</p>
        </div>
        <Image src={schoolLogo} alt={`${school?.name ?? "School"} logo`} width={42} height={42} className="h-7 w-7 object-contain sm:h-9 sm:w-9" />
      </header>

      <div className="mt-2 grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[60px_minmax(0,1fr)] sm:gap-3">
        <div className="flex aspect-[4/5] items-center justify-center border border-ink/30 bg-[#f7f9f7] text-center text-[6px] font-semibold text-ink/45 sm:text-[8px]">
          Student<br />photo
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-1">
          {[
            ["Student name", "Student full name"],
            ["Student ID", "PAC-BJB-0001"],
            ["Class / section", "Class V / A"],
            ["Roll number", "01"],
            ["Date of birth", "DD / MM / YYYY"],
            ["Student phone", "10-digit number"],
            ["Guardian", "Guardian name"],
            ["Guardian phone", "10-digit number"],
          ].map(([label, sample]) => (
            <div key={label} className="min-w-0 border border-ink/10 px-1 py-1 text-[6px] sm:text-[8px]">
              <span className="block truncate font-semibold text-ink/60">{label}</span>
              <span className="block truncate font-medium text-ink">{sample}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-2 grid grid-cols-2 border border-ink/10 text-[6px] sm:text-[8px]">
        <p className="border-r border-ink/10 bg-[#f7f9f7] px-2 py-1.5">
          <span className="font-semibold text-ink/60">Exam dates</span><br />
          <span className="font-semibold text-ink">{previewStartDate ? formatPreviewDate(previewStartDate) : "Start date"} – {previewEndDate ? formatPreviewDate(previewEndDate) : "End date"}</span>
        </p>
        <p className="px-2 py-1.5">
          <span className="font-semibold text-ink/60">Fees paid through</span><br />
          <span className="font-semibold text-ink">{previewFeeMonth ? `${MONTH_OPTIONS[Number(previewFeeMonth) - 1]}${previewStartDate ? ` ${previewStartDate.slice(0, 4)}` : ""}` : "Selected month"}</span>
        </p>
      </div>

      <div className="mt-2 flex justify-end">
        <div className="w-24 text-center sm:w-32">
          {schoolSignature ? (
            <div className="border-b border-ink/50">
              <Image src={schoolSignature} alt={`${school?.name ?? "School"} signature`} width={128} height={44} className="mx-auto h-7 w-24 object-contain sm:h-8 sm:w-28" />
            </div>
          ) : (
            <div className="h-7 border-b border-ink/50 sm:h-8" />
          )}
          <p className="mt-1 text-[6px] font-semibold text-ink sm:text-[8px]">Head of Institution · Signature</p>
        </div>
      </div>
      <p className="mt-1 text-[6px] text-ink/45 sm:text-[7px]">Carry this admit card to the examination.</p>
    </article>
  );

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="rounded-2xl border border-ink/10 bg-white p-5 shadow-card">
        <h2 className="text-lg font-bold text-ink">Set examination dates</h2>
        <p className="mt-1 text-sm text-ink/55">Configure an exam, examination dates, and fee cutoff month.</p>
        <form onSubmit={saveSchedule} className="mt-5 grid gap-3 sm:grid-cols-2">
          {schools.length > 1 && (
            <label className="text-sm font-semibold text-ink">
              School
              <select name="school_id" required className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5">
                <option value="">Select school</option>
                {schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
              </select>
            </label>
          )}
          <label className="text-sm font-semibold text-ink sm:col-span-2">
            Examination
            <select name="exam_name" required value={previewExam} onChange={(event) => setPreviewExam(event.target.value)} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5">
              <option value="">Select examination</option>
              {EXAM_OPTIONS.map((exam) => <option key={exam} value={exam}>{exam}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-ink">
            Start date
            <input name="exam_start_date" type="date" required onChange={(event) => setPreviewStartDate(event.target.value)} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5" />
          </label>
          <label className="text-sm font-semibold text-ink">
            End date
            <input name="exam_end_date" type="date" required onChange={(event) => setPreviewEndDate(event.target.value)} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5" />
          </label>
          <label className="text-sm font-semibold text-ink sm:col-span-2">
            Fees paid through month
            <select name="fee_cutoff_month" required value={previewFeeMonth} onChange={(event) => setPreviewFeeMonth(event.target.value)} className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5">
              <option value="">Select month</option>
              {MONTH_OPTIONS.map((month, index) => (
                <option key={month} value={String(index + 1).padStart(2, "0")}>{month}</option>
              ))}
            </select>
            <span className="mt-1 block text-xs font-normal text-ink/55">Students must have no outstanding recorded fees due by month-end. The year follows the exam start date.</span>
          </label>
          <button disabled={busy} className="rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white sm:col-span-2 disabled:opacity-50">
            {busy ? "Saving..." : "Save exam schedule"}
          </button>
        </form>
        {message && <p className="mt-4 text-sm font-semibold text-ink/70">{message}</p>}
      </section>

      <section className="rounded-2xl border border-ink/10 bg-white p-5 shadow-card">
        <h2 className="text-lg font-bold text-ink">Exam schedules</h2>
        {schedules.length ? (
          <div className="mt-4 space-y-3">
            {schedules.map((schedule) => (
              <article key={schedule.id} className="rounded-xl border border-ink/10 p-4">
                <p className="font-bold text-ink">{schedule.exam_name}</p>
                <p className="mt-1 text-sm text-ink/60">{schedule.exam_start_date} to {schedule.exam_end_date}</p>
                <p className="mt-1 text-xs text-ink/55">Fee cutoff: {formatFeeCutoff(schedule.fee_cutoff_month)}</p>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-ink/55">No exam schedules have been created.</p>
        )}
      </section>

      <section className="rounded-2xl border border-ink/10 bg-white p-5 shadow-card xl:col-span-2">
        <h2 className="text-lg font-bold text-ink">Select students to print admit cards</h2>
        <p className="mt-1 text-sm text-ink/55">Active students are shown with their fee eligibility. Ineligible students cannot be selected for printing.</p>
        <label className="mt-4 block max-w-xl text-sm font-semibold text-ink">
          Exam schedule
          <select
            value={selectedScheduleId}
            onChange={(event) => {
              const scheduleId = event.target.value;
              setSelectedScheduleId(scheduleId);
              if (scheduleId) void loadStudentRoster(scheduleId);
              else {
                setRosterStudents([]);
                setSelectedStudentIds([]);
                setClassFilter("");
                setSectionFilter("");
                setRollFilter("");
                setSearchPerformed(false);
                setRosterMessage("");
                setRosterSuccess("");
              }
            }}
            disabled={rosterBusy || printing}
            className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 disabled:opacity-50"
          >
            <option value="">Select an exam</option>
            {schedules.filter((schedule) => schedule.active).map((schedule) => (
              <option key={schedule.id} value={schedule.id}>
                {schedule.exam_name} · {formatFeeCutoff(schedule.fee_cutoff_month)}
              </option>
            ))}
          </select>
        </label>

        {rosterBusy ? (
          <p className="mt-4 text-sm text-ink/55">Checking fee eligibility...</p>
        ) : selectedScheduleId ? (
          rosterStudents.length ? (
            <div className="mt-4">
              <form
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
                onSubmit={(event) => {
                  event.preventDefault();
                  setSearchPerformed(true);
                }}
              >
                <label className="text-sm font-semibold text-ink">
                  Class
                  <select
                    value={classFilter}
                    onChange={(event) => {
                      setClassFilter(event.target.value);
                      setSectionFilter("");
                      setRollFilter("");
                      setSearchPerformed(false);
                    }}
                    required
                    disabled={printing}
                    className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 disabled:opacity-50"
                  >
                    <option value="">Select class</option>
                    {availableClasses.map((className) => <option key={className} value={className}>{className}</option>)}
                  </select>
                </label>
                <label className="text-sm font-semibold text-ink">
                  Section
                  <select
                    value={sectionFilter}
                    onChange={(event) => {
                      setSectionFilter(event.target.value);
                      setRollFilter("");
                      setSearchPerformed(false);
                    }}
                    required
                    disabled={!classFilter || printing}
                    className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 disabled:opacity-50"
                  >
                    <option value="">Select section</option>
                    {availableSections.map((sectionName) => <option key={sectionName} value={sectionName}>{sectionName}</option>)}
                  </select>
                </label>
                <label className="text-sm font-semibold text-ink">
                  Roll number
                  <input
                    type="text"
                    value={rollFilter}
                    onChange={(event) => {
                      setRollFilter(event.target.value);
                      setSearchPerformed(false);
                    }}
                    required
                    disabled={!sectionFilter || printing}
                    className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2.5 disabled:opacity-50"
                    placeholder="Enter roll number"
                  />
                </label>
                <button
                  type="submit"
                  disabled={!classFilter || !sectionFilter || !rollFilter.trim() || printing}
                  className="self-end rounded-full border border-leaf px-5 py-3 text-sm font-bold text-leaf disabled:opacity-50"
                >
                  Find student
                </button>
              </form>

              {searchPerformed && matchingStudent ? (
                <div className="mt-4 rounded-xl border border-ink/10 bg-[#f7f9f7] p-4">
                  <label className={`flex items-start gap-3 ${matchingStudent.eligible ? "cursor-pointer" : "cursor-not-allowed"}`}>
                    <input
                      type="checkbox"
                      checked={selectedStudentIds.includes(matchingStudent.id)}
                      onChange={() => setSelectedStudentIds((current) => current.includes(matchingStudent.id)
                        ? current.filter((id) => id !== matchingStudent.id)
                        : current.length < 2 ? [...current, matchingStudent.id] : current)}
                      disabled={!matchingStudent.eligible || printing || (
                        !selectedStudentIds.includes(matchingStudent.id) && selectedStudentIds.length >= 2
                      )}
                      className="mt-1 h-4 w-4 accent-leaf"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-ink">{matchingStudent.fullName}</span>
                        <span className={`inline-flex items-center gap-1 text-xs font-bold ${matchingStudent.eligible ? "text-green-700" : "text-red-700"}`}>
                          {matchingStudent.eligible
                            ? <CheckCircle2 size={16} aria-hidden="true" />
                            : <XCircle size={16} aria-hidden="true" />}
                          {matchingStudent.eligible ? "Eligible" : "Ineligible"}
                        </span>
                      </span>
                      <span className="mt-1 block text-xs text-ink/55">
                        {matchingStudent.studentCode} · Class {matchingStudent.className} / {matchingStudent.sectionName} · Roll {matchingStudent.rollNumber}
                      </span>
                      {!matchingStudent.eligible && matchingStudent.outstandingAmount > 0 && (
                        <span className="mt-1 block text-xs text-red-700">
                          Outstanding through cutoff: ₹{matchingStudent.outstandingAmount.toFixed(2)}
                        </span>
                      )}
                    </span>
                  </label>
                </div>
              ) : searchPerformed ? (
                <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-800">
                  No student was found with those class, section, and roll details.
                </p>
              ) : (
                <p className="mt-4 text-sm text-ink/55">Choose a class and section, enter the roll number, then find the student.</p>
              )}

              {selectedStudentIds.length > 0 && (
                <div className="mt-4 rounded-xl border border-ink/10 p-4">
                  <p className="text-sm font-semibold text-ink">Selected students ({selectedStudentIds.length}/2)</p>
                  <div className="mt-2 space-y-2">
                    {selectedStudentIds.map((studentId) => {
                      const student = rosterStudents.find((item) => item.id === studentId);
                      if (!student) return null;
                      return (
                        <div key={student.id} className="flex items-center justify-between gap-3 text-sm">
                          <span className="min-w-0 truncate text-ink">
                            {student.fullName} · {student.className}/{student.sectionName} · Roll {student.rollNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedStudentIds((current) => current.filter((id) => id !== student.id))}
                            disabled={printing}
                            className="shrink-0 text-xs font-bold text-red-700 underline underline-offset-2 disabled:opacity-50"
                          >
                            Remove
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void printSelectedStudents()}
                  disabled={!selectedStudentIds.length || printing}
                  className="rounded-full bg-leaf px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
                >
                  {printing
                    ? "Preparing PDF..."
                    : `Print ${selectedStudentIds.length} selected admit card${selectedStudentIds.length === 1 ? "" : "s"}`}
                </button>
                {selectedStudentIds.length > 0 && (
                  <span className="text-xs text-ink/55">
                    {selectedStudentIds.length === 1
                      ? "The PDF will contain one admit card."
                      : "Both students will be placed on one A4 sheet."}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-ink/55">No active students were found in this school.</p>
          )
        ) : (
          <p className="mt-4 text-sm text-ink/55">Select an exam to check eligible students.</p>
        )}
        {rosterMessage && <p className="mt-4 text-sm font-semibold text-red-700">{rosterMessage}</p>}
        {rosterSuccess && <p className="mt-4 text-sm font-semibold text-green-700">{rosterSuccess}</p>}
      </section>

      <section className="rounded-2xl border border-ink/10 bg-white p-5 shadow-card xl:col-span-2">
        <h2 className="text-lg font-bold text-ink">Admit card template preview</h2>
        <p className="mt-1 text-sm text-ink/55">Two half-page cards fit on each A4 sheet; bulk printing places two selected students on each sheet.</p>
        <div className="mx-auto mt-5 flex aspect-[0.707] w-full max-w-[520px] flex-col border border-ink/15 bg-white shadow-lg">
          {previewCard(1)}
          <div className="border-t border-dashed border-ink/50 px-3 py-0.5 text-center text-[6px] text-ink/45">CUT HERE</div>
          {previewCard(2)}
        </div>
      </section>
    </div>
  );
}
