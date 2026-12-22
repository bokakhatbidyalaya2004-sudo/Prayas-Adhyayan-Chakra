import "server-only";

type PageError = { message: string };

export async function fetchAllDepartmentRows<T>(
  queryPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PageError | null }>,
): Promise<{ data: T[] | null; error: PageError | null }> {
  const pageSize = 500;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await queryPage(from, from + pageSize - 1);
    if (error) return { data: null, error };
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return { data: rows, error: null };
  }
}

export function parseDepartmentAmount(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const text = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const amount = Number(text);
  return Number.isFinite(amount) && amount <= 999999999999.99 ? amount : null;
}

export function isDepartmentUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function departmentRpcErrorStatus(message: string): number {
  if (/only an active superadmin|active department administrator|ordered department|requested department/i.test(message)) return 403;
  if (/not found/i.test(message)) return 404;
  if (/enter a positive|choose approved|choose an active|choose another active department|choose a source department|cannot be negative/i.test(message)) return 400;
  if (/exceeds|inactive|pending|already|different destination|must be active/i.test(message)) return 409;
  if (/duplicate key|unique constraint/i.test(message)) return 409;
  return 500;
}
