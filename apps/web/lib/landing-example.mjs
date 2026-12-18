// Deterministic educational inputs. Never a wallet, live quote or execution receipt.
import {sampleSnapshot} from '../../../supabase/functions/rivexis-api/defi-sample.mjs';
import {metrics,frontier,format,decimal,MODEL} from '../../../supabase/functions/rivexis-api/defi-model.mjs';
import {evaluatePortfolioImpact} from '../../../packages/decision-lab/portfolio-impact.mjs';
import {Decimal} from '../../../packages/decision-lab/decimal.mjs';
export function landingExample(){
 const snapshot=sampleSnapshot(0),position=snapshot.positions[0],collateral=position.reserves[0],debt=position.reserves[1];
 const base=metrics(position),found=frontier(snapshot,{budget:'3000',target:'1.50',gasReserve:'0',shocks:{},objective:'target'},0).alternatives[0];
 const action=(kind,amountRaw)=>[{kind,positionId:position.id,asset:kind==='repay'?debt.asset:collateral.asset,amountRaw}];
 const outcome=actions=>metrics(position,{},actions),hf=raw=>format(raw,18,3);
 const sensitivity=Array.from({length:7},(_,i)=>{const shock=-i*5,result=metrics(position,{[collateral.asset.toLowerCase()]:shock*100});return{shock,raw:result.healthFactorRaw,label:hf(result.healthFactorRaw)}});
 const capital=Array.from({length:21},(_,i)=>{const usd=String(i*150);return{capital:i*150,repay:outcome(action('repay',decimal(usd,6).toString())).healthFactorRaw,supply:outcome(action('supply',(decimal(usd,18)/3000n).toString())).healthFactorRaw}});
 const withdrawal=outcome(action('withdraw','1000000000000000000'));
 const selected=found.actions[0],selectedCapital=format(found.capitalRaw,8,0),selectedHf=hf(found.minHealthFactorRaw);
 const asOf='2026-01-01T00:00:00Z',portfolio=evaluatePortfolioImpact({schemaVersion:'1',modelId:'manual-portfolio-impact',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',asOf,currentState:{schemaVersion:'1',baseCurrency:'USD',asOf,cash:'18000',restrictedCash:'0',assets:[{id:'manual:eth',quantity:'14',price:'3000',decimals:18},{id:'manual:btc',quantity:'0.5',price:'68000',decimals:18},{id:'manual:other',quantity:'6',price:'1000',decimals:18}],liabilities:[]},actions:[{kind:'sell',assetId:'manual:eth',quantity:'2',executionPrice:'3000',fee:'0'}],shocks:[]});
 const allocation=state=>['manual:eth','manual:btc','cash','manual:other'].map(id=>({id,label:id==='cash'?'Cash':id.replace('manual:','').toUpperCase(),percent:state.weights.find(w=>w.id===id).weight.mul(new Decimal(100n)).toDecimal(0)}));
 return {classification:'Illustrative scenario',model:MODEL,baseline:{hf:hf(base.healthFactorRaw),raw:base.healthFactorRaw,collateral:format(base.collateralRaw,8,0),debt:format(base.debtRaw,8,0),threshold:'80%'},sensitivity,capital,
  selected:{capital:selectedCapital,hf:selectedHf,raw:found.minHealthFactorRaw,quantity:format(selected.amountRaw,selected.decimals,0),symbol:selected.symbol,kind:selected.kind,execution:found.execution,feasibility:found.feasibility},
  comparison:[{action:'Repay debt',capital:Number(selectedCapital),hf:selectedHf,raw:found.minHealthFactorRaw,selected:true},{action:'Add collateral',capital:3000,hf:hf(capital.at(-1).supply),raw:capital.at(-1).supply,selected:false},{action:'Hold position',capital:0,hf:hf(base.healthFactorRaw),raw:base.healthFactorRaw,selected:false}],
  withdrawal:{quantity:'1 WETH',collateral:format(withdrawal.collateralRaw,8,0),debt:format(withdrawal.debtRaw,8,0),hf:hf(withdrawal.healthFactorRaw)},portfolio:{before:allocation(portfolio.baseline),after:allocation(portfolio.proposed)},
 };
}
