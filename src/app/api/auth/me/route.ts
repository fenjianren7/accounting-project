import { NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";

export async function GET() {
  try {
    const user = await requireAuth();
    return NextResponse.json({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
