import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Transaksi Buku Kas/Bank dibatalkan melalui menu Jurnal." },
    { status: 410 }
  );
}
