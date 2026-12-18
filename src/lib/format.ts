import { centsToNumber } from "./money";

const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const plainNumberFormatter = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatIDR(amount: number | bigint): string {
  const numeric = typeof amount === "bigint" ? centsToNumber(amount) : amount;
  return idrFormatter.format(numeric);
}

export function formatNumberID(amount: number | bigint): string {
  const numeric = typeof amount === "bigint" ? centsToNumber(amount) : amount;
  return plainNumberFormatter.format(numeric);
}

export function formatDateID(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export function toISODateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}
