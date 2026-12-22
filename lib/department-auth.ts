const DEPARTMENT_USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const DEPARTMENT_AUTH_DOMAIN = "department.pacb.invalid";

export function normalizeDepartmentUsername(value: string): string | null {
  const username = value.trim().toLowerCase();
  return DEPARTMENT_USERNAME_PATTERN.test(username) ? username : null;
}

export function departmentAuthEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${DEPARTMENT_AUTH_DOMAIN}`;
}
