import { createCipheriv, createHmac, randomBytes, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const BASE_CLASSES = ["Ankur", "Sopan", "Kuhi", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const STREAMS = ["ARTS", "SCIENCE", "COMMERCE"];
const GENDERS = ["Male", "Female", "Other", "Prefer not to say"];
const CASTES = ["General", "SC", "ST", "OBC", "MOBC", "Other", "Prefer not to say"];
const ARTS_SUBJECTS = [
  "Political Science", "Economics", "History", "Geography", "Education",
  "Logic & Philosophy", "Sociology", "Computer Science", "Mathematics",
  "Statistics", "Advance Assamese", "Fine Arts",
];
const COMMERCE_SUBJECTS = ["Economics", "Finance", "BMST", "Statistics", "Mathematics", "Computer Science"];
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_TOTAL_FILE_SIZE = 30 * 1024 * 1024;
const ADMISSION_BUCKET = "admission-files";

type JsonBody = Record<string, unknown>;
type Fee = {
  id: string;
  fee_name: string;
  amount: number;
  academic_year: string;
  class_name: string | null;
};
type UploadItem = {
  documentType: string;
  storagePath: string;
};

function stringValue(body: JsonBody, key: string, maxLength: number): string {
  const value = body[key];
  if (typeof value !== "string") return "";
  const normalized = value.trim();
  return normalized.length <= maxLength ? normalized : "";
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    && date.getTime() <= Date.now();
}

function numberValue(body: JsonBody, key: string, label: string, max = 100): number | string {
  const value = body[key];
  if (typeof value !== "string" || !value.trim()) return `${label} is required.`;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= max ? number : `${label} must be between 0 and ${max}.`;
}

function aadhaarCipherKey(): Buffer | null {
  const configuredKey = process.env.ADMISSIONS_ENCRYPTION_KEY;
  if (!configuredKey) return null;
  const key = Buffer.from(configuredKey, "base64");
  return key.length === 32 ? key : null;
}

function encryptAadhaar(value: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${encrypted.toString("base64")}`;
}

async function findAdmissionFee(
  service: NonNullable<ReturnType<typeof createSupabaseServiceClient>>,
  schoolId: string,
  className: string,
): Promise<{ fee: Fee | null; error: string | null }> {
  const { data, error } = await service
    .from("fee_structures")
    .select("id, fee_name, amount, academic_year, class_name")
    .eq("school_id", schoolId)
    .eq("fee_type", "admission")
    .eq("active", true)
    .order("academic_year", { ascending: false });
  if (error) return { fee: null, error: error.message };
  const fees = (data ?? []) as Fee[];
  const isClassEleven = className.startsWith("XI-");
  return {
    fee: fees.find((fee) => fee.class_name === className)
      ?? (isClassEleven ? fees.find((fee) => fee.class_name === "XI") : undefined)
      ?? fees.find((fee) => fee.class_name === null)
      ?? null,
    error: null,
  };
}

function expectedDocuments(className: string): string[] {
  return className === "XI"
    ? ["birth_certificate", "aadhaar_card", "photograph", "class_x_marksheet", "class_x_pass_certificate"]
    : ["birth_certificate", "aadhaar_card", "photograph"];
}

function fileTypeInfo(mimeType: string): { mimeType: string; extension: string } | null {
  if (mimeType === "application/pdf") return { mimeType, extension: "pdf" };
  if (mimeType === "image/png") return { mimeType, extension: "png" };
  if (mimeType === "image/jpeg") return { mimeType, extension: "jpg" };
  return null;
}

async function verifyStoredFile(
  service: NonNullable<ReturnType<typeof createSupabaseServiceClient>>,
  upload: UploadItem,
): Promise<{ path: string; mimeType: string; size: number } | string> {
  const { data: file, error } = await service.storage.from(ADMISSION_BUCKET).download(upload.storagePath);
  if (error || !file) return error?.message ?? "An uploaded document could not be found.";
  if (file.size <= 0 || file.size > MAX_FILE_SIZE) return "Each uploaded document must be 5 MB or smaller.";
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const isPng = bytes.length >= 8
    && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPdf = bytes.length >= 5
    && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
  const mimeType = isPng ? "image/png" : isJpeg ? "image/jpeg" : isPdf ? "application/pdf" : "";
  const info = fileTypeInfo(mimeType);
  if (!info) return `${upload.documentType.replaceAll("_", " ")} must be a PDF, JPEG, or PNG file.`;
  if (upload.documentType === "photograph" && mimeType === "application/pdf") {
    return "Photograph must be a JPEG or PNG image.";
  }
  if (!upload.storagePath.endsWith(`.${info.extension}`)) {
    return `${upload.documentType.replaceAll("_", " ")} file type does not match its uploaded content.`;
  }
  return { path: upload.storagePath, mimeType, size: file.size };
}

function validUploadSession(session: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(session);
}

function parseUploadList(body: JsonBody, session: string): UploadItem[] | null {
  if (!Array.isArray(body.uploads) || body.uploads.length > 6) return null;
  const uploads: UploadItem[] = [];
  for (const item of body.uploads) {
    if (typeof item !== "object" || item === null) return null;
    const record = item as Record<string, unknown>;
    const documentType = typeof record.documentType === "string" ? record.documentType : "";
    const storagePath = typeof record.storagePath === "string" ? record.storagePath : "";
    if (!documentType || !storagePath.startsWith(`pending/${session}/`) || storagePath.length > 300) return null;
    uploads.push({ documentType, storagePath });
  }
  return uploads;
}

async function cleanupUploadPaths(
  service: NonNullable<ReturnType<typeof createSupabaseServiceClient>>,
  paths: string[],
): Promise<string | null> {
  if (!paths.length) return null;
  const { error } = await service.storage.from(ADMISSION_BUCKET).remove(paths);
  return error?.message ?? null;
}

async function cleanupSubmission(
  service: NonNullable<ReturnType<typeof createSupabaseServiceClient>>,
  admissionId: string,
  uploadedPaths: string[],
): Promise<string | null> {
  const storageError = await cleanupUploadPaths(service, uploadedPaths);
  const { error: admissionError } = await service.from("admissions").delete().eq("id", admissionId);
  const problems = [storageError, admissionError?.message].filter((problem): problem is string => Boolean(problem));
  return problems.length ? problems.join("; ") : null;
}

async function checkSubmissionRate(
  request: NextRequest,
  service: NonNullable<ReturnType<typeof createSupabaseServiceClient>>,
): Promise<NextResponse | null> {
  const pepper = process.env.STUDENT_LOGIN_RATE_LIMIT_SECRET;
  if (!pepper) {
    return NextResponse.json({ error: "Secure application submissions are not configured." }, { status: 503 });
  }
  const forwardedIp = request.headers.get("x-real-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? "unknown";
  const ipHash = createHmac("sha256", pepper).update(forwardedIp).digest("hex");
  const { data: allowed, error } = await service.rpc("consume_admission_submission_attempt", {
    p_ip_hash: ipHash,
  });
  if (error) return NextResponse.json({ error: "Admission submissions are temporarily unavailable." }, { status: 503 });
  if (!allowed) {
    return NextResponse.json({ error: "Too many application attempts. Please wait 15 minutes and try again." }, { status: 429 });
  }
  return null;
}

async function prepareUploads(
  body: JsonBody,
  service: NonNullable<ReturnType<typeof createSupabaseServiceClient>>,
  request: NextRequest,
) {
  const rateLimitError = await checkSubmissionRate(request, service);
  if (rateLimitError) return rateLimitError;
  const className = stringValue(body, "requestedClass", 20);
  const stream = stringValue(body, "requestedStream", 10).toUpperCase();
  if (className !== "XI" && !BASE_CLASSES.includes(className)) {
    return NextResponse.json({ error: "Choose a valid admission class before uploading documents." }, { status: 400 });
  }
  if (className === "XI" ? !STREAMS.includes(stream) : Boolean(stream)) {
    return NextResponse.json({ error: "Choose a valid admission stream." }, { status: 400 });
  }
  const required = expectedDocuments(className);
  const paymentMethod = stringValue(body, "paymentMethod", 20).toLowerCase();
  if (!Array.isArray(body.uploads)) {
    return NextResponse.json({ error: "Select the required application documents." }, { status: 400 });
  }
  const entries = body.uploads as unknown[];
  const types = entries.map((entry) => (
    typeof entry === "object" && entry !== null && typeof (entry as Record<string, unknown>).documentType === "string"
      ? String((entry as Record<string, unknown>).documentType)
      : ""
  ));
  const expectedTypes = [...required, ...(types.includes("payment_proof") ? ["payment_proof"] : [])];
  if (new Set(types).size !== types.length || types.length !== expectedTypes.length
    || required.some((type) => !types.includes(type))
    || types.some((type) => ![...required, "payment_proof"].includes(type))) {
    return NextResponse.json({ error: "The selected documents do not match the admission class." }, { status: 400 });
  }
  if (types.includes("payment_proof") && !["gpay", "paytm", "phonepe"].includes(paymentMethod)) {
    return NextResponse.json({ error: "Payment proof is only available for UPI payment methods." }, { status: 400 });
  }

  let totalSize = 0;
  const descriptors: Array<{ documentType: string; mimeType: string; extension: string; size: number }> = [];
  for (const entry of entries) {
    if (typeof entry !== "object" || entry === null) {
      return NextResponse.json({ error: "Invalid document upload details." }, { status: 400 });
    }
    const upload = entry as Record<string, unknown>;
    const documentType = typeof upload.documentType === "string" ? upload.documentType : "";
    const mimeType = typeof upload.mimeType === "string" ? upload.mimeType : "";
    const size = typeof upload.size === "number" ? upload.size : Number.NaN;
    const typeInfo = fileTypeInfo(mimeType);
    if (!typeInfo || !Number.isSafeInteger(size) || size <= 0 || size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "Documents must be PDF, JPEG, or PNG files of 5 MB or smaller." }, { status: 400 });
    }
    if (documentType === "photograph" && mimeType === "application/pdf") {
      return NextResponse.json({ error: "Photograph must be a JPEG or PNG image." }, { status: 400 });
    }
    totalSize += size;
    descriptors.push({ documentType, mimeType, extension: typeInfo.extension, size });
  }
  if (totalSize > MAX_TOTAL_FILE_SIZE) {
    return NextResponse.json({ error: "The combined document upload size must be 30 MB or less." }, { status: 400 });
  }

  const uploadSession = randomUUID();
  const signedUploads: Array<{ documentType: string; storagePath: string; token: string; mimeType: string }> = [];
  for (const upload of descriptors) {
    const storagePath = `pending/${uploadSession}/${upload.documentType}-${randomUUID()}.${upload.extension}`;
    const { data, error } = await service.storage.from(ADMISSION_BUCKET).createSignedUploadUrl(storagePath, { upsert: false });
    if (error || !data?.token) {
      const cleanupError = await cleanupUploadPaths(service, signedUploads.map((item) => item.storagePath));
      return NextResponse.json({
        error: cleanupError
          ? `Could not prepare document uploads (${error?.message ?? "missing upload token"}); cleanup also failed (${cleanupError}).`
          : error?.message ?? "Could not prepare secure document uploads.",
      }, { status: 500 });
    }
    signedUploads.push({
      documentType: upload.documentType,
      storagePath,
      token: data.token,
      mimeType: upload.mimeType,
    });
  }
  return NextResponse.json({ uploadSession, uploads: signedUploads });
}

export async function GET(request: NextRequest) {
  const schoolId = request.nextUrl.searchParams.get("school_id") ?? "";
  const className = request.nextUrl.searchParams.get("class_name") ?? "";
  if (!schoolId || !className || className.length > 30) {
    return NextResponse.json({ error: "Select a school and admission class." }, { status: 400 });
  }
  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Admission fees are not configured." }, { status: 503 });

  const { data: school, error: schoolError } = await service
    .from("schools")
    .select("id")
    .eq("id", schoolId)
    .eq("active", true)
    .maybeSingle();
  if (schoolError) return NextResponse.json({ error: schoolError.message }, { status: 500 });
  if (!school) return NextResponse.json({ error: "Choose an active school." }, { status: 400 });

  const { fee, error } = await findAdmissionFee(service, schoolId, className);
  if (error) return NextResponse.json({ error }, { status: 500 });
  return NextResponse.json({
    fee: fee ? {
      id: fee.id,
      name: fee.fee_name,
      amount: Number(fee.amount),
      academicYear: fee.academic_year,
    } : null,
  });
}

export async function POST(request: NextRequest) {
  let body: JsonBody;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid application request." }, { status: 400 });
    }
    body = parsed as JsonBody;
  } catch {
    return NextResponse.json({ error: "The application request could not be read." }, { status: 400 });
  }

  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Applications are not configured. Contact the PACB administrator." }, { status: 503 });
  if (body.action === "prepare") return prepareUploads(body, service, request);
  if (body.action === "cancel") {
    const session = stringValue(body, "uploadSession", 36);
    if (!validUploadSession(session)) return NextResponse.json({ error: "Invalid upload session." }, { status: 400 });
    const uploads = parseUploadList(body, session);
    if (!uploads) return NextResponse.json({ error: "Invalid upload paths." }, { status: 400 });
    const error = await cleanupUploadPaths(service, uploads.map((upload) => upload.storagePath));
    if (error) return NextResponse.json({ error: `Temporary document cleanup failed: ${error}` }, { status: 500 });
    return NextResponse.json({ message: "Temporary uploads removed." });
  }
  if (body.action !== "submit") {
    return NextResponse.json({ error: "Choose a valid application action." }, { status: 400 });
  }
  const rateLimitError = await checkSubmissionRate(request, service);
  if (rateLimitError) return rateLimitError;

  const key = aadhaarCipherKey();
  if (!key) {
    return NextResponse.json({ error: "Secure application storage is not configured. Contact the PACB administrator." }, { status: 503 });
  }

  const uploadSession = stringValue(body, "uploadSession", 36);
  if (!validUploadSession(uploadSession)) return NextResponse.json({ error: "The document upload session has expired." }, { status: 400 });
  const uploads = parseUploadList(body, uploadSession);
  if (!uploads) return NextResponse.json({ error: "Uploaded document details are invalid." }, { status: 400 });

  const schoolId = stringValue(body, "schoolId", 100);
  const fullName = stringValue(body, "fullName", 120);
  const fatherName = stringValue(body, "fatherName", 120);
  const motherName = stringValue(body, "motherName", 120);
  const dateOfBirth = stringValue(body, "dateOfBirth", 10);
  const gender = stringValue(body, "gender", 40);
  const aadhaar = stringValue(body, "aadhaarNumber", 12);
  const caste = stringValue(body, "casteCategory", 40);
  const phone = stringValue(body, "phone", 20).replace(/\D/g, "");
  const email = stringValue(body, "email", 254).toLowerCase();
  const address = stringValue(body, "address", 500);
  const pinCode = stringValue(body, "pinCode", 6);
  const requestedClass = stringValue(body, "requestedClass", 20);
  const stream = stringValue(body, "requestedStream", 10).toUpperCase();

  if (typeof body.email === "string" && body.email.trim().length > 254) {
    return NextResponse.json({ error: "Email address must be 254 characters or fewer." }, { status: 400 });
  }
  if (!schoolId || !fullName || !fatherName || !motherName || !dateOfBirth || !gender || !aadhaar
    || !caste || !phone || !address || !pinCode || !requestedClass) {
    return NextResponse.json({ error: "Complete all required application fields." }, { status: 400 });
  }
  if (!validDate(dateOfBirth)) return NextResponse.json({ error: "Enter a valid date of birth." }, { status: 400 });
  if (!GENDERS.includes(gender)) return NextResponse.json({ error: "Choose a valid gender option." }, { status: 400 });
  if (!CASTES.includes(caste)) return NextResponse.json({ error: "Choose a valid caste category." }, { status: 400 });
  if (!/^\d{12}$/.test(aadhaar)) return NextResponse.json({ error: "Aadhaar number must contain 12 digits." }, { status: 400 });
  if (!/^\d{10,15}$/.test(phone)) return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
  if (!/^\d{6}$/.test(pinCode)) return NextResponse.json({ error: "PIN code must contain 6 digits." }, { status: 400 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (body.privacyConsent !== true) {
    return NextResponse.json({ error: "Confirm the application information consent before submitting." }, { status: 400 });
  }

  let requestedStream: string | null = null;
  if (requestedClass === "XI") {
    if (!STREAMS.includes(stream)) return NextResponse.json({ error: "Choose an XI stream." }, { status: 400 });
    requestedStream = stream;
  } else if (!BASE_CLASSES.includes(requestedClass) || stream) {
    return NextResponse.json({ error: "Choose a valid admission class." }, { status: 400 });
  }
  const storedClass = requestedStream ? `XI-${requestedStream}` : requestedClass;
  const requiredTypes = expectedDocuments(requestedClass);
  const uploadTypes = uploads.map((upload) => upload.documentType);
  const expectedTypes = [...requiredTypes, ...(uploadTypes.includes("payment_proof") ? ["payment_proof"] : [])];
  if (new Set(uploadTypes).size !== uploadTypes.length || uploadTypes.length !== expectedTypes.length
    || requiredTypes.some((type) => !uploadTypes.includes(type))
    || uploadTypes.some((type) => ![...requiredTypes, "payment_proof"].includes(type))) {
    return NextResponse.json({ error: "Required documents are missing for the selected admission class." }, { status: 400 });
  }

  const fatherIncome = numberValue(body, "fatherGuardianIncome", "Father/guardian annual income", 1000000000);
  const motherIncome = numberValue(body, "motherGuardianIncome", "Mother/guardian annual income", 1000000000);
  if (typeof fatherIncome === "string") return NextResponse.json({ error: fatherIncome }, { status: 400 });
  if (typeof motherIncome === "string") return NextResponse.json({ error: motherIncome }, { status: 400 });

  let classXDetails: Record<string, unknown> = {};
  let streamSubjects: string[] = [];
  if (requestedStream) {
    if (typeof body.classX !== "object" || body.classX === null || Array.isArray(body.classX)) {
      return NextResponse.json({ error: "Complete all Class X school and examination details." }, { status: 400 });
    }
    const classX = body.classX as Record<string, unknown>;
    const classXText = (field: string, limit: number) => {
      const value = classX[field];
      if (typeof value !== "string") return "";
      const normalized = value.trim();
      return normalized.length <= limit ? normalized : "";
    };
    const institute = classXText("institute", 180);
    const examination = classXText("examination", 120);
    const board = classXText("board", 120);
    const yearText = classXText("year", 4);
    const rollNumber = classXText("rollNumber", 60);
    const electiveName = classXText("electiveName", 120);
    const year = Number(yearText);
    if (!institute || !examination || !board || !rollNumber || !electiveName
      || !/^\d{4}$/.test(yearText) || year < 1950 || year > new Date().getFullYear()) {
      return NextResponse.json({ error: "Complete all Class X school and examination details." }, { status: 400 });
    }
    const marksInput = typeof classX.marks === "object" && classX.marks !== null
      ? classX.marks as Record<string, unknown>
      : {};
    const marks: Record<string, number> = {};
    for (const [field, label] of [
      ["english", "English marks"],
      ["mil", "MIL marks"],
      ["mathematics", "Mathematics marks"],
      ["science", "Science marks"],
      ["socialScience", "Social Science marks"],
      ["elective", "Elective subject marks"],
    ]) {
      const value = marksInput[field];
      if (typeof value !== "string" || !value.trim()) {
        return NextResponse.json({ error: `${label} is required.` }, { status: 400 });
      }
      const mark = Number(value);
      if (!Number.isFinite(mark) || mark < 0 || mark > 100) {
        return NextResponse.json({ error: `${label} must be between 0 and 100.` }, { status: 400 });
      }
      marks[field] = mark;
    }
    classXDetails = { institute, examination, board, year, rollNumber, electiveName, marks };

    if (!Array.isArray(body.streamSubjects) || body.streamSubjects.some((subject) => typeof subject !== "string")) {
      return NextResponse.json({ error: "Choose the required subjects for your selected stream." }, { status: 400 });
    }
    streamSubjects = body.streamSubjects as string[];
    if (requestedStream === "ARTS") {
      if (streamSubjects.length !== 4 || new Set(streamSubjects).size !== 4
        || streamSubjects.some((subject) => !ARTS_SUBJECTS.includes(subject))) {
        return NextResponse.json({ error: "Choose exactly four valid Arts subjects." }, { status: 400 });
      }
    } else if (requestedStream === "SCIENCE") {
      const language = stringValue(body, "scienceLanguage", 30);
      const optional = stringValue(body, "scienceOptional", 40);
      if (!["MIL", "Alternate English"].includes(language) || !["Biology", "Computer Science"].includes(optional)
        || streamSubjects.length !== 5
        || new Set(streamSubjects).size !== 5
        || !["Physics", "Chemistry", "Mathematics", language, optional].every((subject) => streamSubjects.includes(subject))) {
        return NextResponse.json({ error: "Choose a Science language and one optional subject." }, { status: 400 });
      }
      streamSubjects = ["Physics", "Chemistry", "Mathematics", language, optional];
    } else {
      if (streamSubjects.length !== 2 || new Set(streamSubjects).size !== 2
        || streamSubjects.some((subject) => !COMMERCE_SUBJECTS.includes(subject))) {
        return NextResponse.json({ error: "Choose exactly two valid Commerce optional subjects." }, { status: 400 });
      }
      streamSubjects = ["Accountancy", "Business Studies", ...streamSubjects];
    }
  }

  const schoolQuery = await service.from("schools").select("id").eq("id", schoolId).eq("active", true).maybeSingle();
  if (schoolQuery.error) return NextResponse.json({ error: schoolQuery.error.message }, { status: 500 });
  if (!schoolQuery.data) return NextResponse.json({ error: "Choose an active school." }, { status: 400 });
  const { fee, error: feeError } = await findAdmissionFee(service, schoolId, storedClass);
  if (feeError) return NextResponse.json({ error: feeError }, { status: 500 });

  const paymentMethod = stringValue(body, "paymentMethod", 20).toLowerCase();
  const referenceNumber = stringValue(body, "referenceNumber", 100);
  if (fee && Number(fee.amount) > 0) {
    if (!["gpay", "paytm", "phonepe", "cash"].includes(paymentMethod)) {
      return NextResponse.json({ error: "Select a payment method for the configured admission fee." }, { status: 400 });
    }
    if (paymentMethod !== "cash" && !referenceNumber) {
      return NextResponse.json({ error: "Enter the UPI transaction reference number." }, { status: 400 });
    }
  } else if (paymentMethod || referenceNumber || uploadTypes.includes("payment_proof")) {
    return NextResponse.json({ error: "Payment details are unavailable because no admission fee is configured for this class." }, { status: 400 });
  }
  if (uploadTypes.includes("payment_proof") && paymentMethod === "cash") {
    return NextResponse.json({ error: "Cash payments do not accept a payment proof upload." }, { status: 400 });
  }

  let totalSize = 0;
  const uploadedPaths: string[] = [];
  for (const upload of uploads) {
    const verified = await verifyStoredFile(service, upload);
    if (typeof verified === "string") {
      const cleanupError = await cleanupUploadPaths(service, uploads.map((item) => item.storagePath));
      return NextResponse.json({
        error: cleanupError ? `${verified} Temporary-file cleanup failed: ${cleanupError}` : verified,
      }, { status: cleanupError ? 500 : 400 });
    }
    totalSize += verified.size;
    uploadedPaths.push(upload.storagePath);
  }
  if (totalSize > MAX_TOTAL_FILE_SIZE) {
    const cleanupError = await cleanupUploadPaths(service, uploadedPaths);
    return NextResponse.json({
      error: cleanupError
        ? `The combined document upload size must be 30 MB or less. Temporary-file cleanup failed: ${cleanupError}`
        : "The combined document upload size must be 30 MB or less.",
    }, { status: cleanupError ? 500 : 400 });
  }

  const { data: existingAdmission, error: existingError } = await service
    .from("admissions")
    .select("id, status")
    .eq("upload_session", uploadSession)
    .maybeSingle();
  if (existingError) {
    const cleanupError = await cleanupUploadPaths(service, uploadedPaths);
    return NextResponse.json({
      error: cleanupError
        ? `Could not check the application status (${existingError.message}); temporary-file cleanup failed: ${cleanupError}`
        : existingError.message,
    }, { status: 500 });
  }
  if (existingAdmission) {
    return NextResponse.json({
      admissionId: existingAdmission.id,
      message: "Application received. The school office will review it and contact you.",
    }, { status: 201 });
  }

  const { data: admission, error: admissionError } = await service
    .from("admissions")
    .insert({
      school_id: schoolId,
      applicant_name: fullName,
      date_of_birth: dateOfBirth,
      phone,
      guardian_name: fatherName,
      guardian_phone: phone,
      requested_class: storedClass,
      requested_stream: requestedStream,
      father_name: fatherName,
      mother_name: motherName,
      gender,
      aadhaar_encrypted: encryptAadhaar(aadhaar, key),
      aadhaar_last4: aadhaar.slice(-4),
      caste_category: caste,
      email: email || null,
      address,
      pin_code: pinCode,
      father_guardian_income: fatherIncome,
      mother_guardian_income: motherIncome,
      transport_required: body.transportRequired === true,
      hostel_required: body.hostelRequired === true,
      upload_session: uploadSession,
      class_x_details: classXDetails,
      stream_subjects: streamSubjects,
      status: "pending",
    })
    .select("id")
    .single();
  if (admissionError || !admission) {
    const { data: duplicateAdmission, error: duplicateError } = await service
      .from("admissions")
      .select("id")
      .eq("upload_session", uploadSession)
      .maybeSingle();
    if (!duplicateError && duplicateAdmission) {
      return NextResponse.json({
        admissionId: duplicateAdmission.id,
        message: "Application received. The school office will review it and contact you.",
      }, { status: 201 });
    }
    const cleanupError = await cleanupUploadPaths(service, uploadedPaths);
    return NextResponse.json({
      error: cleanupError
        ? `The application could not be saved (${admissionError?.message ?? duplicateError?.message ?? "missing application record"}); uploaded documents could not be cleaned up (${cleanupError}).`
        : admissionError?.message ?? duplicateError?.message ?? "The application could not be saved.",
    }, { status: 500 });
  }

  const documentRows = uploads.map((upload) => ({
    admission_id: admission.id,
    document_type: upload.documentType,
    storage_path: upload.storagePath,
  }));
  const { error: documentError } = await service.from("admission_documents").insert(documentRows);
  if (documentError) {
    const cleanupError = await cleanupSubmission(service, admission.id, uploadedPaths);
    return NextResponse.json({
      error: cleanupError
        ? `Document details could not be saved (${documentError.message}); cleanup also failed (${cleanupError}). Contact the PACB administrator.`
        : `Document details could not be saved: ${documentError.message}`,
    }, { status: 500 });
  }

  if (fee && Number(fee.amount) > 0) {
    const proofPath = uploads.find((upload) => upload.documentType === "payment_proof")?.storagePath ?? null;
    const { error: paymentError } = await service.from("admission_payments").insert({
      admission_id: admission.id,
      school_id: schoolId,
      fee_structure_id: fee.id,
      amount: fee.amount,
      method: paymentMethod,
      reference_number: referenceNumber || null,
      proof_path: proofPath,
      status: "pending",
    });
    if (paymentError) {
      const cleanupError = await cleanupSubmission(service, admission.id, uploadedPaths);
      return NextResponse.json({
        error: cleanupError
          ? `Payment details could not be saved (${paymentError.message}); cleanup also failed (${cleanupError}). Contact the PACB administrator.`
          : `Payment details could not be saved: ${paymentError.message}`,
      }, { status: 500 });
    }
  }

  return NextResponse.json({
    admissionId: admission.id,
    message: "Application received. The school office will review it and contact you.",
  }, { status: 201 });
}
