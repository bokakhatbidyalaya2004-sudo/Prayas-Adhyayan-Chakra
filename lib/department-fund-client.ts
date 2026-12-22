"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type ApiResult = { error?: string; message?: string };

export async function departmentFundRequest<T extends object>(
  path: string,
  method: "GET" | "POST" | "PATCH",
  body?: Record<string, unknown>,
): Promise<T> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Department fund access is not configured.");
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new Error(error?.message ?? "Sign in again to continue.");

  const response = await fetch(path, {
    method,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json() as T & ApiResult;
  if (!response.ok) throw new Error(result.error ?? "The department fund request could not be completed.");
  return result;
}
