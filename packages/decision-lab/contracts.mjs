import {requireValue, Decimal} from './decimal.mjs';

export const SCHEMA_VERSION = '1';
export const STATUSES = Object.freeze(['COMPLETE','PARTIAL','STALE','UNSUPPORTED','UNAVAILABLE','INVALID','INFEASIBLE','NON_CONVERGED']);
export const DATA_MODES = Object.freeze(['MANUAL_HYPOTHETICAL','HISTORICAL_OBSERVATION','VERIFIED_OBSERVATION','DERIVED_CALCULATION','MIXED']);
export function record(value, allowed, required = allowed) {
  requireValue(value !== null && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype, 'INVALID_RECORD', 'A plain data record is required');
  requireValue(Object.keys(value).every(key => allowed.includes(key) && !['__proto__','constructor','prototype'].includes(key)) && required.every(key => Object.hasOwn(value, key)), 'INVALID_FIELDS', 'Missing or unsupported input fields');
}
export function boundedList(value, maxSize, label) {
  requireValue(Array.isArray(value) && value.length <= maxSize, 'INPUT_LIMIT', `${label} must contain at most ${maxSize} entries`); return value;
}
export function currency(value) {
  requireValue(typeof value === 'string' && /^[A-Z][A-Z0-9]{2,11}$/.test(value), 'INVALID_CURRENCY', 'Use a distinct base currency identifier'); return value;
}
export function assetId(value) {
  requireValue(typeof value === 'string' && value.length <= 160 && /^(manual:[a-z0-9][a-z0-9._-]{0,79}|currency:[a-z][a-z0-9]{2,11}|eip155:[1-9]\d{0,9}\/(erc20:0x[\da-fA-F]{40}|slip44:[0-9]{1,10}))$/.test(value), 'INVALID_ASSET_ID', 'Use a namespaced manual asset or chain/contract identity');
  return value.toLowerCase();
}
export function timestamp(value) {
  requireValue(typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value), 'INVALID_TIME', 'Supply an explicit UTC timestamp with seconds');
  const parsed = new Date(value);
  requireValue(Number.isFinite(parsed.getTime()) && parsed.toISOString() === value.replace('Z', '.000Z'), 'INVALID_TIME', 'Supply a valid UTC date'); return value;
}
export function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) { for (const item of Object.values(value)) deepFreeze(item); Object.freeze(value); }
  return value;
}
/** Bounded JSON canonicalization. Hashing lives in a separate evidence adapter. */
export function canonicalSerialize(value) {
  let nodes = 0;
  function visit(item, depth) {
    requireValue(++nodes <= 12000 && depth <= 16, 'INPUT_LIMIT', 'Evidence structure is too large');
    if (item === null || typeof item === 'boolean') return item;
    if (typeof item === 'string') { requireValue(item.length <= 4000, 'INPUT_LIMIT', 'Evidence string is too large'); return item; }
    if (typeof item === 'number') { requireValue(Number.isSafeInteger(item), 'INVALID_NUMBER', 'Economic decimals must be strings; integer fields must be safe'); return item; }
    if (item instanceof Decimal) return visit(item.toJSON(), depth + 1);
    if (Array.isArray(item)) return boundedList(item, 256, 'Evidence array').map(child => visit(child, depth + 1));
    requireValue(item && typeof item === 'object', 'INVALID_RECORD', 'Only bounded JSON data is supported in evidence');
    record(item, Object.keys(item));
    requireValue(Object.keys(item).every(key => key.length <= 100 && !['__proto__','constructor','prototype'].includes(key)), 'INVALID_FIELDS', 'Unsupported evidence key');
    const result = {};
    for (const key of Object.keys(item).sort()) result[key] = visit(item[key], depth + 1);
    return result;
  }
  const serialized = JSON.stringify(visit(value, 0));
  requireValue(serialized.length <= 200000, 'INPUT_LIMIT', 'Evidence exceeds 200,000 characters'); return serialized;
}
export function exactMetric(value, unit, method) {
  return value === null
    ? {value: null, exact: null, unit, method, status: 'UNDEFINED', sourceClass: 'DERIVED_CALCULATION'}
    : {value: value.toDecimal(18, 'half-even'), exact: value.toJSON(), unit, method, status: 'DEFINED', sourceClass: 'DERIVED_CALCULATION'};
}
