import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

export type RequestActor = {
  id: string;
  role: string;
  school_id: string | null;
  wing_id: string | null;
  department_id: string | null;
  active: boolean;
};

export async function getRequestActor(request: NextRequest): Promise<
  | { actor: RequestActor; error: null; status: 200 }
  | { actor: null; error: string; status: 401 | 403 | 500 }
> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !anonKey) {
    return { actor: null, error: "Account management is not configured.", status: 500 };
  }

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return { actor: null, error: "Sign in is required.", status: 401 };

  const authClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !userData.user) {
    return { actor: null, error: "Your session is invalid or has expired.", status: 401 };
  }

  const { data: profile, error: profileError } = await authClient
    .from("profiles")
    .select("id, role, school_id, wing_id, active")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profileError) {
    return { actor: null, error: "Could not verify your account permissions.", status: 500 };
  }
  if (!profile || !profile.active) {
    return { actor: null, error: "This account is not active.", status: 403 };
  }

  let departmentId: string | null = null;
  if (profile.role === "department_admin") {
    const { data: departmentProfile, error: departmentProfileError } = await authClient
      .from("profiles")
      .select("department_id")
      .eq("id", userData.user.id)
      .maybeSingle();
    if (departmentProfileError) {
      return { actor: null, error: "Could not verify your department account.", status: 500 };
    }
    departmentId = departmentProfile?.department_id ?? null;
  }

  return {
    actor: {
      id: profile.id,
      role: profile.role,
      school_id: profile.school_id,
      wing_id: profile.wing_id,
      department_id: departmentId,
      active: profile.active,
    },
    error: null,
    status: 200,
  };
}
