import {Decimal, ModelError, ZERO, ONE, nonnegative, positive, sum, requireValue} from './decimal.mjs';
import {record, boundedList, currency, assetId, timestamp, deepFreeze, canonicalSerialize, SCHEMA_VERSION} from './contracts.mjs';

function decimalQuantity(value, decimals, read=Decimal.parse) {
  const q = read(value); requireValue(q.n>=0n,'NEGATIVE_AMOUNT','Quantity must be non-negative');
  requireValue(q.mul(new Decimal(10n ** BigInt(decimals))).d === 1n, 'ASSET_PRECISION', 'Quantity exceeds the declared asset decimals'); return q;
}
export function normalizeState(input) {
  return buildState(input,Decimal.parse);
}
function buildState(input,read) {
  const nonnegative=(value,label)=>{const result=read(value);requireValue(result.n>=0n,'NEGATIVE_AMOUNT',`${label} must be non-negative`);return result};
  const positive=(value,label)=>{const result=nonnegative(value,label);requireValue(result.n>0n,'NONPOSITIVE_AMOUNT',`${label} must be positive`);return result};
  record(input, ['schemaVersion','baseCurrency','asOf','cash','restrictedCash','assets','liabilities'], ['schemaVersion','baseCurrency','asOf','cash','assets','liabilities']);
  requireValue(input.schemaVersion === SCHEMA_VERSION, 'UNSUPPORTED_SCHEMA', 'Unsupported state schema');
  const baseCurrency = currency(input.baseCurrency), cash = nonnegative(input.cash, 'Cash'), restrictedCash = input.restrictedCash===undefined?ZERO:nonnegative(input.restrictedCash, 'Restricted cash');
  requireValue(restrictedCash.cmp(cash) <= 0, 'INVALID_RESTRICTION', 'Restricted cash exceeds total cash');
  const seen = new Set();
  const assets = boundedList(input.assets, 64, 'Assets').map(asset => {
    record(asset, ['id','quantity','price','decimals','lockedQuantity','collateralQuantity'], ['id','quantity','price','decimals']);
    const id = assetId(asset.id); requireValue(!id.startsWith('currency:'), 'DUPLICATE_CASH', 'Cash belongs in the cash balance, not an additional asset');
    requireValue(!seen.has(id), 'DUPLICATE_ASSET', 'Duplicate economic asset identity'); seen.add(id);
    requireValue(Number.isInteger(asset.decimals) && asset.decimals >= 0 && asset.decimals <= 36, 'INVALID_PRECISION', 'Asset decimals must be from 0 to 36');
    const quantity = decimalQuantity(asset.quantity, asset.decimals,read), price = positive(asset.price, 'Manual price');
    const lockedQuantity = asset.lockedQuantity===undefined?ZERO:decimalQuantity(asset.lockedQuantity,asset.decimals,read), collateralQuantity = asset.collateralQuantity===undefined?ZERO:decimalQuantity(asset.collateralQuantity,asset.decimals,read);
    requireValue(collateralQuantity.cmp(lockedQuantity) <= 0 && lockedQuantity.cmp(quantity) <= 0, 'INVALID_RESTRICTION', 'Collateral must be included in locked quantity, and locks cannot exceed holdings');
    return {id,quantity,price,decimals:asset.decimals,lockedQuantity,collateralQuantity};
  }).sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const debtIds = new Set();
  const liabilities = boundedList(input.liabilities, 64, 'Liabilities').map(debt => {
    record(debt, ['id','assetId','quantity','price']);
    requireValue(typeof debt.id === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(debt.id) && !debtIds.has(debt.id), 'INVALID_LIABILITY', 'Use a distinct liability identifier'); debtIds.add(debt.id);
    return {id:debt.id,assetId:assetId(debt.assetId),quantity:nonnegative(debt.quantity,'Debt quantity'),price:positive(debt.price,'Debt valuation price')};
  }).sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return deepFreeze({schemaVersion:SCHEMA_VERSION,baseCurrency,asOf:timestamp(input.asOf),cash,restrictedCash,assets,liabilities});
}
function validateState(state) {
  return buildState(state,value=>{requireValue(value instanceof Decimal,'INVALID_STATE','Use normalized exact state values');return value});
}
export function stateSnapshot(state) {
  return deepFreeze(JSON.parse(canonicalSerialize({wireSchemaVersion:'1',state:validateState(state)})));
}
export function restoreStateSnapshot(snapshot) {
  record(snapshot,['wireSchemaVersion','state']);requireValue(snapshot.wireSchemaVersion==='1','UNSUPPORTED_SCHEMA','Unsupported state snapshot version');
  return buildState(snapshot.state,value=>{
    record(value,['numerator','denominator']);
    requireValue(typeof value.numerator==='string'&&/^-?(?:0|[1-9]\d{0,1233})$/.test(value.numerator)&&typeof value.denominator==='string'&&/^[1-9]\d{0,1233}$/.test(value.denominator),'INVALID_NUMBER','Invalid bounded exact fraction');
    return new Decimal(BigInt(value.numerator),BigInt(value.denominator));
  });
}
export function stateMetrics(state) {
  state=validateState(state);
  const assetValue = sum(state.assets.map(asset => asset.quantity.mul(asset.price)));
  const debtValue = sum(state.liabilities.map(debt => debt.quantity.mul(debt.price)));
  return deepFreeze({assetValue,cash:state.cash,restrictedCash:state.restrictedCash,availableCash:state.cash.sub(state.restrictedCash),grossAssets:assetValue.add(state.cash),liabilities:debtValue,equity:assetValue.add(state.cash).sub(debtValue)});
}
export function stateInput(state) {
  // All transition operands originate in finite input decimals; this formatter
  // refuses loss of precision rather than silently changing an economic value.
  const decimal = v => { const text = v.toDecimal(36, 'toward-zero'); requireValue(Decimal.parse(text).cmp(v) === 0, 'NONFINITE_DECIMAL_STATE', 'This exact state needs rational serialization'); return text; };
  return {schemaVersion:state.schemaVersion,baseCurrency:state.baseCurrency,asOf:state.asOf,cash:decimal(state.cash),restrictedCash:decimal(state.restrictedCash),assets:state.assets.map(a=>({id:a.id,quantity:decimal(a.quantity),price:decimal(a.price),decimals:a.decimals,lockedQuantity:decimal(a.lockedQuantity),collateralQuantity:decimal(a.collateralQuantity)})),liabilities:state.liabilities.map(d=>({id:d.id,assetId:d.assetId,quantity:decimal(d.quantity),price:decimal(d.price)}))};
}
/** Hypothetical cash accounting only; never a protocol or venue simulation. */
export function transition(state, action) {
  state=validateState(state);
  record(action, ['kind','assetId','liabilityId','quantity','executionPrice','amount','fee'], ['kind','fee']);
  const fee = nonnegative(action.fee, 'Fee'), next = { ...state, assets:state.assets.map(a=>({...a})), liabilities:state.liabilities.map(d=>({...d})) };
  let cashDelta = ZERO, debtDelta = ZERO, assetDelta = ZERO;
  if (action.kind === 'buy' || action.kind === 'sell') {
    record(action, ['kind','assetId','quantity','executionPrice','fee']);
    const id = assetId(action.assetId), asset = next.assets.find(a=>a.id===id);
    requireValue(asset, 'UNKNOWN_ASSET', 'Define the manual asset before simulating a trade');
    const quantity = decimalQuantity(action.quantity, asset.decimals), price = positive(action.executionPrice, 'Assumed fill price');
    requireValue(quantity.n > 0n, 'NONPOSITIVE_AMOUNT', 'Trade quantity must be positive');
    if (action.kind === 'buy') { cashDelta = quantity.mul(price).add(fee).neg(); assetDelta = quantity; }
    else { requireValue(quantity.cmp(asset.quantity.sub(asset.lockedQuantity)) <= 0, 'INFEASIBLE', 'Sale exceeds unencumbered holdings'); cashDelta = quantity.mul(price).sub(fee); assetDelta = quantity.neg(); }
    asset.quantity = asset.quantity.add(assetDelta);
  } else if (action.kind === 'borrow' || action.kind === 'repay') {
    record(action, ['kind','liabilityId','amount','fee']);
    requireValue(typeof action.liabilityId === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(action.liabilityId), 'INVALID_LIABILITY', 'Use a distinct liability identifier');
    const amount = positive(action.amount, 'Debt amount'); let debt = next.liabilities.find(d=>d.id===action.liabilityId);
    if (debt) requireValue(debt.assetId === `currency:${state.baseCurrency.toLowerCase()}` && debt.price.cmp(ONE) === 0, 'UNSUPPORTED', 'Cash borrowing/repayment supports base-currency debt only');
    if (action.kind === 'borrow') {
      if (!debt) { requireValue(next.liabilities.length < 64, 'INPUT_LIMIT', 'Liability limit reached'); debt={id:action.liabilityId,assetId:`currency:${state.baseCurrency.toLowerCase()}`,quantity:ZERO,price:ONE}; next.liabilities.push(debt); }
      debtDelta=amount; cashDelta=amount.sub(fee);
    } else { requireValue(debt && amount.cmp(debt.quantity) <= 0, 'INFEASIBLE', 'Repayment exceeds an existing supported debt'); debtDelta=amount.neg(); cashDelta=amount.add(fee).neg(); }
    debt.quantity=debt.quantity.add(debtDelta);
  } else throw new ModelError('UNSUPPORTED', 'Unsupported hypothetical action');
  next.cash=next.cash.add(cashDelta);
  requireValue(next.cash.cmp(next.restrictedCash) >= 0, 'INFEASIBLE', 'Action exceeds available unencumbered cash');
  next.liabilities.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  return deepFreeze({state:next,ledger:{kind:action.kind,cashDelta,assetDelta,debtDelta,feePaid:fee,baseCurrency:state.baseCurrency,dataMode:'MANUAL_HYPOTHETICAL'}});
}
