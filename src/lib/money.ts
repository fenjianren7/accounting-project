/**
 * Exact 2-decimal monetary arithmetic using BigInt cents.
 * Avoids IEEE-754 floating-point drift in double-entry calculations.
 */

export type MoneyInput = string | number | bigint | { toFixed(digits?: number): string } | null | undefined;

export function toCents(value: MoneyInput): bigint {
  if (value === null || value === undefined) return 0n;
  if (typeof value === "bigint") return value;

  let raw: string;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Nilai moneter tidak valid");
    }
    raw = value.toFixed(2);
  } else if (typeof value === "object" && typeof value.toFixed === "function") {
    raw = value.toFixed(2);
  } else {
    raw = String(value).trim();
  }

  if (raw === "" || raw === "-") return 0n;

  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;

  if (!/^\d+(\.\d+)?$/.test(unsigned)) {
    throw new Error(`Format angka moneter tidak valid: ${raw}`);
  }

  const [wholePart, fracPart = ""] = unsigned.split(".");
  const paddedFrac = (fracPart + "00").slice(0, 2);
  const cents = BigInt(wholePart) * 100n + BigInt(paddedFrac);
  return negative ? -cents : cents;
}

export function centsToNumber(cents: bigint): number {
  return Number(cents) / 100;
}

export function centsToFixed(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole.toString()}.${frac}`;
}

export function sumCents(values: Iterable<bigint>): bigint {
  let total = 0n;
  for (const v of values) {
    total += v;
  }
  return total;
}
