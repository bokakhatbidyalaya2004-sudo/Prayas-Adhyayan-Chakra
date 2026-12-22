import { NextRequest, NextResponse } from "next/server";
import {
  departmentRpcErrorStatus,
  fetchAllDepartmentRows,
  isDepartmentUuid,
  parseDepartmentAmount,
} from "@/lib/department-fund-api";
import { getRequestActor } from "@/lib/auth/request-actor";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

type LedgerEntry = {
  id: string;
  entry_type: string;
  amount: number | string;
  description: string;
  category: string | null;
  payment_method: string | null;
  expense_date: string | null;
  fund_source: string | null;
  reference_type: string | null;
  reference_id: string | null;
  created_at: string;
};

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

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function GET(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (actor.role !== "department_admin" || !actor.department_id) {
    return NextResponse.json({ error: "Department administrator access is required." }, { status: 403 });
  }

  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Department fund access is not configured." }, { status: 503 });

  const { data: department, error: departmentError } = await service
    .from("departments")
    .select("id, name, code, description, administrator_name, login_username, opening_balance, fund_source, active")
    .eq("id", actor.department_id)
    .eq("active", true)
    .maybeSingle();
  if (departmentError) return NextResponse.json({ error: departmentError.message }, { status: 500 });
  if (!department) return NextResponse.json({ error: "Your department account is not active." }, { status: 403 });

  const [ledger, requests, transfers, expenseRequests, departments] = await Promise.all([
    fetchAllDepartmentRows((from, to) => service
      .from("department_ledger_entries")
      .select("id, entry_type, amount, description, category, payment_method, expense_date, fund_source, reference_type, reference_id, created_at")
      .eq("department_id", actor.department_id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to)),
    fetchAllDepartmentRows((from, to) => service
      .from("department_fund_requests")
      .select("id, amount, purpose, status, review_note, created_at, reviewed_at")
      .eq("department_id", actor.department_id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to)),
    fetchAllDepartmentRows((from, to) => service
      .from("department_transfers")
      .select("id, from_department_id, to_department_id, amount, purpose, status, review_note, created_at, reviewed_at")
      .or(`from_department_id.eq.${actor.department_id},to_department_id.eq.${actor.department_id}`)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to)),
    fetchAllDepartmentRows((from, to) => service
      .from("department_expense_requests")
      .select("id, description, category, amount, payment_method, expense_date, status, review_note, created_at, reviewed_at")
      .eq("department_id", actor.department_id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to)),
    service.from("departments").select("id, name, active").order("name"),
  ]);
  const pagedError = [ledger, requests, transfers, expenseRequests].find((result) => result.error)?.error;
  if (pagedError) return NextResponse.json({ error: pagedError.message }, { status: 500 });
  if (departments.error) return NextResponse.json({ error: departments.error.message }, { status: 500 });

  const ledgerRows = (ledger.data ?? []) as LedgerEntry[];
  const namesById = new Map((departments.data ?? []).map((item) => [item.id, item.name]));
  const ledgerBalance = ledgerRows.reduce((balance, entry) => {
    const amount = Number(entry.amount);
    return balance + (["opening_balance", "allocation", "transfer_in"].includes(entry.entry_type) ? amount : -amount);
  }, 0);
  return NextResponse.json({
    department,
    ledger: ledgerRows,
    requests: requests.data ?? [],
    expenseRequests: expenseRequests.data ?? [],
    transfers: (transfers.data ?? []).map((transfer) => ({
      ...transfer,
      from_department_name: namesById.get(transfer.from_department_id) ?? "Department",
      to_department_name: namesById.get(transfer.to_department_id) ?? "Department",
    })),
    peers: (departments.data ?? [])
      .filter((item) => item.active && item.id !== actor.department_id)
      .map(({ id, name }) => ({ id, name })),
    availableBalance: ledgerBalance,
  });
}

