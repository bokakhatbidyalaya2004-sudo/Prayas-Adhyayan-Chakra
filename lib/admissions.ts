export function matchesAdmissionClass(sectionClass: string, requestedClass: string): boolean {
  const normalize = (value: string) => value
    .trim()
    .replace(/^class\s+/i, "")
    .replace(/[\s_-]+/g, "")
    .toUpperCase();
  return normalize(sectionClass) === normalize(requestedClass);
}
