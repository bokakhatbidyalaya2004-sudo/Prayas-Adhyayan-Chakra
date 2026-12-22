import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { departmentAuthEmail, normalizeDepartmentUsername } from "@/lib/department-auth";
import {
  departmentRpcErrorStatus,
  fetchAllDepartmentRows,
  isDepartmentUuid,
  parseDepartmentAmount,
} from "@/lib/department-fund-api";
import { getRequestActor } from "@/lib/auth/request-actor";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

type DepartmentRecord = {
  id: string;
  name: string;
  code: string;
  description: string;
  administrator_name: string;
  login_username: string;
  opening_balance: number | string;
  fund_source: string | null;
  active: boolean;
  created_at: string;
};

function departmentMigrationResponse(error: { code?: string; message?: string }): NextResponse | null {
  const missingSchema = ["PGRST202", "PGRST204", "PGRST205", "42P01", "42703", "42883"]
    .includes(error.code ?? "")
    || /schema cache|does not exist/i.test(error.message ?? "");
  if (!missingSchema) return null;
  return NextResponse.json({
    error: "Department Fund Management is not set up in Supabase. Run supabase/department_fund_management_migration.sql after supabase/portal_migration.sql, then run supabase/department_fund_workflow_migration.sql and retry.",
  }, { status: 503 });
}

