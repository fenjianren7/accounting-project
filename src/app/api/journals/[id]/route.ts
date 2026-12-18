import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { createJournalSchema } from "@/lib/validators/schemas";
import { deleteDraftJournal, updateDraftJournal } from "@/services/accounting/journal.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRole(["ADMIN", "ACCOUNTANT"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = createJournalSchema.omit({ postImmediately: true }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data jurnal tidak valid." },
        { status: 400 }
      );
    }

    const journal = await updateDraftJournal(id, parsed.data, actor.id);
    return NextResponse.json({ journal });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRole(["ADMIN", "ACCOUNTANT"]);
    const { id } = await context.params;
    await deleteDraftJournal(id, actor.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
