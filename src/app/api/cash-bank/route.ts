import { NextRequest, NextResponse } from "next/server";
import { CashBankKind } from "@prisma/client";
import { handleApiError, requireRole } from "@/lib/auth";
import { createCashBankTxSchema } from "@/lib/validators/schemas";
import {
  createCashBankTransaction,
  listCashBankTransactions,
} from "@/services/accounting/cash-bank.service";

export async function GET(request: NextRequest) {
  try {
    await requireRole(["ADMIN", "ACCOUNTANT", "VIEWER", "KASIR"]);
    const sp = request.nextUrl.searchParams;
    const kindParam = sp.get("kind");
    if (kindParam !== "CASH" && kindParam !== "BANK") {
      return NextResponse.json(
        { error: "Parameter kind harus CASH atau BANK." },
        { status: 400 }
      );
    }

    const transactions = await listCashBankTransactions({
      bookKind: kindParam as CashBankKind,
      cashBankAccountId: sp.get("cashBankAccountId") || undefined,
      startDate: sp.get("startDate") || undefined,
      endDate: sp.get("endDate") || undefined,
      search: sp.get("search") || undefined,
    });

    return NextResponse.json({ transactions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireRole(["ADMIN", "ACCOUNTANT", "KASIR"]);
    const body = await request.json();
    const parsed = createCashBankTxSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data transaksi kas/bank tidak valid." },
        { status: 400 }
      );
    }

    const transaction = await createCashBankTransaction(parsed.data, actor.id);
    return NextResponse.json({ transaction }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
