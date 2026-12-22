import {
  Banknote,
  BookOpen,
  Building2,
  CalendarDays,
  CircleDollarSign,
  ClipboardCheck,
  GraduationCap,
  Landmark,
  Palette,
  Trophy,
  UserRound,
  Zap,
} from "lucide-react";

export const SCHOOL_FEE_BREAKDOWN_CATEGORIES = [
  { value: "admission", label: "ADMISSION", icon: Banknote },
  { value: "exam", label: "EXAM", icon: ClipboardCheck },
  { value: "training", label: "TRAINING", icon: GraduationCap },
  { value: "library_science_laboratory", label: "LIBRARY & SCIENCE LABORATORY", icon: BookOpen },
  { value: "annual_function", label: "ANNUAL FUNCTION", icon: CalendarDays },
  { value: "development", label: "DEVELOPMENT", icon: Building2 },
  { value: "co_curriculum", label: "CO-CURRICULUM", icon: Palette },
  { value: "sports", label: "SPORTS", icon: Trophy },
  { value: "id", label: "ID", icon: UserRound },
  { value: "office", label: "OFFICE", icon: Landmark },
  { value: "electricity", label: "ELECTRICITY", icon: Zap },
] as const;

export type SchoolFeeBreakdownCategory = (typeof SCHOOL_FEE_BREAKDOWN_CATEGORIES)[number]["value"];
export { CircleDollarSign as SchoolFeeTotalIcon };
