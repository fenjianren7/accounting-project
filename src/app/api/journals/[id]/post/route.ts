import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { postJournal } from "@/services/accounting/journal.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRole(["ADMIN", "ACCOUNTANT"]);
    const { id } = await context.params;
    const journal = await postJournal(id, actor.id);
    return NextResponse.json({ journal });
  } catch (error) {
    return handleApiError(error);
  }
}
