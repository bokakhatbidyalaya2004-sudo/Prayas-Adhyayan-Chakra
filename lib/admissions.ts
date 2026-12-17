export const NEW_ADMISSION_CLASSES = [
  "Ankur", "Sopan", "Kuhi", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX",
  "XI-SCIENCE", "XI-COMMERCE", "XI-ARTS",
] as const;

export type AdmissionStream = "SCIENCE" | "COMMERCE" | "ARTS";

export function isNewAdmissionClass(className: string): boolean {
  return (NEW_ADMISSION_CLASSES as readonly string[]).includes(className);
}

export function getAdmissionStream(className: string): AdmissionStream | null {
  if (className === "XI-SCIENCE") return "SCIENCE";
  if (className === "XI-COMMERCE") return "COMMERCE";
  if (className === "XI-ARTS") return "ARTS";
  return null;
}

export function matchesAdmissionClass(sectionClass: string, requestedClass: string): boolean {
  const normalize = (value: string) => value
    .trim()
    .replace(/^class\s+/i, "")
    .replace(/[\s_-]+/g, "")
    .toUpperCase();
  const sectionName = normalize(sectionClass);
  const requestedName = normalize(requestedClass);
  const isStreamClass = /^XI-(SCIENCE|COMMERCE|ARTS)$/i.test(requestedClass.trim());
  return sectionName === requestedName || (isStreamClass && sectionName === "XI");
}
