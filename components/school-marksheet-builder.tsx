"use client";

import Image from "next/image";
import { useState } from "react";
import { FileSpreadsheet, Printer } from "lucide-react";

type MarksheetStudent = {
  id: string;
  studentCode: string;
  fullName: string;
  dateOfBirth: string;
  guardianName: string;
  classSectionId: string;
  rollNumber: string;
};

type MarksheetSection = {
  id: string;
  className: string;
  sectionName: string;
};

type MarksheetSubject = {
  id: string;
  name: string;
  classSectionId: string;
};

const EXAMS = [
  { id: "unit1", name: "1st Unit Test", weight: 15, maximum: 50 },
  { id: "halfYearly", name: "Half-Yearly", weight: 20, maximum: 100 },
  { id: "unit2", name: "2nd Unit Test", weight: 15, maximum: 50 },
  { id: "annual", name: "Annual", weight: 50, maximum: 100 },
] as const;

type ExamKey = (typeof EXAMS)[number]["id"];
type MarkRow = {
  id: number;
  name: string;
  marks: Record<ExamKey, string>;
};

function blankRow(id: number, name: string): MarkRow {
  return { id, name, marks: { unit1: "", halfYearly: "", unit2: "", annual: "" } };
}

function formatDate(date: string): string {
  if (!date) return "—";
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function today(): string {
  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

function academicYear(): string {
  const now = new Date();
  const startYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

function validMark(value: string, maximum: number): boolean {
  if (!value.trim()) return false;
  const mark = Number(value);
  return Number.isFinite(mark) && mark >= 0 && mark <= maximum;
}

function markError(value: string, maximum: number): boolean {
  if (!value.trim()) return false;
  const mark = Number(value);
  return !Number.isFinite(mark) || mark < 0 || mark > maximum;
}

export function SchoolMarksheetBuilder({
  schoolName,
  schoolLogo,
  sections,
  students,
  subjects,
}: {
  schoolName: string;
  schoolLogo?: string;
  sections: MarksheetSection[];
  students: MarksheetStudent[];
  subjects: MarksheetSubject[];
}) {
  const [className, setClassName] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [studentLoaded, setStudentLoaded] = useState(false);
  const [loadedStudent, setLoadedStudent] = useState<MarksheetStudent | null>(null);
  const [manualStudentName, setManualStudentName] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [year, setYear] = useState(academicYear);
  const [resultDate, setResultDate] = useState(today);
  const [rows, setRows] = useState<MarkRow[]>([]);

  const classes = Array.from(new Set(sections.map((section) => section.className)))
    .filter(Boolean)
    .sort((left, right) => left.localeCompare(right));
  const availableSections = sections.filter((section) => section.className === className);
  const selectedSection = sections.find((section) => section.id === sectionId);
  const displayName = loadedStudent?.fullName ?? manualStudentName.trim();
  const sectionLabel = selectedSection
    ? `${selectedSection.className}${selectedSection.sectionName ? ` · ${selectedSection.sectionName}` : ""}`
    : "—";

  function subjectsForClass(selectedClass: string): MarksheetSubject[] {
    const sectionIds = new Set(
      sections.filter((section) => section.className === selectedClass).map((section) => section.id),
    );
    const uniqueSubjects = new Map<string, MarksheetSubject>();
    for (const subject of subjects) {
      const name = subject.name.trim();
      const key = name.toLocaleLowerCase();
      if (sectionIds.has(subject.classSectionId) && name && !uniqueSubjects.has(key)) {
        uniqueSubjects.set(key, { ...subject, name });
      }
    }
    return Array.from(uniqueSubjects.values());
  }

  function clearLoadedStudent() {
    setStudentLoaded(false);
    setLoadedStudent(null);
    setManualStudentName("");
    setRows([]);
    setStatusMessage("");
  }

  function loadStudent() {
    if (!className || !sectionId || !rollNumber.trim()) {
      setStatusMessage("Select a class and section, then enter the student's roll number.");
      return;
    }
    const match = students.find((student) => (
      student.classSectionId === sectionId
      && student.rollNumber.trim().toLocaleLowerCase() === rollNumber.trim().toLocaleLowerCase()
    ));
    setLoadedStudent(match ?? null);
    setStudentLoaded(true);
    setRows(subjectsForClass(className).map((subject, index) => blankRow(index + 1, subject.name)));
    setStatusMessage(match
      ? `Student record loaded: ${match.fullName}.`
      : "No student matched this roll number. Enter the student's name below to continue.");
  }

  function updateMark(rowId: number, examId: ExamKey, value: string) {
    setRows((current) => current.map((row) => row.id === rowId
      ? { ...row, marks: { ...row.marks, [examId]: value } }
      : row));
  }

  function subjectPercentage(row: MarkRow): number | null {
    const complete = row.name.trim() !== ""
      && EXAMS.every((exam) => validMark(row.marks[exam.id], exam.maximum));
    if (!complete) return null;
    return EXAMS.reduce((total, exam) => (
      total + (Number(row.marks[exam.id]) / exam.maximum) * exam.weight
    ), 0);
  }

  const subjectPercentages = rows.map(subjectPercentage);
  const allSubjectsComplete = rows.length > 0 && subjectPercentages.every((result) => result !== null);
  const finalPercentage = allSubjectsComplete
    ? subjectPercentages.reduce<number>((total, result) => total + (result ?? 0), 0) / rows.length
    : null;
  const canPrint = studentLoaded && Boolean(displayName) && rows.length > 0;

  return (
    <section className="space-y-5" aria-labelledby="marksheet-builder-title">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[#f1dfe2] bg-white p-5 shadow-sm">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-red-600">
            <FileSpreadsheet size={16} aria-hidden="true" /> School records
          </p>
          <h2 id="marksheet-builder-title" className="mt-2 text-2xl font-bold text-[#171717]">Marksheets</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#6b7280]">
            Select a class, section, and roll number to enter marks for all four tests.
          </p>
          <p className="mt-1 text-xs text-[#6b7280]">
            Subjects saved in the Subjects section load automatically for this class.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          disabled={!canPrint}
          className="marksheet-no-print inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Printer size={16} aria-hidden="true" /> Print marksheet
        </button>
      </div>

      <div className="marksheet-no-print rounded-2xl border border-[#f1dfe2] bg-white p-5 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
          <label className="block text-xs font-semibold text-[#4b5563]">
            Class
            <select
              value={className}
              onChange={(event) => {
                clearLoadedStudent();
                setClassName(event.target.value);
                setSectionId("");
                setRollNumber("");
              }}
              className="mt-1.5 w-full rounded-lg border border-[#e5d9db] bg-white px-3 py-2.5 text-sm font-normal text-[#171717]"
            >
              <option value="">Select class</option>
              {classes.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-[#4b5563]">
            Section
            <select
              value={sectionId}
              disabled={!className}
              onChange={(event) => {
                clearLoadedStudent();
                setSectionId(event.target.value);
                setRollNumber("");
              }}
              className="mt-1.5 w-full rounded-lg border border-[#e5d9db] bg-white px-3 py-2.5 text-sm font-normal text-[#171717] disabled:bg-gray-50"
            >
              <option value="">Select section</option>
              {availableSections.map((section) => (
                <option key={section.id} value={section.id}>{section.sectionName}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-[#4b5563]">
            Roll number
            <input
              value={rollNumber}
              disabled={!sectionId}
              onChange={(event) => {
                clearLoadedStudent();
                setRollNumber(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  loadStudent();
                }
              }}
              placeholder="Enter roll number"
              className="mt-1.5 w-full rounded-lg border border-[#e5d9db] px-3 py-2.5 text-sm font-normal text-[#171717] disabled:bg-gray-50"
            />
          </label>
          <button
            type="button"
            onClick={loadStudent}
            className="self-end rounded-xl bg-[#171717] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#3f3f46]"
          >
            Load student
          </button>
        </div>
        {statusMessage && (
          <p role="status" className="mt-3 rounded-lg bg-[#fff7f8] px-3 py-2 text-sm text-[#7f1d2d]">
            {statusMessage}
          </p>
        )}
        <p className="mt-3 text-xs leading-5 text-[#6b7280]">
          Marks are not saved to student records. Print or save the completed marksheet as a PDF.
        </p>
        {studentLoaded && !loadedStudent && (
          <label className="mt-4 block max-w-xl text-xs font-semibold text-[#4b5563]">
            Student name
            <input
              value={manualStudentName}
              onChange={(event) => setManualStudentName(event.target.value)}
              placeholder="Enter student name"
              className="mt-1.5 w-full rounded-lg border border-[#e5d9db] px-3 py-2.5 text-sm font-normal text-[#171717]"
            />
          </label>
        )}
      </div>

      {studentLoaded && (
        <div className="grid gap-5">
          <div className="marksheet-no-print grid gap-3 rounded-2xl border border-[#f1dfe2] bg-white p-5 shadow-sm sm:grid-cols-2">
            <div className="rounded-xl bg-[#fff7f8] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#6b7280]">Student</p>
              <p className="mt-1 font-bold text-[#171717]">{displayName || "Name required"}</p>
              <p className="mt-1 text-xs text-[#6b7280]">
                {sectionLabel} · Roll {rollNumber || "—"}{loadedStudent?.studentCode ? ` · ID ${loadedStudent.studentCode}` : ""}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-[#4b5563]">
                Academic year
                <input
                  value={year}
                  onChange={(event) => setYear(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#e5d9db] px-3 py-2.5 text-sm font-normal text-[#171717]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#4b5563]">
                Result date
                <input
                  type="date"
                  value={resultDate}
                  onChange={(event) => setResultDate(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#e5d9db] px-3 py-2.5 text-sm font-normal text-[#171717]"
                />
              </label>
            </div>
          </div>

          <article className="marksheet-print-area rounded-2xl border border-[#e7d5d8] bg-white p-5 shadow-sm sm:p-8">
            <div className="border-2 border-[#b42332] p-4 sm:p-6">
              <header className="flex items-center gap-4 border-b-2 border-[#b42332] pb-4">
                {schoolLogo && (
                  <div className="relative h-16 w-16 shrink-0">
                    <Image src={schoolLogo} alt={`${schoolName} emblem`} fill sizes="64px" className="object-contain" />
                  </div>
                )}
                <div className="min-w-0 flex-1 text-center">
                  <h3 className="text-lg font-extrabold uppercase leading-tight text-[#6d111b] sm:text-2xl">{schoolName}</h3>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[.16em] text-[#6b7280]">Prayas Adhyayan Chakra</p>
                </div>
                {schoolLogo && <div className="w-16 shrink-0" aria-hidden="true" />}
              </header>

              <div className="py-4 text-center">
                <p className="text-xs font-bold uppercase tracking-[.2em] text-[#a51f2b]">Annual marksheet</p>
                <p className="mt-1 text-sm font-semibold text-[#5b5563]">Academic session {year || "—"}</p>
              </div>

              <dl className="grid gap-x-6 gap-y-3 rounded-xl bg-[#fff7f8] p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-[#6b7280]">Student name</dt><dd className="mt-1 font-bold text-[#171717]">{displayName || "—"}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-[#6b7280]">Student ID</dt><dd className="mt-1 font-semibold text-[#171717]">{loadedStudent?.studentCode || "—"}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-[#6b7280]">Class / section</dt><dd className="mt-1 font-semibold text-[#171717]">{sectionLabel}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-[#6b7280]">Roll number</dt><dd className="mt-1 font-semibold text-[#171717]">{rollNumber || "—"}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-[#6b7280]">Date of birth</dt><dd className="mt-1 font-semibold text-[#171717]">{formatDate(loadedStudent?.dateOfBirth ?? "")}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-[#6b7280]">Guardian</dt><dd className="mt-1 font-semibold text-[#171717]">{loadedStudent?.guardianName || "—"}</dd></div>
              </dl>

              {rows.length ? (
                <div className="mt-5 overflow-x-auto">
                  <table className="marksheet-print-table w-full min-w-[760px] text-left text-xs">
                    <thead>
                      <tr className="bg-[#a51f2b] text-white">
                        <th className="px-2 py-3 font-bold uppercase tracking-wide">Subject</th>
                        {EXAMS.map((exam) => (
                          <th key={exam.id} className="px-2 py-3 text-center font-bold">
                            <span className="block uppercase tracking-wide">{exam.name}</span>
                            <span className="mt-1 block text-[10px] font-semibold normal-case tracking-normal">
                              {exam.weight}% · Max {exam.maximum}
                            </span>
                          </th>
                        ))}
                        <th className="px-2 py-3 text-center font-bold uppercase tracking-wide">Final %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, index) => {
                        const rowPercentage = subjectPercentages[index];
                        return (
                          <tr key={row.id} className="border-b border-[#eadfe0]">
                            <td className="min-w-32 px-2 py-2 font-semibold text-[#262124]">{row.name || "—"}</td>
                            {EXAMS.map((exam) => {
                              const value = row.marks[exam.id];
                              const invalid = markError(value, exam.maximum);
                              return (
                                <td key={exam.id} className="min-w-24 px-2 py-2 text-center">
                                  <input
                                    type="number"
                                    min="0"
                                    max={exam.maximum}
                                    step="0.5"
                                    aria-label={`${row.name || `Subject ${index + 1}`} ${exam.name} marks out of ${exam.maximum}`}
                                    aria-invalid={invalid}
                                    value={value}
                                    onChange={(event) => updateMark(row.id, exam.id, event.target.value)}
                                    className={`marksheet-no-print w-full rounded-md border bg-white px-2 py-1.5 text-center text-xs text-[#171717] ${invalid ? "border-red-500" : "border-[#e5d9db]"}`}
                                  />
                                  <span className="marksheet-print-only hidden">{value || "—"}</span>
                                </td>
                              );
                            })}
                            <td className="px-2 py-2 text-center font-bold text-[#a51f2b]">
                              {rowPercentage === null ? "—" : `${rowPercentage.toFixed(2)}%`}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-[#fff7f8] font-bold text-[#171717]">
                        <td className="px-2 py-3">Class total</td>
                        {EXAMS.map((exam) => {
                          const examComplete = rows.every((row) => validMark(row.marks[exam.id], exam.maximum));
                          const examTotal = rows.reduce((total, row) => (
                            total + (validMark(row.marks[exam.id], exam.maximum) ? Number(row.marks[exam.id]) : 0)
                          ), 0);
                          return (
                            <td key={exam.id} className="px-2 py-3 text-center">
                              {examComplete ? `${examTotal} / ${rows.length * exam.maximum}` : "—"}
                            </td>
                          );
                        })}
                        <td className="px-2 py-3 text-center text-[#a51f2b]">
                          {finalPercentage === null ? "—" : `${finalPercentage.toFixed(2)}%`}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="mt-5 rounded-xl border border-dashed border-[#d8b8bd] bg-[#fffafb] p-5 text-center">
                  <p className="text-sm font-semibold text-[#4b5563]">No saved subjects were found for {className}.</p>
                  <p className="mt-1 text-xs text-[#6b7280]">Add them in the separate Subjects section, then load the student again.</p>
                </div>
              )}

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-[#eadfe0] p-3 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#6b7280]">Overall final percentage</p>
                  <p className="mt-1 text-xl font-extrabold text-[#a51f2b]">
                    {finalPercentage === null ? "—" : `${finalPercentage.toFixed(2)}%`}
                  </p>
                </div>
                <div className="rounded-lg border border-[#eadfe0] p-3 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#6b7280]">Result date</p>
                  <p className="mt-1 text-sm font-bold text-[#171717]">{formatDate(resultDate)}</p>
                </div>
              </div>

              <footer className="mt-10 grid grid-cols-2 gap-8 text-center text-[10px] font-bold uppercase tracking-wide text-[#4b5563]">
                <div className="border-t border-[#9ca3af] pt-2">Class teacher&apos;s signature</div>
                <div className="border-t border-[#9ca3af] pt-2">Head of institution</div>
              </footer>
            </div>
          </article>
        </div>
      )}
    </section>
  );
}
