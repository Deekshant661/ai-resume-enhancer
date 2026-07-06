import { NextResponse } from "next/server";
import { isHistoryEnabled, listOptimizations } from "@/lib/history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isHistoryEnabled()) {
    return NextResponse.json({ enabled: false, entries: [] });
  }
  const entries = await listOptimizations();
  return NextResponse.json({ enabled: true, entries });
}
