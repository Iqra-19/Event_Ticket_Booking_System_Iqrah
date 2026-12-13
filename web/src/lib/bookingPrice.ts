// INR price formatting and ticket total estimates. Amounts are handled as integer paise (BigInt) so large
// totals stay exact. The API sends prices as two-decimal strings, such as "125.50".

const currency = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' });
const fraction = new Intl.NumberFormat(undefined, { useGrouping: false, minimumIntegerDigits: 2 });

// "125.50" -> 12550n. The API always sends exactly two decimals, so no rounding is needed.
function parsePaise(price: string): bigint {
  const [rupees, paise] = price.split('.');
  return BigInt(rupees) * 100n + BigInt(paise);
}

// Formats the rupees with the browser's currency rules, then rewrites the fraction from the exact paise value,
// so the result never goes through a floating point number.
function formatPaise(paise: bigint): string {
  return currency.formatToParts(paise / 100n).map((part) =>
    part.type === 'fraction' ? fraction.format(Number(paise % 100n)) : part.value,
  ).join('');
}

/** Formats an API price string, for example "125.50" as "₹125.50". */
export function formatBookingPrice(price: string): string {
  return formatPaise(parsePaise(price));
}

/** The total for a quantity of tickets, computed exactly. It is shown before booking; the API's amount is final. */
export function estimateBookingPrice(unitPrice: string, tickets: number): string {
  return formatPaise(parsePaise(unitPrice) * BigInt(tickets));
}
