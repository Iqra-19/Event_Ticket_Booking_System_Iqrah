const currency = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' });
const fraction = new Intl.NumberFormat(undefined, { useGrouping: false, minimumIntegerDigits: 2 });

function parsePaise(price: string): bigint {
  const [rupees, paise] = price.split('.');
  return BigInt(rupees) * 100n + BigInt(paise);
}

function formatPaise(paise: bigint): string {
  return currency.formatToParts(paise / 100n).map((part) =>
    part.type === 'fraction' ? fraction.format(Number(paise % 100n)) : part.value,
  ).join('');
}

export function formatBookingPrice(price: string): string {
  return formatPaise(parsePaise(price));
}

export function estimateBookingPrice(unitPrice: string, tickets: number): string {
  return formatPaise(parsePaise(unitPrice) * BigInt(tickets));
}
