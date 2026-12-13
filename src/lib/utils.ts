import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { differenceInCalendarDays, format, isValid, parseISO } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number | string | null | undefined, currency = "INR"): string {
  const num = typeof amount === "string" ? parseFloat(amount) : Number(amount ?? 0);
  const safeNum = Number.isFinite(num) ? num : 0;
  const locale = currency === "INR" ? "en-IN" : "en-US";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 0,
    }).format(safeNum);
  } catch {
    return `${currency} ${safeNum.toLocaleString(locale)}`;
  }
}

export function formatDate(dateStr: string | null | undefined, pattern = "dd MMM yyyy"): string {
  if (!dateStr) return "—";
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return "—";
  return format(parsed, pattern);
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return "—";
  return format(parsed, "dd MMM yyyy, hh:mm a");
}

export function isOverdueDate(dateStr: string | null | undefined, today = new Date()): boolean {
  if (!dateStr) return false;
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return false;
  return differenceInCalendarDays(parsed, today) < 0;
}

export function isDueToday(dateStr: string | null | undefined, today = new Date()): boolean {
  if (!dateStr) return false;
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return false;
  return differenceInCalendarDays(parsed, today) === 0;
}

export function daysSince(dateStr: string | null | undefined, today = new Date()): number | null {
  if (!dateStr) return null;
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return null;
  return Math.max(0, differenceInCalendarDays(today, parsed));
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
