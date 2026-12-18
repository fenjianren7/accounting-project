import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { voidJournalSchema } from "@/lib/validators/schemas";
import { voidJournal } from "@/services/accounting/journal.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRole(["ADMIN", "ACCOUNTANT"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = voidJournalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Alasan void wajib diisi." },
        { status: 400 }
      );
    }

    const journal = await voidJournal(id, parsed.data.reason, actor.id);
    return NextResponse.json({ journal });
  } catch (error) {
    return handleApiError(error);
  }
}
