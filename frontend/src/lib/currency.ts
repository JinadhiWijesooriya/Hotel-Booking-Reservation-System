import { CurrencyCode } from "./types";

export const CURRENCIES: Record<
  CurrencyCode,
  { symbol: string; rate: number; label: string; decimals: number }
> = {
  USD: { symbol: "$", rate: 1, label: "USD", decimals: 0 },
  EUR: { symbol: "€", rate: 0.92, label: "EUR", decimals: 0 },
  GBP: { symbol: "£", rate: 0.79, label: "GBP", decimals: 0 },
  INR: { symbol: "₹", rate: 84.5, label: "INR", decimals: 0 },
  JPY: { symbol: "¥", rate: 154, label: "JPY", decimals: 0 },
};

export function convertPrice(amountUsd: number, currency: CurrencyCode): number {
  const cfg = CURRENCIES[currency] || CURRENCIES.USD;
  return amountUsd * cfg.rate;
}

export function formatMoney(amountUsd: number, currency: CurrencyCode, withDecimals = false): string {
  const cfg = CURRENCIES[currency] || CURRENCIES.USD;
  const converted = amountUsd * cfg.rate;
  const digits = withDecimals && currency !== "JPY" ? 2 : cfg.decimals;
  return `${cfg.symbol}${converted.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}
