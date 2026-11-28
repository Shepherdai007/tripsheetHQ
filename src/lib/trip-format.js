export function localDateValue(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });

export function formatTripDate(value) {
  if (!value) return "—";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

export function deviceDistanceUnit(locale) {
  try {
    const region = new Intl.Locale(locale).region;
    return region === "US" || region === "GB" ? "mi" : "km";
  } catch {
    return "km";
  }
}

export const fuelUnits = { L: "L", gal_us: "US gal", gal_imp: "imp gal" };

const fallbackCurrencies = ["AUD", "BRL", "CAD", "CHF", "CNY", "EUR", "GBP", "INR", "JPY", "MXN", "NZD", "USD"];
const currencyNames = typeof Intl.DisplayNames === "function"
  ? new Intl.DisplayNames("en", { type: "currency" })
  : null;
export const currencyOptions = (Intl.supportedValuesOf?.("currency") ?? fallbackCurrencies)
  .map((code) => [code, currencyNames?.of(code)]);

export function entryCostTotals(entries, amountKey) {
  const totals = new Map();
  for (const entry of entries) {
    if (entry[amountKey] == null || entry[amountKey] === "") continue;
    const amount = Number(entry[amountKey]);
    if (!Number.isFinite(amount)) continue;
    const currency = entry.currency || "";
    totals.set(currency, (totals.get(currency) || 0) + amount);
  }
  return totals;
}

export function tripCostTotals(trips, type) {
  const isFuel = type === "fuel";
  const totals = new Map();
  for (const trip of trips) {
    const entries = (isFuel ? trip.fuelEntries : trip.expenseEntries) || [];
    const amounts = entries.some((entry) => entry.currency)
      ? entryCostTotals(entries, isFuel ? "cost" : "amount")
      : new Map([["", (isFuel ? trip.totalFuelCost : trip.totalExpenseCost) ?? 0]]);
    for (const [currency, amount] of amounts) {
      if (!currency && amount === 0) continue;
      totals.set(currency, (totals.get(currency) || 0) + amount);
    }
  }
  return totals;
}

export function formatAmount(amount, currency) {
  if (amount == null) return "—";
  if (!/^[A-Z]{3}$/.test(currency || "")) {
    return `${new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)} (currency unspecified)`;
  }
  return new Intl.NumberFormat(undefined, { style: "currency", currency, currencyDisplay: "code" }).format(amount);
}

export function formatCostTotals(totals) {
  return [...totals].sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, amount]) => formatAmount(amount, currency))
    .join(" · ") || "—";
}
