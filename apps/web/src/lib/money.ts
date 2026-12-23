/**
 * Helpers for the money inputs: the box shows text like "12,800" while the
 * form holds the number 12800.
 */

/**
 * Tidies what was typed into a money box: keeps digits, one decimal point
 * (up to 2 decimals) and a leading minus, and groups thousands with commas.
 * "12800" becomes "12,800"; "$1 200.505" becomes "1,200.50".
 */
export function formatMoneyText(raw: string): string {
  const cleaned = raw.replace(/[^\d.-]/g, '');
  const negative = cleaned.startsWith('-');
  const [whole = '', ...decimalParts] = cleaned.replace(/-/g, '').split('.');

  const grouped = whole
    .replace(/^0+(?=\d)/, '') // "007" -> "7"
    .replace(/\B(?=(\d{3})+(?!\d))/g, ','); // "12800" -> "12,800"
  // A typed "." is kept even with nothing after it yet ("12.").
  const decimals =
    decimalParts.length > 0 ? `.${decimalParts.join('').slice(0, 2)}` : '';

  return `${negative ? '-' : ''}${grouped}${decimals}`;
}

/**
 * The number a money box holds: undefined when it is empty, NaN when the
 * text is not a number (the form then shows "must be a number").
 */
export function parseMoney(text: string): number | undefined {
  const cleaned = text.replace(/[,\s$]/g, '');
  if (cleaned === '') return undefined;
  return Number(cleaned);
}

/** The text to show for a form value. */
export function formatMoney(value: number | undefined): string {
  if (value === undefined || Number.isNaN(value)) return '';
  return formatMoneyText(String(value));
}

const wholeDollars = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  maximumFractionDigits: 0,
});
const withCents = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "$12,800" for display outside inputs; cents only when there are some. */
export function formatAud(value: number): string {
  return Number.isInteger(value)
    ? wholeDollars.format(value)
    : withCents.format(value);
}
