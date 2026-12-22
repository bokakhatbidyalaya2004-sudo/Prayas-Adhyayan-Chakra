export const SCHOOL_FEE_CLASS_OPTIONS = [
  "Ankur", "Sopan", "Kuhi", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
];

export function schoolFeeClassForAcademicOffset(currentClass: string, yearOffset: number): string | null {
  const seniorClass = /^(XI|XII)-(SCIENCE|ARTS|COMMERCE)$/i.exec(currentClass.trim());
  if (seniorClass) {
    const stream = seniorClass[2].toUpperCase();
    const currentGradeIndex = seniorClass[1].toUpperCase() === "XI" ? 13 : 14;
    const targetGradeIndex = currentGradeIndex + yearOffset;
    if (targetGradeIndex >= 0 && targetGradeIndex < SCHOOL_FEE_CLASS_OPTIONS.length) {
      return SCHOOL_FEE_CLASS_OPTIONS[targetGradeIndex];
    }
    if (targetGradeIndex === 13) return `XI-${stream}`;
    if (targetGradeIndex === 14) return `XII-${stream}`;
    return null;
  }

  const currentGradeIndex = SCHOOL_FEE_CLASS_OPTIONS.findIndex(
    (grade) => grade.toLowerCase() === currentClass.trim().toLowerCase(),
  );
  if (currentGradeIndex < 0) return yearOffset === 0 ? currentClass : null;
  const targetGradeIndex = currentGradeIndex + yearOffset;
  return targetGradeIndex >= 0 && targetGradeIndex < SCHOOL_FEE_CLASS_OPTIONS.length
    ? SCHOOL_FEE_CLASS_OPTIONS[targetGradeIndex]
    : null;
}
