export const MONTHLY_FEE_DUE_DAY = 5;
export const MONTHLY_LATE_FINE_PER_DAY = 5;

export function schoolMonthlyFeeWindowStartYear(year: number, month: number, day: number): number {
  return month < 3 || (month === 3 && day <= MONTHLY_FEE_DUE_DAY) ? year : year + 1;
}

export function schoolCalendarDate(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  return {
    year,
    month,
    day,
    date: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
  };
}

export function monthlyFeeDueDate(year: number, month: number): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(MONTHLY_FEE_DUE_DAY, lastDay);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function monthlyLateFine(
  dueDate: string,
  today: string,
  enrollmentDate?: string,
): { days: number; amount: number } {
  const dueParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDate);
  const enrollmentParts = enrollmentDate ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(enrollmentDate) : null;
  if (
    dueParts
    && enrollmentParts
    && dueParts[1] === enrollmentParts[1]
    && dueParts[2] === enrollmentParts[2]
    && Number(enrollmentParts[3]) > Number(dueParts[3])
  ) {
    return { days: 0, amount: 0 };
  }
  const dueTime = Date.parse(`${dueDate}T00:00:00Z`);
  const todayTime = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(dueTime) || !Number.isFinite(todayTime) || todayTime <= dueTime) {
    return { days: 0, amount: 0 };
  }
  const days = Math.floor((todayTime - dueTime) / 86_400_000);
  return { days, amount: days * MONTHLY_LATE_FINE_PER_DAY };
}

export function marchAnnualFeeDueYear(year: number, month: number): number {
  return month >= 4 ? year + 1 : year;
}

export function marchAnnualFeeDueDate(year: number): string {
  return `${year}-03-31`;
}

export function academicStartYearForDate(date: string): number | null {
  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(date);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!year || month < 1 || month > 12) return null;
  return month >= 4 ? year : year - 1;
}
