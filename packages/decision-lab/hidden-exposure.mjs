/** Manual economic decomposition and separate qualitative dependencies. No live adapter. */
import {Decimal,ZERO,ONE,positive,requireValue} from './decimal.mjs';
import {record,boundedList,assetId,timestamp,canonicalSerialize} from './contracts.mjs';
import {manualInput,manualOutput} from './manual-model-contract.mjs';

const sourceFields=['sourceLabel','sourceAsOf','maximumAgeSeconds'];
const id=value=>{requireValue(typeof value==='string'&&/^[a-z][a-z0-9_-]{0,63}$/.test(value),'INVALID_ID','Use a lowercase graph ID up to64 characters');return value};
const label=value=>{requireValue(typeof value==='string'&&value.trim().length>0&&value.length<=160&&!/[\u0000-\u001f\u007f]/.test(value),'INVALID_LABEL','Supply a label from1 to160 characters');return value};
function source(row,asOf){
 timestamp(row.sourceAsOf);label(row.sourceLabel);
 requireValue(row.sourceAsOf<=asOf,'FUTURE_SOURCE','A source cannot follow the valuation time');
 requireValue(Number.isSafeInteger(row.maximumAgeSeconds)&&row.maximumAgeSeconds>=1&&row.maximumAgeSeconds<=31536000,'INVALID_LIMIT','Choose source age from1 to31536000 seconds');
 const ageSeconds=(Date.parse(asOf)-Date.parse(row.sourceAsOf))/1000;
 return {sourceClass:'MANUAL_HYPOTHETICAL',label:row.sourceLabel,asOf:row.sourceAsOf,ageSeconds,maximumAgeSeconds:row.maximumAgeSeconds,status:ageSeconds>row.maximumAgeSeconds?'STALE':'WITHIN_DECLARED_AGE',verified:false};
}
const add=(map,key,value)=>map.set(key,(map.get(key)??ZERO).add(value));
const sum=values=>values.reduce((a,b)=>a.add(b),ZERO);
export function evaluateHiddenExposure(input){
 const request=manualInput(input,'manual-hidden-exposure',['positions','nodes','economicLinks','dependencies','operationalLinks','shocks']);
 const nodes=new Map(),dependencies=new Map(),sources=new Map();
 for(const row of boundedList(request.nodes,64,'Economic nodes')){
  record(row,['id','kind','assetId',...sourceFields]);id(row.id);requireValue(!nodes.has(row.id),'DUPLICATE_NODE','Economic node IDs must be unique');
  requireValue(['ASSET','COMPOSITE'].includes(row.kind),'INVALID_KIND','Choose ASSET or COMPOSITE');
  if(row.kind==='ASSET')assetId(row.assetId);else requireValue(row.assetId===null,'INVALID_COMPOSITE','Composite nodes use explicit decomposition, not their own asset value');
  sources.set(row.id,source(row,request.asOf));nodes.set(row.id,row);
 }
 for(const row of boundedList(request.dependencies,64,'Qualitative dependencies')){
  record(row,['id','kind','label',...sourceFields]);id(row.id);label(row.label);
  requireValue(!nodes.has(row.id)&&!dependencies.has(row.id),'DUPLICATE_NODE','All graph node IDs must be unique');
  requireValue(['PROTOCOL','STABLECOIN','CHAIN','BRIDGE','ORACLE','CUSTODIAN'].includes(row.kind),'INVALID_KIND','Choose a supported qualitative dependency');
  sources.set(row.id,source(row,request.asOf));dependencies.set(row.id,row);
 }
 const economic=new Map([...nodes.keys()].map(key=>[key,[]])),adjacency=new Map([...nodes.keys(),...dependencies.keys()].map(key=>[key,[]])),pairs=new Set();
 for(const row of boundedList(request.economicLinks,128,'Economic links')){
  record(row,['from','to','weight']);id(row.from);id(row.to);
  requireValue(nodes.get(row.from)?.kind==='COMPOSITE'&&nodes.has(row.to),'INVALID_LINK','Economic links must connect a composite to an economic node');
  const key=`${row.from}/${row.to}`;requireValue(!pairs.has(key),'DUPLICATE_LINK','Economic links must be unique');pairs.add(key);
  const weight=positive(row.weight,'Look-through weight');requireValue(weight.cmp(ONE)<=0,'INVALID_WEIGHT','Look-through weights cannot exceed1');
  economic.get(row.from).push({to:row.to,weight});adjacency.get(row.from).push(row.to);
 }
 for(const links of economic.values())requireValue(sum(links.map(row=>row.weight)).cmp(ONE)<=0,'INVALID_WEIGHT','A composite cannot allocate more than100%');
 pairs.clear();
 for(const row of boundedList(request.operationalLinks,128,'Operational links')){
  record(row,['from','to']);id(row.from);id(row.to);
  requireValue(adjacency.has(row.from)&&dependencies.has(row.to),'INVALID_LINK','Operational links must point to a qualitative dependency');
  const key=`${row.from}/${row.to}`;requireValue(!pairs.has(key),'DUPLICATE_LINK','Operational links must be unique');pairs.add(key);adjacency.get(row.from).push(row.to);
 }
 // Memoized path heights bound DAG work; repeated economic paths retain their weight.
 const heights=new Map(),visiting=new Set();
 function height(key){if(heights.has(key))return heights.get(key);requireValue(!visiting.has(key),'GRAPH_CYCLE','Dependency graph cycles are unsupported');visiting.add(key);const children=adjacency.get(key);const value=1+Math.max(0,...children.map(height));visiting.delete(key);requireValue(value<=8,'GRAPH_DEPTH','Graph paths support at most8 nodes');heights.set(key,value);return value}
 for(const key of adjacency.keys())height(key);
 const positions=new Map(),duplicates=[];
 for(const row of boundedList(request.positions,64,'Declared positions')){
  record(row,['positionId','nodeId','side','value',...sourceFields]);id(row.positionId);id(row.nodeId);requireValue(nodes.has(row.nodeId),'INVALID_POSITION','Position roots must be economic nodes');requireValue(['ASSET','LIABILITY'].includes(row.side),'INVALID_SIDE','Choose ASSET or LIABILITY');positive(row.value,'Declared position value');source(row,request.asOf);
  if(positions.has(row.positionId)){requireValue(canonicalSerialize(positions.get(row.positionId))===canonicalSerialize(row),'CONFLICTING_POSITION','A repeated position ID must have identical declarations');duplicates.push(row.positionId)}else positions.set(row.positionId,row);
 }
 requireValue(positions.size>0&&positions.size<=32,'INPUT_LIMIT','Supply from1 to32 distinct economic positions');
 const cache=new Map();
 function decompose(key){
  if(cache.has(key))return cache.get(key);
  const row=nodes.get(key),leaves=new Map(),residuals=new Map();
  if(row.kind==='ASSET')leaves.set(assetId(row.assetId),ONE);
  else{const links=economic.get(key);for(const link of links){const child=decompose(link.to);for(const [name,weight] of child.leaves)add(leaves,name,weight.mul(link.weight));for(const [name,weight] of child.residuals)add(residuals,name,weight.mul(link.weight))}const residual=ONE.sub(sum(links.map(link=>link.weight)));if(residual.n>0n)residuals.set(key,(residuals.get(key)??ZERO).add(residual));}
  const value={leaves,residuals};cache.set(key,value);return value;
 }
 const leafValues=new Map(),residualValues=new Map(),used=new Set(),positionEvidence=[];
 function reach(key,found){if(found.has(key))return;found.add(key);for(const child of adjacency.get(key))reach(child,found)}
 function addSide(map,key,side,value){if(!map.has(key))map.set(key,{asset:ZERO,liability:ZERO});const row=map.get(key);row[side==='ASSET'?'asset':'liability']=row[side==='ASSET'?'asset':'liability'].add(value)}
 for(const row of positions.values()){
  const value=Decimal.parse(row.value),composition=decompose(row.nodeId),reachable=new Set();reach(row.nodeId,reachable);for(const key of reachable)used.add(key);
  for(const [name,weight] of composition.leaves)addSide(leafValues,name,row.side,value.mul(weight));for(const [name,weight] of composition.residuals)addSide(residualValues,name,row.side,value.mul(weight));
  positionEvidence.push({positionId:row.positionId,nodeId:row.nodeId,side:row.side,value,source:source(row,request.asOf),qualitativeDependencies:[...reachable].filter(key=>dependencies.has(key)).sort()});
 }
 const shocks=new Map();
 for(const row of boundedList(request.shocks,64,'Manual return shocks')){record(row,['assetId','return']);const key=assetId(row.assetId);requireValue(!shocks.has(key),'DUPLICATE_SHOCK','Supply one shock per underlying asset');const value=Decimal.parse(row.return);requireValue(value.cmp(ONE.neg())>=0,'INVALID_RETURN','Asset-price returns cannot fall below-100%');requireValue(leafValues.has(key),'UNUSED_SHOCK','Shock identity must match a resolved economic asset');shocks.set(key,value)}
 const exposures=[...leafValues.keys()].sort().map(key=>{const row=leafValues.get(key),net=row.asset.sub(row.liability),shock=shocks.get(key)??null;return {assetId:key,assetValue:row.asset,liabilityValue:row.liability,grossValue:row.asset.add(row.liability),netValue:net,returnShock:shock,netPnl:shock===null?null:net.mul(shock)}});
 const residuals=[...residualValues.keys()].sort().map(key=>{const row=residualValues.get(key);return {nodeId:key,assetValue:row.asset,liabilityValue:row.liability,grossValue:row.asset.add(row.liability),netValue:row.asset.sub(row.liability)}});
 const assets=sum([...positions.values()].filter(row=>row.side==='ASSET').map(row=>Decimal.parse(row.value))),liabilities=sum([...positions.values()].filter(row=>row.side==='LIABILITY').map(row=>Decimal.parse(row.value))),knownGross=sum(exposures.map(row=>row.grossValue)),unknownGross=sum(residuals.map(row=>row.grossValue));
 requireValue(knownGross.add(unknownGross).cmp(assets.add(liabilities))===0,'RECONCILIATION','Look-through values do not reconcile');
 const missingShocks=exposures.filter(row=>row.returnShock===null).map(row=>row.assetId),knownPnl=sum(exposures.map(row=>row.netPnl??ZERO)),fullPnl=unknownGross.n===0n&&missingShocks.length===0?knownPnl:null;
 const graphSources=[...used].sort().map(key=>({nodeId:key,...sources.get(key)})),stale=positionEvidence.some(row=>row.source.status==='STALE')||graphSources.some(row=>row.status==='STALE');
 return manualOutput(request,{assetValue:[assets,request.baseCurrency],liabilityValue:[liabilities,request.baseCurrency],grossValue:[assets.add(liabilities),request.baseCurrency],netValue:[assets.sub(liabilities),request.baseCurrency],resolvedGrossValue:[knownGross,request.baseCurrency],unknownGrossValue:[unknownGross,request.baseCurrency],knownShockPnl:[knownPnl,request.baseCurrency],fullShockPnl:[fullPnl,request.baseCurrency],terminalNetValue:[fullPnl===null?null:assets.sub(liabilities).add(fullPnl),request.baseCurrency]},'Explicit recursively multiplied economic weight fractions replace composite values. Separate absolute asset and liability values reconcile to gross; signed net is economic reporting only. Operational links have no monetary weight or probability.',{status:stale?'STALE':'PARTIAL',exposures,unknownResiduals:residuals,positions:positionEvidence,deduplicatedPositionIds:duplicates,graphSources,qualitativeDependencies:[...used].filter(key=>dependencies.has(key)).sort().map(key=>({id:key,kind:dependencies.get(key).kind,label:dependencies.get(key).label})),missingShocks,constraintCompleteness:'PARTIAL',warnings:['Manual values, composition, dependencies and return shocks are unverified. No provider, liquidity, collateral, protocol or oracle validation is performed.','Composite parent values are replaced by their weighted underlying exposures, not added twice. Distinct economic positions in the same asset still aggregate.','Unknown residual assets and liabilities remain separate; a small or zero signed residual does not eliminate unknown gross exposure.','Signed economic netting does not settle liabilities, improve protocol health factors or establish enforceable cross-margin or liquidation offsets.','Qualitative shared dependencies are not additive risk probabilities, contagion forecasts or proof of correlated price behavior.','Full shock results require all resolved-asset return assumptions and no unknown economic residual. No omitted return or composition is invented.']});
}
