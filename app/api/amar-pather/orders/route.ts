import { NextRequest, NextResponse } from "next/server";
import { getRequestActor } from "@/lib/auth/request-actor";

export async function POST(request: NextRequest) {
  const { actor, error, status } = await getRequestActor(request);
  if (!actor) return NextResponse.json({ error }, { status });
  if (actor.role !== "customer") {
    return NextResponse.json({ error: "Sign in with a customer account to place an order." }, { status: 403 });
  }

  return NextResponse.json(
    { error: "Checkout is unavailable until SBI Pay is integrated. Cash on delivery and manual UPI are not accepted." },
    { status: 503 },
  );
}
