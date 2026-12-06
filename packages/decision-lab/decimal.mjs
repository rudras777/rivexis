/** Exact, bounded rational arithmetic. No intermediate decimal rounding. */
export class ModelError extends Error {
  constructor(code, message) { super(message); this.name = 'ModelError'; this.code = code; }
}
export function requireValue(condition, code, message) {
  if (!condition) throw new ModelError(code, message);
}
const LIMIT = 1n << 4096n;
const abs = n => n < 0n ? -n : n;
function gcd(a, b) { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a || 1n; }
export class Decimal {
  constructor(n, d = 1n) {
    requireValue(typeof n === 'bigint' && typeof d === 'bigint' && d !== 0n, 'INVALID_NUMBER', 'A finite exact number is required');
    if (d < 0n) { n = -n; d = -d; }
    const factor = gcd(n, d); n /= factor; d /= factor;
    requireValue(abs(n) < LIMIT && d < LIMIT, 'NUMERIC_LIMIT', 'Calculation exceeds the supported numeric size');
    this.n = n; this.d = d; Object.freeze(this);
  }
  static parse(value) {
    requireValue(typeof value === 'string' && /^-?(?:0|[1-9]\d{0,35})(?:\.\d{1,36})?$/.test(value), 'INVALID_DECIMAL', 'Use a decimal string with up to 36 integer and 36 fractional digits');
    const negative = value.startsWith('-'), unsigned = negative ? value.slice(1) : value;
    const [whole, fraction = ''] = unsigned.split('.');
    return new Decimal((negative ? -1n : 1n) * BigInt(whole + fraction), 10n ** BigInt(fraction.length));
  }
  add(v) { return new Decimal(this.n * v.d + v.n * this.d, this.d * v.d); }
  sub(v) { return new Decimal(this.n * v.d - v.n * this.d, this.d * v.d); }
  mul(v) { return new Decimal(this.n * v.n, this.d * v.d); }
  div(v) { requireValue(v.n !== 0n, 'DIVISION_BY_ZERO', 'The denominator must be nonzero'); return new Decimal(this.n * v.d, this.d * v.n); }
  cmp(v) { const difference = this.n * v.d - v.n * this.d; return difference < 0n ? -1 : difference > 0n ? 1 : 0; }
  neg() { return new Decimal(-this.n, this.d); }
  abs() { return new Decimal(abs(this.n), this.d); }
  toJSON() { return {numerator: this.n.toString(), denominator: this.d.toString()}; }
  toDecimal(places = 18, rounding = 'half-even') {
    requireValue(Number.isInteger(places) && places >= 0 && places <= 36, 'INVALID_PRECISION', 'Decimal places must be an integer from 0 to 36');
    requireValue(['floor', 'ceil', 'toward-zero', 'half-even'].includes(rounding), 'INVALID_ROUNDING', 'Choose an explicit supported rounding convention');
    const negative = this.n < 0n, scaled = abs(this.n) * 10n ** BigInt(places);
    let units = scaled / this.d; const remainder = scaled % this.d;
    if ((rounding === 'floor' && negative && remainder) || (rounding === 'ceil' && !negative && remainder) ||
      (rounding === 'half-even' && (remainder * 2n > this.d || (remainder * 2n === this.d && units % 2n)))) units++;
    const digits = units.toString().padStart(places + 1, '0');
    return `${negative && units ? '-' : ''}${places ? `${digits.slice(0, -places)}.${digits.slice(-places)}` : digits}`;
  }
}
export const ZERO = new Decimal(0n), ONE = new Decimal(1n);
export const sum = values => values.reduce((total, value) => total.add(value), ZERO);
export function nonnegative(value, label) {
  const number = Decimal.parse(value); requireValue(number.n >= 0n, 'NEGATIVE_AMOUNT', `${label} must be non-negative`); return number;
}
export function positive(value, label) {
  const number = nonnegative(value, label); requireValue(number.n > 0n, 'NONPOSITIVE_AMOUNT', `${label} must be positive`); return number;
}
export function min(a, b) { return a.cmp(b) <= 0 ? a : b; }
export function max(a, b) { return a.cmp(b) >= 0 ? a : b; }
