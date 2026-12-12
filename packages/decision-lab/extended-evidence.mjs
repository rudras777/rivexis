/** Local immutable replay evidence for the new manual exit/yield family only. */
import {Decimal,requireValue} from './decimal.mjs';
import {assetId,timestamp,canonicalSerialize,deepFreeze} from './contracts.mjs';
import {ownJson} from './manual-model-contract.mjs';
import {evaluateOrderbookExit,evaluateConstantProductExit} from './exit-liquidity.mjs';
import {evaluateExitCosts} from './exit-costs.mjs';
import {evaluateLpYield} from './lp-yield.mjs';
import {evaluateRateYield} from './yield-rates.mjs';
const models=new Map([['manual-orderbook-exit',evaluateOrderbookExit],['manual-constant-product-exit',evaluateConstantProductExit],['manual-exit-costs',evaluateExitCosts],['manual-lp-yield',evaluateLpYield],['manual-rate-yield',evaluateRateYield]]);
export const EXTENDED_MANUAL_MODELS=deepFreeze([...models.keys()].map(modelId=>({modelId,modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL'})));
const decimalFields=new Set(['quantity','price','requestedQuantity','reserveIn','reserveOut','inputQuantity','feeFraction','heldQuantity','lockedQuantity','referencePrice','assumedFillPrice','visibleLiquidityQuantity','availableCash','venueFeeFraction','debtOutstanding','debtSettlement','amount','initialPrice','terminalPrice','feeIncome','unlockedQuantity','initialCapital','unlockedFraction','annualRate','annualYield','rate']);
function normalize(value,key=''){
 if(Array.isArray(value)){const values=value.map(item=>normalize(item,key));if(key==='costs')values.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);return values;}
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,normalize(item,key)]));
 if(typeof value==='string'&&decimalFields.has(key))return Decimal.parse(value).toJSON();
 if(typeof value==='string'&&['assetId','inputAssetId','outputAssetId'].includes(key))return assetId(value);
 return value;
}
export function evaluateExtendedManual(input){
 const request=ownJson(input);requireValue(request&&typeof request==='object'&&!Array.isArray(request),'INVALID_RECORD','A bounded manual exit/yield request is required');
 const calculate=models.get(request.modelId);requireValue(calculate,'UNSUPPORTED_MODEL','Unsupported manual exit/yield model');
 return deepFreeze({request,result:calculate(request)});
}
export function extendedEconomicRequest(input){const {request}=evaluateExtendedManual(input);return canonicalSerialize(normalize(request));}
export async function createExtendedEvidence(input,{generatedAt,cryptoProvider=globalThis.crypto}={}){
 const {request,result}=evaluateExtendedManual(input),time=timestamp(generatedAt),economicRequest=normalize(request),format='RIVEXIS_MANUAL_EXTENDED_REPORT_V1';
 requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Secure local hashing is unavailable; calculations remain available without evidence export');
 const serialized=canonicalSerialize({format,evidenceSchemaVersion:'1',economicRequest}),digest=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(serialized));
 return deepFreeze({format,reportSchemaVersion:'1',product:'RIVEXIS — Risk, Value, Execution, Analysis',request,result,economicRequest,requestFingerprint:Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join(''),generatedAt:time,integrityNotice:'Local SHA256 binds normalized declared inputs and model/version only. It does not attest source authenticity, sign financial results, prove data rights, establish execution or provide an independent audit. Report contains private unencrypted assumptions.'});
}
