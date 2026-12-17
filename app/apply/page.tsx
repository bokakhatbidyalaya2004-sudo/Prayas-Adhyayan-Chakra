"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, FileText } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type School = { id: string; name: string };
type AdmissionFee = { id: string; name: string; amount: number; academicYear: string };
type SignedUpload = { documentType: string; storagePath: string; token: string; mimeType: string };
type LocalUpload = { documentType: string; file: File };

const admissionClasses = ["Ankur", "Sopan", "Kuhi", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
const artsSubjects = [
  "Political Science", "Economics", "History", "Geography", "Education", "Logic & Philosophy",
  "Sociology", "Computer Science", "Mathematics", "Statistics", "Advance Assamese", "Fine Arts",
];
const commerceSubjects = ["Economics", "Finance", "BMST", "Statistics", "Mathematics", "Computer Science"];

function TextField({
  label,
  name,
  type = "text",
  required = true,
  maxLength,
  min,
  max,
  accept,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  maxLength?: number;
  min?: number;
  max?: number;
  accept?: string;
}) {
  return (
    <label className="block text-sm font-semibold text-ink">
      {label}
      <input
        required={required}
        name={name}
        type={type}
        maxLength={maxLength}
        min={min}
        max={max}
        accept={accept}
        className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3 outline-none focus:border-leaf"
      />
    </label>
  );
}

function SelectField({
  label,
  name,
  options,
  value,
  onChange,
  required = true,
}: {
  label: string;
  name: string;
  options: string[];
  value?: string;
  onChange?: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="block text-sm font-semibold text-ink">
      {label}
      <select
        required={required}
        name={name}
        value={value}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        defaultValue={value === undefined ? "" : undefined}
        className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3 outline-none focus:border-leaf"
      >
        <option value="" disabled>Select…</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className="border-b border-ink/10 pb-2 text-lg font-bold text-ink sm:col-span-2">{children}</h2>;
}

export default function ApplyPage() {
  const supabase = createSupabaseBrowserClient();
  const [schools, setSchools] = useState<School[]>([]);
  const [schoolId, setSchoolId] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [stream, setStream] = useState("");
  const [selectedArts, setSelectedArts] = useState<string[]>([]);
  const [selectedCommerce, setSelectedCommerce] = useState<string[]>([]);
  const [scienceOptional, setScienceOptional] = useState("");
  const [scienceLanguage, setScienceLanguage] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [fee, setFee] = useState<AdmissionFee | null>(null);
  const [feeLoading, setFeeLoading] = useState(false);
  const [feeError, setFeeError] = useState("");
  const [message, setMessage] = useState("");
  const [applicationId, setApplicationId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setMessage("Applications are unavailable until Supabase is configured.");
      return;
    }
    let active = true;
    void supabase.from("schools").select("id, name").eq("active", true).order("name")
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setMessage(error.message);
        else setSchools((data ?? []) as School[]);
      });
    return () => { active = false; };
  }, [supabase]);

  const feeClass = selectedClass === "XI" && stream ? `XI-${stream.toUpperCase()}` : selectedClass;
  const feeSelectionReady = selectedClass !== "XI" || Boolean(stream);
  useEffect(() => {
    if (!schoolId || !feeClass || !feeSelectionReady) {
      setFee(null);
      setFeeError("");
      setFeeLoading(false);
      return;
    }
    const controller = new AbortController();
    setFee(null);
    setFeeError("");
    setFeeLoading(true);
    void fetch(`/api/admissions?school_id=${encodeURIComponent(schoolId)}&class_name=${encodeURIComponent(feeClass)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not check the admission fee.");
        setFee(result.fee as AdmissionFee | null);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setFeeError(error instanceof Error ? error.message : "Could not check the admission fee.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setFeeLoading(false);
      });
    return () => controller.abort();
  }, [feeClass, feeSelectionReady, schoolId]);

  function toggleSubject(
    subject: string,
    selected: string[],
    setSelected: (subjects: string[]) => void,
    max: number,
  ) {
    if (selected.includes(subject)) {
      setSelected(selected.filter((item) => item !== subject));
    } else if (selected.length < max) {
      setSelected([...selected, subject]);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!schools.length) {
      setMessage("No active schools are available. Contact the PACB administrator.");
      return;
    }
    if (selectedClass === "XI" && !stream) {
      setMessage("Choose an admission stream for Class XI.");
      return;
    }
    if (selectedClass === "XI" && stream === "Arts" && selectedArts.length !== 4) {
      setMessage("Choose exactly four Arts subjects.");
      return;
    }
    if (selectedClass === "XI" && stream === "Commerce" && selectedCommerce.length !== 2) {
      setMessage("Choose exactly two optional Commerce subjects.");
      return;
    }
    if (selectedClass === "XI" && stream === "Science" && (!scienceLanguage || !scienceOptional)) {
      setMessage("Choose the Science language and one optional subject.");
      return;
    }
    if (!supabase) {
      setMessage("Applications are unavailable until Supabase is configured.");
      return;
    }

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const requiredDocumentTypes = selectedClass === "XI"
      ? ["birth_certificate", "aadhaar_card", "photograph", "class_x_marksheet", "class_x_pass_certificate"]
      : ["birth_certificate", "aadhaar_card", "photograph"];
    const localUploads: LocalUpload[] = [];
    for (const documentType of requiredDocumentTypes) {
      const file = form.get(documentType);
      if (!(file instanceof File) || file.size === 0) {
        setMessage(`Select the required ${documentType.replaceAll("_", " ")} document.`);
        return;
      }
      localUploads.push({ documentType, file });
    }
    const proofFile = form.get("payment_proof");
    if (proofFile instanceof File && proofFile.size > 0) {
      localUploads.push({ documentType: "payment_proof", file: proofFile });
    }

    setBusy(true);
    setMessage("");
    let uploadSession = "";
    let preparedUploads: SignedUpload[] = [];
    let submissionStarted = false;
    const cancelUploads = async () => {
      if (!uploadSession || !preparedUploads.length) return null;
      try {
        const response = await fetch("/api/admissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "cancel",
            uploadSession,
            uploads: preparedUploads.map(({ documentType, storagePath }) => ({ documentType, storagePath })),
          }),
        });
        if (response.ok) return null;
        const result = await response.json();
        return result.error ?? "Temporary uploads could not be removed.";
      } catch {
        return "Temporary uploads could not be removed because the server could not be reached.";
      }
    };
    try {
      const prepareResponse = await fetch("/api/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "prepare",
          requestedClass: selectedClass,
          requestedStream: selectedClass === "XI" ? stream.toUpperCase() : "",
          paymentMethod,
          uploads: localUploads.map(({ documentType, file }) => ({
            documentType,
            mimeType: file.type,
            size: file.size,
          })),
        }),
      });
      const prepareResult = await prepareResponse.json();
      if (!prepareResponse.ok) {
        setMessage(prepareResult.error ?? "Secure document uploads could not be prepared.");
        return;
      }
      uploadSession = prepareResult.uploadSession as string;
      preparedUploads = prepareResult.uploads as SignedUpload[];
      if (!uploadSession || !Array.isArray(preparedUploads) || preparedUploads.length !== localUploads.length) {
        throw new Error("Secure document upload details were incomplete.");
      }

      const uploadResults = await Promise.all(preparedUploads.map(async (upload) => {
        const selected = localUploads.find((item) => item.documentType === upload.documentType);
        if (!selected) return "A document did not match its secure upload link.";
        const { error } = await supabase.storage
          .from("admission-files")
          .uploadToSignedUrl(upload.storagePath, upload.token, selected.file, { contentType: selected.file.type });
        return error?.message ?? null;
      }));
      const uploadError = uploadResults.find((result) => result !== null);
      if (uploadError) {
        const cleanupError = await cancelUploads();
        setMessage(cleanupError ? `${uploadError} Temporary-file cleanup failed: ${cleanupError}` : uploadError);
        return;
      }

      const field = (name: string) => String(form.get(name) ?? "");
      const classX = selectedClass === "XI" ? {
        institute: field("class_x_institute"),
        examination: field("class_x_examination"),
        board: field("class_x_board"),
        year: field("class_x_year"),
        rollNumber: field("class_x_roll_number"),
        electiveName: field("class_x_elective_name"),
        marks: {
          english: field("class_x_english"),
          mil: field("class_x_mil"),
          mathematics: field("class_x_mathematics"),
          science: field("class_x_science"),
          socialScience: field("class_x_social_science"),
          elective: field("class_x_elective_marks"),
        },
      } : {};
      const streamSubjects = stream === "Arts"
        ? selectedArts
        : stream === "Commerce"
          ? selectedCommerce
          : stream === "Science"
            ? ["Physics", "Chemistry", "Mathematics", scienceLanguage, scienceOptional]
            : [];
      submissionStarted = true;
      const response = await fetch("/api/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          uploadSession,
          uploads: preparedUploads.map(({ documentType, storagePath }) => ({ documentType, storagePath })),
          schoolId: field("school_id"),
          fullName: field("full_name"),
          fatherName: field("father_name"),
          motherName: field("mother_name"),
          dateOfBirth: field("date_of_birth"),
          gender: field("gender"),
          aadhaarNumber: field("aadhaar_number"),
          casteCategory: field("caste_category"),
          phone: field("phone"),
          email: field("email"),
          address: field("address"),
          pinCode: field("pin_code"),
          requestedClass: selectedClass,
          requestedStream: selectedClass === "XI" ? stream.toUpperCase() : "",
          fatherGuardianIncome: field("father_guardian_income"),
          motherGuardianIncome: field("mother_guardian_income"),
          transportRequired: form.has("transport_required"),
          hostelRequired: form.has("hostel_required"),
          classX,
          streamSubjects,
          scienceLanguage,
          scienceOptional,
          paymentMethod,
          referenceNumber: field("reference_number"),
          privacyConsent: form.has("privacy_consent"),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        const cleanupError = await cancelUploads();
        setMessage(cleanupError
          ? `${result.error ?? "The application could not be submitted."} Temporary-file cleanup failed: ${cleanupError}`
          : result.error ?? "The application could not be submitted.");
        return;
      }
      setApplicationId(result.admissionId ?? "");
      setMessage(result.message ?? "Application received.");
    } catch (error) {
      const cleanupError = submissionStarted ? null : await cancelUploads();
      const reason = error instanceof Error ? error.message : "The application could not be submitted. Check your connection and try again.";
      setMessage(cleanupError ? `${reason} Temporary-file cleanup failed: ${cleanupError}` : reason);
    } finally {
      setBusy(false);
    }
  }

  const submitted = Boolean(applicationId);

  return (
    <main className="min-h-screen bg-[#f1f3eb] px-5 py-8 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <Link href="/#schools" className="inline-flex items-center gap-2 text-sm font-bold text-leaf hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> Back to schools
        </Link>
        <section className="mt-8 rounded-[2rem] border border-ink/10 bg-white p-6 shadow-card sm:p-10">
          <FileText className="text-leaf" size={27} aria-hidden="true" />
          <h1 className="mt-4 text-3xl font-bold text-ink">School admission application</h1>
          <p className="mt-3 text-sm leading-6 text-ink/65">
            Complete the applicant details and upload the required documents. The school will review the application before creating a student account.
          </p>
          {submitted ? (
            <div role="status" className="mt-7 rounded-2xl bg-[#eef3eb] p-5 leading-7 text-ink">
              <p>{message}</p>
              <p className="mt-2 text-sm">Application reference: <strong>{applicationId}</strong></p>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-8 grid gap-5 sm:grid-cols-2">
              <SectionTitle>School and student details</SectionTitle>
              <label className="block text-sm font-semibold text-ink sm:col-span-2">
                School
                <select
                  required
                  name="school_id"
                  value={schoolId}
                  onChange={(event) => {
                    setSchoolId(event.target.value);
                    setPaymentMethod("");
                  }}
                  className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3 outline-none focus:border-leaf"
                >
                  <option value="" disabled>Select a school</option>
                  {schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
                </select>
              </label>
              <TextField label="Student full name" name="full_name" maxLength={120} />
              <TextField label="Father's name" name="father_name" maxLength={120} />
              <TextField label="Mother's name" name="mother_name" maxLength={120} />
              <TextField label="Date of birth" name="date_of_birth" type="date" />
              <SelectField label="Gender" name="gender" options={["Male", "Female", "Other", "Prefer not to say"]} />
              <TextField label="Aadhaar number" name="aadhaar_number" maxLength={12} />
              <SelectField label="Caste category" name="caste_category" options={["General", "SC", "ST", "OBC", "MOBC", "Other", "Prefer not to say"]} />
              <TextField label="Phone number" name="phone" type="tel" maxLength={20} />
              <TextField label="Email (optional)" name="email" type="email" required={false} maxLength={254} />
              <label className="block text-sm font-semibold text-ink">
                Address
                <textarea required name="address" maxLength={500} rows={3} className="mt-2 w-full rounded-xl border border-ink/15 px-4 py-3 outline-none focus:border-leaf" />
              </label>
              <TextField label="PIN code" name="pin_code" maxLength={6} />
              <TextField label="Father/guardian annual income (₹)" name="father_guardian_income" type="number" min={0} max={1000000000} />
              <TextField label="Mother/guardian annual income (₹)" name="mother_guardian_income" type="number" min={0} max={1000000000} />
              <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
                <label className="flex items-start gap-3 rounded-xl bg-[#f7f8f4] p-4 text-sm text-ink">
                  <input name="transport_required" type="checkbox" className="mt-1 accent-leaf" />
                  <span>Do you need transport facility?</span>
                </label>
                <label className="flex items-start gap-3 rounded-xl bg-[#f7f8f4] p-4 text-sm text-ink">
                  <input name="hostel_required" type="checkbox" className="mt-1 accent-leaf" />
                  <span>Do you need hostel facility?</span>
                </label>
              </div>

              <SectionTitle>Class of admission</SectionTitle>
              <SelectField
                label="Admission class"
                name="class_choice"
                options={admissionClasses}
                value={selectedClass}
                onChange={(value) => {
                  setSelectedClass(value);
                  setStream("");
                  setPaymentMethod("");
                }}
              />
              {selectedClass === "XI" && (
                <SelectField
                  label="Class XI stream"
                  name="stream_choice"
                  options={["Arts", "Science", "Commerce"]}
                  value={stream}
                  onChange={(value) => {
                    setStream(value);
                    setPaymentMethod("");
                  }}
                />
              )}
              {selectedClass === "XI" && stream && (
                <>
                  <SectionTitle>Class X details</SectionTitle>
                  <TextField label="Educational institute where you studied last" name="class_x_institute" maxLength={180} />
                  <TextField label="Examination name" name="class_x_examination" maxLength={120} />
                  <TextField label="Board" name="class_x_board" maxLength={120} />
                  <TextField label="Year" name="class_x_year" type="number" min={1950} max={new Date().getFullYear()} />
                  <TextField label="Roll number" name="class_x_roll_number" maxLength={60} />
                  <TextField label="Marks of English" name="class_x_english" type="number" min={0} max={100} />
                  <TextField label="Marks of MIL" name="class_x_mil" type="number" min={0} max={100} />
                  <TextField label="Marks of Mathematics" name="class_x_mathematics" type="number" min={0} max={100} />
                  <TextField label="Marks of Science" name="class_x_science" type="number" min={0} max={100} />
                  <TextField label="Marks of Social Science" name="class_x_social_science" type="number" min={0} max={100} />
                  <TextField label="Elective subject name" name="class_x_elective_name" maxLength={120} />
                  <TextField label="Marks of elective subject" name="class_x_elective_marks" type="number" min={0} max={100} />
                  {stream === "Arts" && (
                    <fieldset className="rounded-2xl border border-ink/10 p-4 sm:col-span-2">
                      <legend className="px-2 text-sm font-bold text-ink">Arts subjects — choose exactly four ({selectedArts.length}/4)</legend>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {artsSubjects.map((subject) => (
                          <label key={subject} className="flex items-center gap-2 text-sm text-ink">
                            <input
                              type="checkbox"
                              name="arts_subjects"
                              value={subject}
                              checked={selectedArts.includes(subject)}
                              disabled={selectedArts.length >= 4 && !selectedArts.includes(subject)}
                              onChange={() => toggleSubject(subject, selectedArts, setSelectedArts, 4)}
                              className="accent-leaf disabled:opacity-40"
                            />
                            {subject}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}
                  {stream === "Science" && (
                    <>
                      <SelectField label="Choose one language" name="science_language" options={["MIL", "Alternate English"]} value={scienceLanguage} onChange={setScienceLanguage} />
                      <SelectField label="Choose one optional subject" name="science_optional" options={["Biology", "Computer Science"]} value={scienceOptional} onChange={setScienceOptional} />
                      <p className="rounded-xl bg-[#f7f8f4] p-4 text-sm text-ink sm:col-span-2">
                        Physics, Chemistry, and Mathematics are compulsory.
                      </p>
                    </>
                  )}
                  {stream === "Commerce" && (
                    <>
                      <p className="rounded-xl bg-[#f7f8f4] p-4 text-sm text-ink sm:col-span-2">
                        Accountancy and Business Studies are compulsory. Choose exactly two optional subjects ({selectedCommerce.length}/2).
                      </p>
                      <fieldset className="rounded-2xl border border-ink/10 p-4 sm:col-span-2">
                        <legend className="px-2 text-sm font-bold text-ink">Commerce optional subjects</legend>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {commerceSubjects.map((subject) => (
                            <label key={subject} className="flex items-center gap-2 text-sm text-ink">
                              <input
                                type="checkbox"
                                name="commerce_subjects"
                                value={subject}
                                checked={selectedCommerce.includes(subject)}
                                disabled={selectedCommerce.length >= 2 && !selectedCommerce.includes(subject)}
                                onChange={() => toggleSubject(subject, selectedCommerce, setSelectedCommerce, 2)}
                                className="accent-leaf disabled:opacity-40"
                              />
                              {subject}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    </>
                  )}
                </>
              )}

              {selectedClass && (
                <>
                  <SectionTitle>Upload documents</SectionTitle>
                  {selectedClass === "XI" ? (
                    <>
                      <TextField label="Class X annual examination marksheet" name="class_x_marksheet" type="file" accept=".pdf,image/jpeg,image/png" />
                      <TextField label="Class X pass certificate" name="class_x_pass_certificate" type="file" accept=".pdf,image/jpeg,image/png" />
                    </>
                  ) : null}
                  <TextField label="Birth certificate" name="birth_certificate" type="file" accept=".pdf,image/jpeg,image/png" />
                  <TextField label="Aadhaar card" name="aadhaar_card" type="file" accept=".pdf,image/jpeg,image/png" />
                  <TextField label="Photograph (JPEG or PNG)" name="photograph" type="file" accept="image/jpeg,image/png" />
                  <p className="text-xs leading-5 text-ink/55 sm:col-span-2">
                    Each document must be 5 MB or smaller. Files are stored in private school-accessible storage.
                  </p>
                </>
              )}

              {selectedClass && schoolId && (
                <>
                  <SectionTitle>Admission fee</SectionTitle>
                  {feeLoading ? (
                    <p className="text-sm text-ink/60 sm:col-span-2">Checking the configured admission fee…</p>
                  ) : feeError ? (
                    <p role="alert" className="text-sm text-red-800 sm:col-span-2">{feeError}</p>
                  ) : fee && fee.amount > 0 ? (
                    <>
                      <div className="rounded-xl bg-[#f7f8f4] p-4 text-sm text-ink sm:col-span-2">
                        <p className="font-bold">{fee.name}: ₹{new Intl.NumberFormat("en-IN").format(fee.amount)}</p>
                        <p className="mt-1 text-xs text-ink/60">Academic year {fee.academicYear}. Payments are manually reviewed by the school.</p>
                      </div>
                      <label className="block text-sm font-semibold text-ink">
                        Select payment method
                        <select
                          required
                          name="payment_method"
                          value={paymentMethod}
                          onChange={(event) => setPaymentMethod(event.target.value)}
                          className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3 outline-none focus:border-leaf"
                        >
                          <option value="" disabled>Select…</option>
                          <option value="gpay">GPay</option>
                          <option value="paytm">Paytm</option>
                          <option value="phonepe">PhonePe</option>
                          <option value="cash">Cash</option>
                        </select>
                      </label>
                      {paymentMethod && paymentMethod !== "cash" && (
                        <>
                          <TextField label="UPI transaction reference number" name="reference_number" maxLength={100} />
                          <TextField label="Payment proof (optional)" name="payment_proof" type="file" required={false} accept=".pdf,image/jpeg,image/png" />
                        </>
                      )}
                      {paymentMethod === "cash" && (
                        <p className="rounded-xl bg-[#f7f8f4] p-4 text-sm text-ink">
                          Cash payment will remain pending until confirmed by the school office.
                        </p>
                      )}
                    </>
                  ) : fee ? (
                    <p className="rounded-xl bg-[#f7f8f4] p-4 text-sm text-ink sm:col-span-2">No admission fee is due for this class.</p>
                  ) : !feeSelectionReady ? (
                    <p className="rounded-xl bg-[#f7f8f4] p-4 text-sm text-ink sm:col-span-2">Select a Class XI stream to check its admission fee.</p>
                  ) : (
                    <p className="rounded-xl bg-[#f7f8f4] p-4 text-sm text-ink sm:col-span-2">
                      Admission fee: Not configured for this class. You can still submit your application; contact the school office for fee details.
                    </p>
                  )}
                </>
              )}

              <SectionTitle>Confirmation</SectionTitle>
              <label className="flex items-start gap-3 text-sm leading-6 text-ink sm:col-span-2">
                <input required name="privacy_consent" type="checkbox" className="mt-1 accent-leaf" />
                <span>I confirm that the information provided is accurate and authorize PACB to use it for admission processing.</span>
              </label>
              <p className="text-xs leading-5 text-ink/55 sm:col-span-2">
                Aadhaar numbers are encrypted before storage. Only authorized school administrators can review application details and documents.
              </p>
              {message && <p role="alert" className="text-sm text-red-800 sm:col-span-2">{message}</p>}
              <button
                disabled={busy || !schools.length || feeLoading || Boolean(feeError)}
                className="rounded-full bg-ink px-6 py-3.5 text-sm font-bold text-white hover:bg-leaf disabled:opacity-50 sm:col-span-2"
              >
                {busy ? "Submitting…" : "Submit application"}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
