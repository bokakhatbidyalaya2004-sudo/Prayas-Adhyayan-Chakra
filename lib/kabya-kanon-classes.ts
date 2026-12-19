export const KABYA_KANON_CLASS_OPTIONS = [
  "PP-1",
  "PP-2",
  "PP-3",
  "Primary",
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "5th Year",
  "6th Year",
  "7th Year",
];

export function kabyaKanonClassProgression(className: string): string[] {
  const normalizedClassName = className.trim().toLowerCase();
  const classIndex = KABYA_KANON_CLASS_OPTIONS.findIndex(
    (courseClass) => courseClass.toLowerCase() === normalizedClassName,
  );
  return classIndex >= 0 ? KABYA_KANON_CLASS_OPTIONS.slice(classIndex) : [className];
}