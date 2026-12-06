import {requireValue} from './decimal.mjs';
import {record, deepFreeze} from './contracts.mjs';

/** Pure per-snapshot local budget reservation, NOT a distributed provider quota. */
export function reserveOptionalWork(snapshot,{id,units,now}) {
  if(!snapshot) return {status:'DISABLED',reason:'No verified free capacity; optional network features remain inactive'};
  record(snapshot,['freeEntitlementVerified','commercialRightsVerified','periodId','measuredAt','resetAt','freeUnits','usedUnits','existingAppReserve','pending']);
  requireValue(Number.isSafeInteger(now),'INVALID_TIME','An explicit integer evaluation time is required');
  requireValue(typeof id==='string'&&/^[a-z0-9_-]{1,64}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id),'INVALID_RESERVATION','A bounded reservation ID is required');
  for(const [name,value] of Object.entries({units,freeUnits:snapshot.freeUnits,usedUnits:snapshot.usedUnits,existingAppReserve:snapshot.existingAppReserve,measuredAt:snapshot.measuredAt,resetAt:snapshot.resetAt}))requireValue(Number.isSafeInteger(value)&&value>=0,'INVALID_BUDGET',`${name} must be a non-negative safe integer`);
  requireValue(snapshot.freeUnits>0&&units>0,'INVALID_BUDGET','Free capacity and requested units must be positive');
  requireValue(typeof snapshot.periodId==='string'&&snapshot.periodId.length<=80,'INVALID_BUDGET','An explicit metering period is required');
  requireValue(snapshot.pending&&typeof snapshot.pending==='object'&&!Array.isArray(snapshot.pending),'INVALID_BUDGET','Pending reservations must be a data record');
  record(snapshot.pending,Object.keys(snapshot.pending));
  const reservations=Object.entries(snapshot.pending);
  requireValue(reservations.length<=128&&reservations.every(([key,value])=>/^[a-z0-9_-]{1,64}$/.test(key)&&Number.isSafeInteger(value)&&value>0),'INVALID_BUDGET','Invalid or excessive pending reservations');
  if(snapshot.freeEntitlementVerified!==true||snapshot.commercialRightsVerified!==true)return {status:'DISABLED',reason:'Free entitlement or commercial-use rights unverified'};
  if(snapshot.measuredAt>now||now-snapshot.measuredAt>60000||now>=snapshot.resetAt)return {status:'DISABLED',reason:'Usage snapshot expired; remeasure rather than resetting presumed usage'};
  if(Object.hasOwn(snapshot.pending,id))return {status:'DISABLED',reason:'Reservation already exists; duplicate work refused'};
  const consumed=BigInt(snapshot.usedUnits)+BigInt(snapshot.existingAppReserve)+reservations.reduce((total,[,value])=>total+BigInt(value),0n)+BigInt(units);
  if(consumed*100n>=BigInt(snapshot.freeUnits)*85n)return {status:'SUSPENDED',reason:'Optional work stops before85% including existing-app reserve and pending work'};
  return deepFreeze({status:consumed*100n>=BigInt(snapshot.freeUnits)*70n?'WARN':'RESERVED',snapshot:{...snapshot,pending:{...snapshot.pending,[id]:units}},reason:'Local reservation only; production/network activation needs independently validated cross-client quota enforcement'});
}