function generatedDepartmentCode(name: string): string {
  const prefix = name.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7) || "DEPT";
  return `${prefix}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

function departmentCode(value: unknown, name: string): string | null {
  if (typeof value !== "string" || !value.trim()) return generatedDepartmentCode(name);
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{0,14}$/.test(code) ? code : null;
}

async function requestBody(request: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return body && typeof body === "object" && !Array.isArray(body)
      ? body as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (actor.role !== "superadmin") {
    return NextResponse.json({ error: "Only a superadmin can view department funds." }, { status: 403 });
  }

  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Department fund management is not configured." }, { status: 503 });

  const departmentId = new URL(request.url).searchParams.get("departmentId");
  if (departmentId) {
    if (!isDepartmentUuid(departmentId)) {
      return NextResponse.json({ error: "Choose a valid department." }, { status: 400 });
    }

    const { data: department, error: departmentError } = await service
      .from("departments")
      .select("id, name, code, description, administrator_name, login_username, opening_balance, fund_source, active, created_at")
      .eq("id", departmentId)
      .maybeSingle();
    if (departmentError) {
      return departmentMigrationResponse(departmentError)
        ?? NextResponse.json({ error: departmentError.message }, { status: 500 });
    }
    if (!department) return NextResponse.json({ error: "Department was not found." }, { status: 404 });

    const [ledger, requests, transfers, expenseRequests, departmentNames] = await Promise.all([
      fetchAllDepartmentRows((from, to) => service
        .from("department_ledger_entries")
        .select("id, entry_type, amount, description, category, payment_method, expense_date, fund_source, reference_type, reference_id, created_at")
        .eq("department_id", departmentId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to)),
      fetchAllDepartmentRows((from, to) => service
        .from("department_fund_requests")
        .select("id, department_id, amount, purpose, status, review_note, created_at, reviewed_at")
        .eq("department_id", departmentId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to)),
      fetchAllDepartmentRows((from, to) => service
        .from("department_transfers")
        .select("id, from_department_id, to_department_id, amount, purpose, status, review_note, created_at, reviewed_at")
        .or(`from_department_id.eq.${departmentId},to_department_id.eq.${departmentId}`)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to)),
      fetchAllDepartmentRows((from, to) => service
        .from("department_expense_requests")
        .select("id, department_id, description, category, amount, payment_method, expense_date, status, review_note, created_at, reviewed_at")
        .eq("department_id", departmentId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to)),
      service.from("departments").select("id, name"),
    ]);

    const failed = [ledger, requests, transfers, expenseRequests].find((result) => result.error);
    if (failed?.error) {
      return departmentMigrationResponse(failed.error)
        ?? NextResponse.json({ error: failed.error.message }, { status: 500 });
    }
    if (departmentNames.error) {
      return departmentMigrationResponse(departmentNames.error)
        ?? NextResponse.json({ error: departmentNames.error.message }, { status: 500 });
    }
    const { data: peers, error: peersError } = await service
      .from("departments")
      .select("id, name")
      .eq("active", true)
      .neq("id", departmentId)
      .order("name");
    if (peersError) {
      return departmentMigrationResponse(peersError)
        ?? NextResponse.json({ error: peersError.message }, { status: 500 });
    }
    const namesById = new Map((departmentNames.data ?? []).map((item) => [item.id, item.name]));

    return NextResponse.json({
      department,
      ledger: ledger.data ?? [],
      requests: requests.data ?? [],
      expenseRequests: expenseRequests.data ?? [],
      transfers: (transfers.data ?? []).map((transfer) => ({
        ...transfer,
        from_department_name: namesById.get(transfer.from_department_id) ?? "Department",
        to_department_name: namesById.get(transfer.to_department_id) ?? "Department",
      })),
      peers: peers ?? [],
    });
  }

  const [{ data: departments, error: departmentsError }, { data: balances, error: balancesError }] = await Promise.all([
    service.from("departments")
      .select("id, name, code, description, administrator_name, login_username, opening_balance, fund_source, active, created_at")
      .order("name"),
    service.rpc("get_department_fund_balances", { p_actor_id: actor.id }),
  ]);
  if (departmentsError) {
    return departmentMigrationResponse(departmentsError)
      ?? NextResponse.json({ error: departmentsError.message }, { status: 500 });
  }
  if (balancesError) {
    return departmentMigrationResponse(balancesError)
      ?? NextResponse.json({ error: balancesError.message }, { status: 500 });
  }

  const [pendingRequests, pendingTransfers, pendingExpenses] = await Promise.all([
    fetchAllDepartmentRows((from, to) => service.from("department_fund_requests")
      .select("id, department_id, amount, purpose, created_at")
      .eq("status", "pending")
      .order("created_at")
      .order("id")
      .range(from, to)),
    fetchAllDepartmentRows((from, to) => service.from("department_transfers")
      .select("id, from_department_id, to_department_id, amount, purpose, created_at")
      .eq("status", "pending")
      .order("created_at")
      .order("id")
      .range(from, to)),
    fetchAllDepartmentRows((from, to) => service.from("department_expense_requests")
      .select("id, department_id, description, category, amount, payment_method, expense_date, created_at")
      .eq("status", "pending")
      .order("created_at")
      .order("id")
      .range(from, to)),
  ]);
  if (pendingRequests.error) {
    return departmentMigrationResponse(pendingRequests.error)
      ?? NextResponse.json({ error: pendingRequests.error.message }, { status: 500 });
  }
  if (pendingTransfers.error) {
    return departmentMigrationResponse(pendingTransfers.error)
      ?? NextResponse.json({ error: pendingTransfers.error.message }, { status: 500 });
  }
  if (pendingExpenses.error) {
    return departmentMigrationResponse(pendingExpenses.error)
      ?? NextResponse.json({ error: pendingExpenses.error.message }, { status: 500 });
  }

  const balanceByDepartment = new Map(
    ((balances ?? []) as Array<{ department_id: string; available_balance: number | string }>)
      .map((balance) => [balance.department_id, Number(balance.available_balance)]),
  );
  const departmentNames = new Map(
    ((departments ?? []) as DepartmentRecord[]).map((department) => [department.id, department.name]),
  );

  return NextResponse.json({
    departments: ((departments ?? []) as DepartmentRecord[]).map((department) => ({
      ...department,
      available_balance: balanceByDepartment.get(department.id) ?? 0,
    })),
    pendingRequests: (pendingRequests.data ?? []).map((item) => ({
      ...item,
      department_name: departmentNames.get(item.department_id) ?? "Department",
    })),
    pendingTransfers: (pendingTransfers.data ?? []).map((item) => ({
      ...item,
      from_department_name: departmentNames.get(item.from_department_id) ?? "Department",
      to_department_name: departmentNames.get(item.to_department_id) ?? "Department",
    })),
    pendingExpenses: (pendingExpenses.data ?? []).map((item) => ({
      ...item,
      department_name: departmentNames.get(item.department_id) ?? "Department",
    })),
  });
}

export async function POST(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (actor.role !== "superadmin") {
    return NextResponse.json({ error: "Only a superadmin can create departments." }, { status: 403 });
  }

  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Department account provisioning is not configured." }, { status: 503 });
  const body = await requestBody(request);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const administratorName = typeof body.administratorName === "string" ? body.administratorName.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const username = typeof body.loginUsername === "string" ? normalizeDepartmentUsername(body.loginUsername) : null;
  const password = typeof body.temporaryPassword === "string" ? body.temporaryPassword : "";
  const openingBalance = parseDepartmentAmount(body.openingBalance);
  const code = departmentCode(body.code, name);
  const fundSource = typeof body.fundSource === "string" ? body.fundSource.trim() : "";
  const active = body.active === undefined ? true : body.active;

  if (!name || name.length > 120 || !administratorName || administratorName.length > 120
      || description.length > 1000 || !username || !code || !password
      || password.length < 10 || password.length > 256 || openingBalance === null
      || typeof active !== "boolean" || fundSource.length > 160) {
    return NextResponse.json({
      error: "Enter a department name, valid code and username, administrator name, password of at least 10 characters, a non-negative opening balance, and valid optional details.",
    }, { status: 400 });
  }

  const authEmail = departmentAuthEmail(username);
  const { data: authData, error: authError } = await service.auth.admin.createUser({
    email: authEmail,
    email_confirm: true,
    password,
    user_metadata: { account_type: "department_admin", username },
  });
  if (authError || !authData.user) {
    return NextResponse.json({ error: authError?.message ?? "Department account could not be created." }, { status: 409 });
  }

  const { data: departmentId, error: createError } = await service.rpc("create_department_account", {
    p_actor_id: actor.id,
    p_user_id: authData.user.id,
    p_name: name,
    p_code: code,
    p_description: description,
    p_administrator_name: administratorName,
    p_login_username: username,
    p_auth_email: authEmail,
    p_opening_balance: openingBalance,
    p_fund_source: fundSource || null,
    p_active: active,
  });
  if (createError || !departmentId) {
    const cleanup = await service.auth.admin.deleteUser(authData.user.id);
    if (cleanup.error) {
      return NextResponse.json({
        error: `${createError?.message ?? "Department account could not be saved."} Account cleanup failed; contact support.`,
      }, { status: 500 });
    }
    if (createError) {
      const migrationResponse = departmentMigrationResponse(createError);
      if (migrationResponse) return migrationResponse;
    }
    return NextResponse.json(
      { error: createError?.message ?? "Department account could not be saved." },
      { status: departmentRpcErrorStatus(createError?.message ?? "") },
    );
  }

  return NextResponse.json({ departmentId, message: "Department and opening ledger entry created." }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (actor.role !== "superadmin") {
    return NextResponse.json({ error: "Only a superadmin can manage departments." }, { status: 403 });
  }

  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Department fund management is not configured." }, { status: 503 });
  const body = await requestBody(request);
  if (!body || typeof body.action !== "string") {
    return NextResponse.json({ error: "Choose a valid department action." }, { status: 400 });
  }

  if (body.action === "update") {
    const departmentId = typeof body.departmentId === "string" ? body.departmentId : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const administratorName = typeof body.administratorName === "string" ? body.administratorName.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const code = departmentCode(body.code, name);
    const fundSource = typeof body.fundSource === "string" ? body.fundSource.trim() : "";
    if (!isDepartmentUuid(departmentId) || !name || name.length > 120 || !administratorName
        || administratorName.length > 120 || description.length > 1000 || !code
        || fundSource.length > 160 || typeof body.active !== "boolean") {
      return NextResponse.json({ error: "Enter valid department details and status." }, { status: 400 });
    }
    const { error } = await service.rpc("update_department_account", {
      p_actor_id: actor.id,
      p_department_id: departmentId,
      p_name: name,
      p_code: code,
      p_description: description,
      p_administrator_name: administratorName,
      p_fund_source: fundSource || null,
      p_active: body.active,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: departmentRpcErrorStatus(error.message) });
    }
    return NextResponse.json({ message: "Department profile and account status updated." });
  }

  if (body.action === "reset_password") {
    const departmentId = typeof body.departmentId === "string" ? body.departmentId : "";
    const password = typeof body.temporaryPassword === "string" ? body.temporaryPassword : "";
    if (!isDepartmentUuid(departmentId) || password.length < 10 || password.length > 256) {
      return NextResponse.json({ error: "Choose a department and enter a password of at least 10 characters." }, { status: 400 });
    }
    const { data: department, error: departmentError } = await service
      .from("departments")
      .select("user_id")
      .eq("id", departmentId)
      .maybeSingle();
    if (departmentError) return NextResponse.json({ error: departmentError.message }, { status: 500 });
    if (!department?.user_id) return NextResponse.json({ error: "Department account was not found." }, { status: 404 });
    const { error } = await service.auth.admin.updateUserById(department.user_id, { password });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ message: "Department administrator password reset." });
  }

  if (body.action === "allocate_funds") {
    const departmentId = typeof body.departmentId === "string" ? body.departmentId : "";
    const amount = parseDepartmentAmount(body.amount);
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const fundSource = typeof body.fundSource === "string" ? body.fundSource.trim() : "";
    if (!isDepartmentUuid(departmentId) || amount === null || amount <= 0
        || !description || description.length > 500 || fundSource.length > 160) {
      return NextResponse.json({ error: "Enter a department, positive amount, and allocation description." }, { status: 400 });
    }
    const { error } = await service.rpc("allocate_department_funds", {
      p_actor_id: actor.id,
      p_department_id: departmentId,
      p_amount: amount,
      p_description: description,
      p_fund_source: fundSource || null,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: departmentRpcErrorStatus(error.message) });
    return NextResponse.json({ message: "Funds allocated and recorded in the ledger." });
  }

  if (body.action === "review_fund_request" || body.action === "review_transfer"
      || body.action === "review_expense_request") {
    const requestId = typeof body.requestId === "string" ? body.requestId : "";
    const transferId = typeof body.transferId === "string" ? body.transferId : "";
    const expenseRequestId = typeof body.expenseRequestId === "string" ? body.expenseRequestId : "";
    const decision = body.decision === "approved" || body.decision === "rejected" ? body.decision : "";
    const reviewNote = typeof body.reviewNote === "string" ? body.reviewNote.trim() : "";
    if ((body.action === "review_fund_request" && !isDepartmentUuid(requestId))
        || (body.action === "review_transfer" && !isDepartmentUuid(transferId))
        || (body.action === "review_expense_request" && !isDepartmentUuid(expenseRequestId))
        || !decision || reviewNote.length > 500) {
      return NextResponse.json({ error: "Choose a valid pending request or transfer and a review decision." }, { status: 400 });
    }
    const sourceDepartmentId = typeof body.sourceDepartmentId === "string" ? body.sourceDepartmentId : "";
    if (body.action === "review_fund_request" && decision === "approved"
        && !isDepartmentUuid(sourceDepartmentId)) {
      return NextResponse.json({ error: "Choose a source department for the fund order." }, { status: 400 });
    }
    const { error } = body.action === "review_fund_request"
      ? await service.rpc("review_department_fund_request", {
        p_actor_id: actor.id,
        p_request_id: requestId,
        p_decision: decision,
        p_source_department_id: sourceDepartmentId || null,
        p_review_note: reviewNote || null,
      })
      : body.action === "review_expense_request"
        ? await service.rpc("review_department_expense_request", {
          p_actor_id: actor.id,
          p_request_id: expenseRequestId,
          p_decision: decision,
          p_review_note: reviewNote || null,
        })
        : await service.rpc("review_department_transfer", {
        p_actor_id: actor.id,
        p_transfer_id: transferId,
        p_decision: decision,
        p_review_note: reviewNote || null,
      });
    if (error) return NextResponse.json({ error: error.message }, { status: departmentRpcErrorStatus(error.message) });
    return NextResponse.json({
      message: body.action === "review_fund_request"
        ? decision === "approved" ? "Fund request approved and ordered from the selected department." : "Fund request rejected."
        : body.action === "review_expense_request"
          ? `Department expense ${decision}.`
          : `Department transfer ${decision}.`,
    });
  }

  return NextResponse.json({ error: "Unsupported department action." }, { status: 400 });
}
