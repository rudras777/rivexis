/** Explicit hypothetical liquidity snapshots. No exchange/protocol quote or transaction. */
import {ZERO,ONE,positive,nonnegative,min,requireValue} from './decimal.mjs';
import {assetId,timestamp,record} from './contracts.mjs';
import {manualInput,manualOutput} from './manual-model-contract.mjs';

function snapshot(request){
 timestamp(request.sourceAsOf);
 requireValue(typeof request.sourceLabel==='string'&&request.sourceLabel.trim().length>0&&request.sourceLabel.length<=160,'INVALID_SOURCE','Name the hypothetical snapshot');
 requireValue(Number.isSafeInteger(request.maximumAgeSeconds)&&request.maximumAgeSeconds>=1&&request.maximumAgeSeconds<=31536000,'INVALID_AGE','Declare a maximum snapshot age from 1 to 31536000 seconds');
 const ageSeconds=(Date.parse(request.asOf)-Date.parse(request.sourceAsOf))/1000;
 requireValue(ageSeconds>=0,'FUTURE_SOURCE','Snapshot cannot follow the assumption timestamp');
 return {sourceClass:'MANUAL_HYPOTHETICAL',sourceLabel:request.sourceLabel,sourceAsOf:request.sourceAsOf,assessedAsOf:request.asOf,ageSeconds,maximumAgeSeconds:request.maximumAgeSeconds,freshness:ageSeconds>request.maximumAgeSeconds?'STALE':'WITHIN_DECLARED_LIMIT',verified:false};
}
const sourceFields=['sourceLabel','sourceAsOf','maximumAgeSeconds'];
const exclusions=['Hypothetical supplied snapshot only; neither source authenticity nor executable liquidity is established.','Freshness compares two caller-declared timestamps; it is not a live freshness check.','No gas, tax, latency, MEV, withdrawal constraints, debt repayment, inventory eligibility or venue limits are included.','Exact continuous quantities are not rounded to real token units, tick sizes or lot sizes. No transaction is prepared or submitted.'];

export function evaluateOrderbookExit(input){
 const request=manualInput(input,'manual-orderbook-exit',['assetId','requestedQuantity','bids',...sourceFields]);
 const id=assetId(request.assetId),quantity=positive(request.requestedQuantity,'Requested quantity'),source=snapshot(request);
 requireValue(id!==`currency:${request.baseCurrency.toLowerCase()}`,'INVALID_PAIR','The sold asset must differ from the quote accounting currency');
 requireValue(Array.isArray(request.bids)&&request.bids.length<=128,'INPUT_LIMIT','At most 128 explicit bid levels are supported');
 let remaining=quantity,gross=ZERO,depth=ZERO,previous=null;
 const fills=[];
 for(const row of request.bids){
  record(row,['price','quantity']);const price=positive(row.price,'Bid price'),available=positive(row.quantity,'Bid quantity');
  requireValue(previous===null||previous.cmp(price)>0,'INVALID_DEPTH_ORDER','Bid prices must be unique and strictly descending; aggregate identical levels first');previous=price;depth=depth.add(available);
  if(remaining.n>0n){const filled=min(remaining,available),proceeds=filled.mul(price);remaining=remaining.sub(filled);gross=gross.add(proceeds);fills.push({price,availableQuantity:available,filledQuantity:filled,grossProceeds:proceeds});}
 }
 const filled=quantity.sub(remaining),best=request.bids.length?positive(request.bids[0].price,'Best bid'):null,vwap=filled.n>0n?gross.div(filled):null,reference=best?filled.mul(best):null;
 return manualOutput(request,{requestedQuantity:[quantity,id],filledQuantity:[filled,id],unfilledQuantity:[remaining,id],visibleDepthQuantity:[depth,id],grossProceeds:[gross,request.baseCurrency],vwap:[vwap,`${request.baseCurrency} per ${id}`],impactVersusBestBid:[vwap&&best?ONE.sub(vwap.div(best)):null,'fraction'],visibleFillFraction:[filled.div(quantity),'fraction'],referenceNotional:[reference,request.baseCurrency]},'Consume supplied descending bid quantities once; exact volume-weighted fill price and residual; best-bid impact excludes all fees',{status:source.freshness==='STALE'?'STALE':'PARTIAL',source,assetId:id,fills,liquidityOutcome:filled.n===0n?'NO_VISIBLE_DEPTH':remaining.n>0n?'PARTIAL_VISIBLE_FILL':'FULL_VISIBLE_FILL',warnings:exclusions,constraintCompleteness:'PARTIAL'});
}

export function evaluateConstantProductExit(input){
 const request=manualInput(input,'manual-constant-product-exit',['inputAssetId','outputAssetId','reserveIn','reserveOut','inputQuantity','feeFraction',...sourceFields]);
 const inputId=assetId(request.inputAssetId),outputId=assetId(request.outputAssetId);
 requireValue(inputId!==outputId,'INVALID_PAIR','Pool assets must have distinct identities');
 const x=positive(request.reserveIn,'Input reserve'),y=positive(request.reserveOut,'Output reserve'),amount=positive(request.inputQuantity,'Input quantity'),fee=nonnegative(request.feeFraction,'Fee fraction'),source=snapshot(request);
 requireValue(fee.cmp(ONE)<0,'INVALID_FEE','Fee fraction must be below one');
 const feeAmount=amount.mul(fee),effectiveInput=amount.sub(feeAmount),output=y.mul(effectiveInput).div(x.add(effectiveInput));
 const beforeSpot=y.div(x),average=output.div(amount),afterX=x.add(amount),afterY=y.sub(output),kBefore=x.mul(y),kAfter=afterX.mul(afterY);
 requireValue(output.cmp(y)<0&&kAfter.cmp(kBefore)>=0,'INVARIANT_FAILURE','Constant-product accounting did not reconcile');
 return manualOutput(request,{inputQuantity:[amount,inputId],feeQuantity:[feeAmount,inputId],effectiveInputQuantity:[effectiveInput,inputId],outputQuantity:[output,outputId],preTradeSpot:[beforeSpot,`${outputId} per ${inputId}`],averageExecutionPrice:[average,`${outputId} per ${inputId}`],feeInclusivePriceImpact:[ONE.sub(average.div(beforeSpot)),'fraction'],postTradeSpot:[afterY.div(afterX),`${outputId} per ${inputId}`]},'Continuous x*y AMM: output=y*input*(1-fee)/(x+input*(1-fee)); full input enters reserve; fee-inclusive impact versus pre-trade reserve ratio',{status:source.freshness==='STALE'?'STALE':'PARTIAL',source,inputAssetId:inputId,outputAssetId:outputId,reserves:{before:{input:x,output:y,product:kBefore},after:{input:afterX,output:afterY,product:kAfter}},warnings:[...exclusions,'Fee is explicitly caller-supplied, retained in input reserves and already included in average execution price and impact; do not deduct it twice.','Continuous generic constant-product math only. Not concentrated liquidity, transfer-tax/rebasing tokens, protocol integer rounding, a minimum-output tolerance or an executable Uniswap quote. Base currency is context only; no fiat valuation or FX conversion is inferred.'],constraintCompleteness:'PARTIAL'});
}
