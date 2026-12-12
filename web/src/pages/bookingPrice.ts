const currency = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' });
const fraction = new Intl.NumberFormat(undefined, { useGrouping: false, minimumIntegerDigits: 2 });

export function formatBookingPrice(price: string): string {
  const [rupees, paise] = price.split('.');
  return currency.formatToParts(BigInt(rupees)).map((part) =>
    part.type === 'fraction' ? fraction.format(Number(paise)) : part.value,
  ).join('');
}
