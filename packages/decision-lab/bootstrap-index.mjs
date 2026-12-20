/** Deterministic local research sampling; never security or wallet randomness. */
import {requireValue} from './decimal.mjs';
export const BOOTSTRAP_SAMPLER='SHA256_COUNTER_U32BE_REJECTION_V1';
export async function bootstrapIndices(seed,rowCount,count,cryptoProvider=globalThis.crypto){
 requireValue(Number.isSafeInteger(seed)&&seed>=0&&seed<=4294967295,'INVALID_SEED','Supply an unsigned32-bit seed');
 requireValue(Number.isSafeInteger(rowCount)&&rowCount>=2&&rowCount<=32&&Number.isSafeInteger(count)&&count>=1&&count<=2048,'INPUT_LIMIT','Reduce the bootstrap sampling dimensions');
 requireValue(cryptoProvider?.subtle&&typeof cryptoProvider.subtle.digest==='function','SAMPLING_UNAVAILABLE','Seeded sampling is unavailable in this browser. No simulation was run.');
 const acceptedLimit=4294967296-(4294967296%rowCount),indices=[];let counter=0,view=null,cursor=8;
 async function word(){
  if(cursor===8){requireValue(counter<1024,'SAMPLING_LIMIT','Sampling exceeded its bounded digest budget');const bytes=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(`RIVEXIS_BOOTSTRAP_INDEX_V1|${seed}|${counter++}`));requireValue(bytes instanceof ArrayBuffer&&bytes.byteLength===32,'SAMPLING_UNAVAILABLE','No usable seeded sample was produced');view=new DataView(bytes);cursor=0;}
  return view.getUint32(4*cursor++,false);
 }
 for(let i=0;i<count;i++){let selected=null;for(let attempt=0;attempt<16;attempt++){const value=await word();if(value<acceptedLimit){selected=value%rowCount;break}}requireValue(selected!==null,'SAMPLING_LIMIT','Sampling exceeded its bounded rejection budget');indices.push(selected)}
 return Object.freeze(indices);
}