export async function POST(request: NextRequest) {
  const { actor, error: actorError, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error: actorError }, { status });
  if (actor.role !== "department_admin" || !actor.department_id) {
    return NextResponse.json({ error: "Department administrator access is required." }, { status: 403 });
  }

  const service = createSupabaseServiceClient();
  if (!service) return NextResponse.json({ error: "Department fund actions are not configured." }, { status: 503 });
  const body = await requestBody(request);
  if (!body || typeof body.action !== "string") {
    return NextResponse.json({ error: "Choose a valid department fund action." }, { status: 400 });
  }

  if (body.action === "request_fund") {
    const amount = parseDepartmentAmount(body.amount);
    const purpose = typeof body.purpose === "string" ? body.purpose.trim() : "";
    if (amount === null || amount <= 0 || !purpose || purpose.length > 500) {
      return NextResponse.json({ error: "Enter a positive amount and request purpose." }, { status: 400 });
    }
    const { error } = await service.rpc("submit_department_fund_request", {
      p_actor_id: actor.id,
      p_amount: amount,
      p_purpose: purpose,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: departmentRpcErrorStatus(error.message) });
    return NextResponse.json({ message: "Fund request submitted for Super Admin review." }, { status: 201 });
  }

  if (body.action === "record_expense") {
    const amount = parseDepartmentAmount(body.amount);
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const paymentMethod = typeof body.paymentMethod === "string" ? body.paymentMethod : "";
    const expenseDate = validDate(body.expenseDate) ? body.expenseDate : null;
    if (amount === null || amount <= 0 || !description || description.length > 500
        || !category || category.length > 120 || !["cash", "bank", "upi", "card"].includes(paymentMethod)
        || !expenseDate) {
      return NextResponse.json({ error: "Enter a valid expense description, category, amount, payment method, and date." }, { status: 400 });
    }
    const { error } = await service.rpc("record_department_expense", {
      p_actor_id: actor.id,
      p_description: description,
      p_category: category,
      p_amount: amount,
      p_payment_method: paymentMethod,
      p_expense_date: expenseDate,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: departmentRpcErrorStatus(error.message) });
    return NextResponse.json({ message: "Expense submitted for Super Admin approval." }, { status: 201 });
  }

  if (body.action === "request_transfer") {
    const destinationId = typeof body.toDepartmentId === "string" ? body.toDepartmentId : "";
    const amount = parseDepartmentAmount(body.amount);
    const purpose = typeof body.purpose === "string" ? body.purpose.trim() : "";
    if (!isDepartmentUuid(destinationId) || amount === null || amount <= 0 || !purpose || purpose.length > 500) {
      return NextResponse.json({ error: "Choose a destination department and enter a positive amount and purpose." }, { status: 400 });
    }
    const { error } = await service.rpc("submit_department_transfer", {
      p_actor_id: actor.id,
      p_to_department_id: destinationId,
      p_amount: amount,
      p_purpose: purpose,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: departmentRpcErrorStatus(error.message) });
    return NextResponse.json({ message: "Outgoing transfer submitted for Super Admin authorization." }, { status: 201 });
  }

  if (body.action === "send_transfer" || body.action === "receive_transfer") {
    const transferId = typeof body.transferId === "string" ? body.transferId : "";
    if (!isDepartmentUuid(transferId)) {
      return NextResponse.json({ error: "Choose a valid transfer." }, { status: 400 });
    }
    const { error } = await service.rpc(
      body.action === "send_transfer" ? "send_department_transfer" : "receive_department_transfer",
      { p_actor_id: actor.id, p_transfer_id: transferId },
    );
    if (error) return NextResponse.json({ error: error.message }, { status: departmentRpcErrorStatus(error.message) });
    return NextResponse.json({
      message: body.action === "send_transfer"
        ? "Funds sent to the requesting department."
        : "Receipt confirmed and the transfer completed.",
    });
  }

  return NextResponse.json({ error: "Unsupported department fund action." }, { status: 400 });
}
