/** Bounded local CSV text adapter; never uploads or evaluates spreadsheet contents. */
import {requireValue} from './decimal.mjs';
import {record,assetId,deepFreeze,canonicalSerialize} from './contracts.mjs';
import {evaluateAlignedReturns} from './aligned-returns.mjs';

const HEADERS=Object.freeze(['assetId','quoteCurrency','startAt','endAt','value','sourceClass','sourceLabel','sourceAsOf']);
const MAX_TEXT_UNITS=524288,MAX_UTF8_BYTES=1048576,MAX_CELL_UNITS=512;
const formulaPrefix=/^[\s\uFEFF]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/u;
function textSize(text){
 requireValue(typeof text==='string','INVALID_CSV','Supply decoded CSV text, not a file path or URL');
 requireValue(text.length>0&&text.length<=MAX_TEXT_UNITS,'CSV_LIMIT','CSV text must contain1to524288UTF-16 code units');
 for(let index=0;index<text.length;index++){const code=text.charCodeAt(index);if(code>=0xD800&&code<=0xDBFF){const next=text.charCodeAt(++index);requireValue(next>=0xDC00&&next<=0xDFFF,'INVALID_CSV','CSV text contains an unpaired Unicode surrogate');}else requireValue(code<0xDC00||code>0xDFFF,'INVALID_CSV','CSV text contains an unpaired Unicode surrogate');}
 const bytes=new TextEncoder().encode(text).length;
 requireValue(bytes<=MAX_UTF8_BYTES,'CSV_LIMIT','Supplied text UTF-8 encoding exceeds1048576bytes');
 requireValue(!/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text),'INVALID_CSV','CSV contains unsupported control characters');
 return bytes;
}
function decodeRows(text){
 let field='',row=[],rows=[],state='START',pending=false,lf=0,crlf=0;
 function endField(){requireValue(field.length<=MAX_CELL_UNITS,'CSV_LIMIT','CSV cell exceeds512code units');row.push(field);requireValue(row.length<=HEADERS.length,'CSV_COLUMNS','CSV record contains too many columns');field='';state='START';}
 function endRow(){endField();rows.push(row);requireValue(rows.length<=1025,'CSV_LIMIT','CSV supports at most1024 data records');row=[];pending=false;}
 for(let index=0;index<text.length;index++){
  const char=text[index];pending=true;
  if(state==='QUOTED'){
   if(char==='"'){if(text[index+1]==='"'){field+='"';index++;}else state='AFTER_QUOTE';}
   else field+=char;
  }else if(char===',')endField();
  else if(char==='\n'||char==='\r'){
   if(char==='\r'){requireValue(text[index+1]==='\n','CSV_SYNTAX','Use LF or CRLF record separators, not a lone carriage return');index++;crlf++;}else lf++;
   endRow();
  }else if(state==='AFTER_QUOTE')requireValue(false,'CSV_SYNTAX','Only a delimiter or record separator may follow a closing quote');
  else if(char==='"'){requireValue(state==='START','CSV_SYNTAX','A quote inside an unquoted cell is invalid');state='QUOTED';}
  else{field+=char;state='UNQUOTED';}
  requireValue(field.length<=MAX_CELL_UNITS,'CSV_LIMIT','CSV cell exceeds512code units');
 }
 requireValue(state!=='QUOTED','CSV_SYNTAX','Quoted CSV cell is not closed');
 if(pending||row.length||field.length||state==='AFTER_QUOTE')endRow();
 return {rows,lf,crlf};
}
function importOptions(options){
 const fields=['baseCurrency','returnBasis','periodSeconds','alignment'];record(options,fields);
 requireValue(Reflect.ownKeys(options).length===fields.length&&fields.every(key=>Object.hasOwn(Object.getOwnPropertyDescriptor(options,key),'value')),'INVALID_RECORD','Import options must be plain JSON data');
 return {...options};
}

