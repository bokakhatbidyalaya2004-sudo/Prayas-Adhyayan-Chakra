export const CHITRAKALA_CLASS_OPTIONS = [
  "MOTIVATION-I", "MOTIVATION-II", "MOTIVATION-III",
  "PP-I", "PP-II", "PP-III",
  "DIPLOMA-1st YEAR", "DIPLOMA-2nd YEAR", "DIPLOMA-3rd YEAR", "DIPLOMA-4th YEAR", "DIPLOMA-5th YEAR",
  "CONDENCE-1st YEAR", "CONDENCE-2nd YEAR",
];

const CHITRAKALA_CLASS_TRACKS = [
  CHITRAKALA_CLASS_OPTIONS.slice(0, 3),
  CHITRAKALA_CLASS_OPTIONS.slice(3, 6),
  CHITRAKALA_CLASS_OPTIONS.slice(6, 11),
  CHITRAKALA_CLASS_OPTIONS.slice(11, 13),
];

export function chitrakalaClassProgression(className: string): string[] {
  const normalizedClassName = className.trim().toUpperCase();
  const track = CHITRAKALA_CLASS_TRACKS.find((classes) =>
    classes.some((courseClass) => courseClass.toUpperCase() === normalizedClassName),
  );
  const currentClassIndex = track?.findIndex((courseClass) => courseClass.toUpperCase() === normalizedClassName) ?? -1;
  return track && currentClassIndex >= 0 ? track.slice(currentClassIndex) : [className];
}

export function chitrakalaClassForAcademicYear(
  currentClass: string,
  currentAcademicStartYear: number,
  scheduledAcademicStartYear: number,
): string | null {
  const progressionIndex = scheduledAcademicStartYear - currentAcademicStartYear;
  return chitrakalaClassProgression(currentClass)[progressionIndex] ?? null;
}
