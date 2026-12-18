import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth, requireRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { companyProfileSchema } from "@/lib/validators/schemas";

export async function GET() {
  try {
    await requireAuth();
    const company = await prisma.companyProfile.upsert({
      where: { id: "default" },
      update: {},
      create: {
        id: "default",
        name: "UMKM Indonesia",
        fiscalYearStartMonth: 1,
        currency: "IDR",
      },
    });
    return NextResponse.json({ company });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const actor = await requireRole(["ADMIN"]);
    const body = await request.json();
    const parsed = companyProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data profil perusahaan tidak valid." },
        { status: 400 }
      );
    }

    const company = await prisma.companyProfile.upsert({
      where: { id: "default" },
      update: {
        name: parsed.data.name,
        legalName: parsed.data.legalName || null,
        npwp: parsed.data.npwp || null,
        address: parsed.data.address || null,
        phone: parsed.data.phone || null,
        email: parsed.data.email || null,
        fiscalYearStartMonth: parsed.data.fiscalYearStartMonth,
      },
      create: {
        id: "default",
        name: parsed.data.name,
        legalName: parsed.data.legalName || null,
        npwp: parsed.data.npwp || null,
        address: parsed.data.address || null,
        phone: parsed.data.phone || null,
        email: parsed.data.email || null,
        fiscalYearStartMonth: parsed.data.fiscalYearStartMonth,
        currency: "IDR",
      },
    });

    await writeAuditLog({
      userId: actor.id,
      action: "COMPANY_UPDATE",
      entityType: "CompanyProfile",
      entityId: "default",
      metadata: { name: company.name },
    });

    return NextResponse.json({ company });
  } catch (error) {
    return handleApiError(error);
  }
}
