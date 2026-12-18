import { describe, expect, it } from "vitest";
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth";

describe("Authentication & JWT session helpers", () => {
  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("RahasiaUMKM123!");
    expect(hash).not.toBe("RahasiaUMKM123!");
    expect(await verifyPassword("RahasiaUMKM123!", hash)).toBe(true);
    expect(await verifyPassword("SalahPassword", hash)).toBe(false);
  });

  it("signs and verifies JWT session tokens and rejects tampered tokens", async () => {
    const token = await signSessionToken({
      sub: "user_1",
      email: "admin@umkm.id",
      name: "Admin",
      role: "ADMIN",
    });

    const verified = await verifySessionToken(token);
    expect(verified).toEqual({
      sub: "user_1",
      email: "admin@umkm.id",
      name: "Admin",
      role: "ADMIN",
    });

    const tampered = `${token.slice(0, -4)}xxxx`;
    expect(await verifySessionToken(tampered)).toBeNull();
  });
});