export function parseReturnCsv(text,options){
 const utf8Bytes=textSize(text),hadLeadingBom=text.startsWith('\uFEFF');
 const {rows,lf,crlf}=decodeRows(hadLeadingBom?text.slice(1):text);
 requireValue(rows.length>=2,'INSUFFICIENT_SAMPLE','CSV needs a header and at least one data record');
 const header=rows[0];requireValue(header.length===HEADERS.length&&new Set(header).size===HEADERS.length&&header.every(name=>HEADERS.includes(name)),'CSV_HEADER','Use each required version1header exactly once; unknown, trimmed or duplicate headers are unsupported');
 const grouped=new Map();
 for(const [index,cells] of rows.slice(1).entries()){
  requireValue(cells.length===HEADERS.length,'CSV_COLUMNS',`CSV data record${index+1} must contain eight columns; blank records are not silently removed`);
  const values=Object.fromEntries(header.map((name,column)=>[name,cells[column]]));
  for(const name of HEADERS)if(name!=='value')requireValue(!formulaPrefix.test(values[name]),'CSV_FORMULA',`Spreadsheet formula prefix is unsupported in column${name}; use plain text`);
  const id=assetId(values.assetId),source={sourceClass:values.sourceClass,label:values.sourceLabel,asOf:values.sourceAsOf};
  if(!grouped.has(id))grouped.set(id,{assetId:id,quoteCurrency:values.quoteCurrency,source,observations:[]});
  const item=grouped.get(id);
  requireValue(item.quoteCurrency===values.quoteCurrency&&item.source.sourceClass===source.sourceClass&&item.source.label===source.label&&item.source.asOf===source.asOf,'AMBIGUOUS_SOURCE','Repeated asset rows must retain the same currency and source metadata');
  item.observations.push({startAt:values.startAt,endAt:values.endAt,value:values.value});
 }
 const request={schemaVersion:'1',modelId:'manual-aligned-returns',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',...importOptions(options),series:[...grouped.values()]};
 const evaluated=evaluateAlignedReturns(request);
 return deepFreeze({request,importReport:{format:'RIVEXIS_RETURN_CSV_V1',recordCount:rows.length-1,assetCount:request.series.length,utf8EncodedTextBytes:utf8Bytes,hadLeadingBom,lfRecordSeparators:lf,crlfRecordSeparators:crlf,cleaning:hadLeadingBom?['REMOVED_LEADING_BOM']:[],alignedRows:evaluated.n,coverage:evaluated.coverage,gaps:evaluated.gaps,dataUploaded:false,verifiedObservation:false,notice:'Only UTF-8 encoding of supplied decoded text is measured; original file encoding/bytes and source rights are not verified. No trimming, sorting, duplicate removal, locale conversion, formula execution or filling.'}});
}

export function exportReturnCsv(input){
 evaluateAlignedReturns(input);
 const request=JSON.parse(canonicalSerialize(input)),escapedCells=[];
 const quote=value=>'"'+value.replaceAll('"','""')+'"';
 const lines=[HEADERS.map(quote).join(',')];let records=0;
 for(const item of [...request.series].sort((a,b)=>a.assetId<b.assetId?-1:a.assetId>b.assetId?1:0))for(const row of item.observations){
  records++;
  const values={assetId:assetId(item.assetId),quoteCurrency:item.quoteCurrency,startAt:row.startAt,endAt:row.endAt,value:row.value,sourceClass:item.source.sourceClass,sourceLabel:item.source.label,sourceAsOf:item.source.asOf};
  lines.push(HEADERS.map(name=>{
   let value=values[name];
   // The value column already passed exact decimal validation; negative decimal returns are not formulas.
   if(name!=='value'&&formulaPrefix.test(value)){value="'"+value;escapedCells.push({record:records,column:name,action:'PREFIXED_APOSTROPHE'});}
   return quote(value);
  }).join(','));
 }
 const text=lines.join('\r\n')+'\r\n';textSize(text);
 return deepFreeze({text,exportReport:{format:'RIVEXIS_RETURN_CSV_V1',recordCount:records,escapedCells,financialValuesChanged:false,sourceLabelsMayDiffer:escapedCells.length>0,notice:'CSV formula-triggering text prefixes are escaped with an apostrophe. That escape is literal on re-import and can change source-label identity; use canonical JSON evidence for lossless provenance. Decimal spelling is retained here, but spreadsheet applications may coerce or round numeric cells. No workbook or arbitrary spreadsheet-engine safety certification.'}});
}
