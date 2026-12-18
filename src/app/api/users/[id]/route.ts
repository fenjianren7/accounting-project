import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, hashPassword, requireRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { updateUserSchema } from "@/lib/validators/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRole(["ADMIN"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pembaruan pengguna tidak valid." },
        { status: 400 }
      );
    }

    if (id === actor.id) {
      if (parsed.data.isActive === false) {
        return NextResponse.json(
          { error: "Admin tidak dapat menonaktifkan akunnya sendiri." },
          { status: 400 }
        );
      }
      if (parsed.data.role && parsed.data.role !== "ADMIN") {
        return NextResponse.json(
          { error: "Admin tidak dapat menurunkan rolenya sendiri." },
          { status: 400 }
        );
      }
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
    }

    const passwordHash = parsed.data.password
      ? await hashPassword(parsed.data.password)
      : undefined;

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(parsed.data.role ? { role: parsed.data.role } : {}),
        ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        ...(passwordHash ? { passwordHash } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    await writeAuditLog({
      userId: actor.id,
      action: "USER_UPDATE",
      entityType: "User",
      entityId: updated.id,
      metadata: {
        role: updated.role,
        isActive: updated.isActive,
        passwordReset: Boolean(parsed.data.password),
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
