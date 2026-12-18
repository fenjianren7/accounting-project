import { NextRequest, NextResponse } from "next/server";
import { JournalStatus } from "@prisma/client";
import { handleApiError, requireRole } from "@/lib/auth";
import { createJournalSchema } from "@/lib/validators/schemas";
import { createJournal, listJournals } from "@/services/accounting/journal.service";

export async function GET(request: NextRequest) {
  try {
    await requireRole(["ADMIN", "ACCOUNTANT", "VIEWER"]);
    const sp = request.nextUrl.searchParams;
    const statusParam = sp.get("status") || "ALL";
    const status =
      statusParam === "DRAFT" || statusParam === "POSTED" || statusParam === "VOID"
        ? (statusParam as JournalStatus)
        : "ALL";

    const journals = await listJournals({
      status,
      startDate: sp.get("startDate") || undefined,
      endDate: sp.get("endDate") || undefined,
      search: sp.get("search") || undefined,
    });
    return NextResponse.json({ journals });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireRole(["ADMIN", "ACCOUNTANT"]);
    const body = await request.json();
    const parsed = createJournalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data jurnal tidak valid." },
        { status: 400 }
      );
    }

    const journal = await createJournal(parsed.data, actor.id);
    return NextResponse.json({ journal }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
