"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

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

type ExamSchedule = {
  id: string;
  exam_name: string;
  exam_start_date: string;
  exam_end_date: string;
  fee_cutoff_month: string;
};
type Result = {
  schedules: Array<ExamSchedule & {
    eligible: boolean;
    outstandingAmount: number;
    reason: string;
  }>;
  student?: {
    studentCode: string;
    fullName: string;
    dateOfBirth: string;
    phone: string;
    guardianName: string;
    guardianPhone: string;
    rollNumber: string;
    className: string;
    sectionName: string;
  };
  school?: { id: string; name: string };
  photoUrl?: string | null;
  error?: string;
};
type DownloadResult = {
  schedule?: ExamSchedule;
  student?: NonNullable<Result["student"]>;
  school?: NonNullable<Result["school"]>;
  photoUrl?: string | null;
  error?: string;
};

function savePdf(bytes: Uint8Array, fileName: string) {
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

export function SchoolAdmitCard() {
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) throw new Error("Sign-in is not configured.");
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !sessionData.session) {
          throw new Error(sessionError?.message ?? "Sign in again to check admit-card eligibility.");
        }
        const response = await fetch("/api/school-admit-card", {
          headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
          cache: "no-store",
        });
        const data = await response.json() as Result;
        if (!response.ok) throw new Error(data.error ?? "Admit card eligibility could not be checked.");
        setResult(data);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Admit card eligibility could not be checked.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function downloadSchedule(schedule?: Result["schedules"][number]) {
    if (!schedule?.eligible || !result?.student || !result.school) return;
    setDownloading(true);
    setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Sign-in is not configured.");
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        throw new Error(sessionError?.message ?? "Sign in again to download the admit card.");
      }
      const response = await fetch("/api/school-admit-card", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessionData.session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action: "student-download", scheduleId: schedule.id }),
        cache: "no-store",
      });
      const data = await response.json() as DownloadResult;
      if (!response.ok) throw new Error(data.error ?? "Admit-card eligibility could not be verified.");
      if (!data.schedule || !data.school || !data.student) {
        throw new Error("Admit-card details could not be loaded.");
      }
      const { createAdmitCardPdf } = await import("@/lib/admit-card-pdf");
      const bytes = await createAdmitCardPdf({
        examName: data.schedule.exam_name,
        examStartDate: data.schedule.exam_start_date,
        examEndDate: data.schedule.exam_end_date,
        feeCutoffMonth: data.schedule.fee_cutoff_month,
        schoolName: data.school.name,
        schoolLogoUrl: SCHOOL_LOGOS[data.school.id] ?? "/images/Prayas/SCHOOLLOGO.png",
        signatureUrl: SCHOOL_SIGNATURES[data.school.id],
        student: data.student,
        photoUrl: data.photoUrl,
      });
      savePdf(bytes, `Admit-Card-${data.student.studentCode}-${data.schedule.exam_name.replace(/[^a-zA-Z0-9_-]/g, "-")}.pdf`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The admit card could not be created.");
    } finally {
      setDownloading(false);
    }
  }

  if (loading) return <p className="text-sm text-ink/55">Checking exam and fee eligibility...</p>;
  if (!result?.schedules.length) return <p className="text-sm text-ink/55">No active exam schedule is available.</p>;
  return (
    <div className="space-y-4">
      {result.schedules.map((schedule) => (
        <article key={schedule.id} className="space-y-2 rounded-xl border border-ink/10 bg-white p-3">
          <p className="font-semibold text-ink">{schedule.exam_name}</p>
          <p className="text-xs text-ink/55">{schedule.exam_start_date} to {schedule.exam_end_date}</p>
          {schedule.eligible ? (
            <button onClick={() => void downloadSchedule(schedule)} disabled={downloading} className="inline-flex items-center gap-2 rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
              <Download size={15} /> {downloading ? "Creating..." : "Download admit card"}
            </button>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs font-semibold text-amber-800">{schedule.reason}</p>
              {schedule.outstandingAmount > 0 && <p className="mt-1 text-xs text-amber-700">Outstanding fees through cutoff: ₹{schedule.outstandingAmount.toFixed(2)}</p>}
            </div>
          )}
        </article>
      ))}
      {message && <p className="text-xs font-semibold text-red-700">{message}</p>}
    </div>
  );
}
