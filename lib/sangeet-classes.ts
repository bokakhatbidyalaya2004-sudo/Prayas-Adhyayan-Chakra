export const SANGEET_CLASS_OPTIONS = [
  "PP-I",
  "PP-II",
  "Prathama",
  "Madhyama Part-1",
  "Madhyama Part-2",
  "Visharad Part-1",
  "Visharad Part-2",
];

export const SANGEET_INSTRUMENT_OPTIONS = ["Tabla", "Vocal", "Violin", "Sattriya"];

export function sangeetClassProgression(className: string): string[] {
  const normalizedClassName = className.trim().toLowerCase();
  const currentClassIndex = SANGEET_CLASS_OPTIONS.findIndex(
    (courseClass) => courseClass.toLowerCase() === normalizedClassName,
  );
  return currentClassIndex >= 0 ? SANGEET_CLASS_OPTIONS.slice(currentClassIndex) : [className];
}
