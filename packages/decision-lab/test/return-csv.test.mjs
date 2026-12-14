import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseReturnCsv,exportReturnCsv} from '../return-csv.mjs';
import {alignedReturnEconomicRequest,evaluateAlignedReturns} from '../aligned-returns.mjs';
const headers=['assetId','quoteCurrency','startAt','endAt','value','sourceClass','sourceLabel','sourceAsOf'];
const options={baseCurrency:'USD',returnBasis:'PRICE_ONLY',periodSeconds:86400,alignment:'COMMON_INTERVAL_INTERSECTION'};
const baseRow=['manual:a','USD','2026-01-01T00:00:00Z','2026-01-02T00:00:00Z','-0.05','SYNTHETIC_TEST','Synthetic only','2026-01-10T00:00:00Z'];
const quote=value=>'"'+value.replaceAll('"','""')+'"';
function csv(rows=[baseRow],header=headers,separator='\r\n'){return [header,...rows].map(row=>row.map(quote).join(',')).join(separator)+separator;}
const reject=(text,code,settings=options)=>assert.throws(()=>parseReturnCsv(text,settings),error=>error.code===code);

test('synthetic CSV preserves exact negative decimals and source declarations without upload',()=>{
 const imported=parseReturnCsv(csv(),options);assert.equal(imported.request.series[0].observations[0].value,'-0.05');assert.equal(imported.request.series[0].source.sourceClass,'SYNTHETIC_TEST');assert.equal(imported.importReport.recordCount,1);assert.equal(imported.importReport.crlfRecordSeparators,2);assert.equal(imported.importReport.dataUploaded,false);assert.equal(imported.importReport.verifiedObservation,false);assert.deepEqual(imported.importReport.cleaning,[]);assert.equal(imported.importReport.alignedRows,1);assert.ok(Object.isFrozen(imported.request.series[0].observations));
});
test('quoted comma, doubled quote and Unicode labels round-trip without provenance loss',()=>{
 const row=[...baseRow];row[6]='Synthetic, "quoted" Δ ₹ 🧪';const imported=parseReturnCsv(csv([row]),options);assert.equal(imported.request.series[0].source.label,row[6]);const exported=exportReturnCsv(imported.request);assert.equal(exported.exportReport.sourceLabelsMayDiffer,false);assert.deepEqual(exported.exportReport.escapedCells,[]);assert.equal(alignedReturnEconomicRequest(parseReturnCsv(exported.text,options).request),alignedReturnEconomicRequest(imported.request));
});
test('header reordering, LF and a leading BOM are explicit supported format changes',()=>{
 const reversed=[...headers].reverse(),row=[...baseRow].reverse();const imported=parseReturnCsv('\uFEFF'+csv([row],reversed,'\n'),options);assert.equal(imported.request.series[0].assetId,'manual:a');assert.equal(imported.importReport.hadLeadingBom,true);assert.deepEqual(imported.importReport.cleaning,['REMOVED_LEADING_BOM']);assert.equal(imported.importReport.lfRecordSeparators,2);assert.equal(imported.importReport.crlfRecordSeparators,0);
});
test('interleaved assets retain per-asset time order and disclose dropped intervals',()=>{
 const a=[...baseRow],b=[...baseRow],a2=[...baseRow];b[0]='manual:b';a2[2]='2026-01-02T00:00:00Z';a2[3]='2026-01-03T00:00:00Z';a2[4]='0.1';const imported=parseReturnCsv(csv([a,b,a2]),options);assert.equal(imported.importReport.assetCount,2);assert.equal(imported.importReport.alignedRows,1);assert.equal(imported.importReport.coverage[0].droppedIntervals.length,1);assert.equal(imported.request.series[0].observations.length,2);
});
test('normal final separator is optional but an extra blank record is rejected',()=>{
 assert.equal(parseReturnCsv(csv().slice(0,-2),options).importReport.recordCount,1);reject(csv()+'\r\n','CSV_COLUMNS');
});
test('malformed quoting is rejected before any calculation',()=>{
 reject(csv()+'"unterminated','CSV_SYNTAX');reject(headers.join(',')+'\n'+baseRow.map((x,i)=>i===6?'bad"quote':x).join(','),'CSV_SYNTAX');reject(csv().replace('"Synthetic only"','"Synthetic only" trailing'),'CSV_SYNTAX');reject(csv().replaceAll('\r\n','\r'),'CSV_SYNTAX');
});
test('embedded quoted newlines cannot enter plain source labels',()=>{
 const row=[...baseRow];row[6]='Synthetic\nsecond line';reject(csv([row]),'INVALID_SOURCE');
});
for(const [index,value] of ['=1+1','+DDE()','-DDE()','@SUM(A1)','  =1','\t=1','＝1','＋1','－1','＠SUM(A1)'].entries())test(`spreadsheet formula prefix rejected ${index}`,()=>{const row=[...baseRow];row[6]=value;reject(csv([row]),'CSV_FORMULA');});
test('financial formulas, percentages and locale comma decimals never become returns',()=>{
 for(const value of ['=1+1','-1+1','1%','0,1','1e-2']){const row=[...baseRow];row[4]=value;reject(csv([row]),'INVALID_DECIMAL');}
});
test('formula-safe export reports escaped metadata and preserves numeric negative returns',()=>{
 const imported=parseReturnCsv(csv(),options);const input=structuredClone(imported.request);input.series[0].source.label=' =HYPERLINK("https://example.invalid")';const before=JSON.stringify(input),exported=exportReturnCsv(input);assert.equal(JSON.stringify(input),before);assert.equal(exported.exportReport.financialValuesChanged,false);assert.equal(exported.exportReport.sourceLabelsMayDiffer,true);assert.deepEqual(exported.exportReport.escapedCells,[{record:1,column:'sourceLabel',action:'PREFIXED_APOSTROPHE'}]);const restored=parseReturnCsv(exported.text,options).request;assert.equal(restored.series[0].source.label,"'"+input.series[0].source.label);assert.equal(restored.series[0].observations[0].value,'-0.05');assert.notEqual(alignedReturnEconomicRequest(restored),alignedReturnEconomicRequest(input));assert.deepEqual(evaluateAlignedReturns(restored).series[0].values,evaluateAlignedReturns(input).series[0].values);
});
test('export validates input before serialization and never freezes the caller',()=>{
 const input=structuredClone(parseReturnCsv(csv(),options).request);const result=exportReturnCsv(input);assert.equal(Object.isFrozen(input),false);assert.ok(Object.isFrozen(result.exportReport.escapedCells));input.series[0].observations[0].value='NaN';assert.throws(()=>exportReturnCsv(input),error=>error.code==='INVALID_DECIMAL');
});
test('source ambiguity, duplicate periods and nonmonotone rows are explicit errors',()=>{
 for(const column of [1,5,6,7]){const changed=[...baseRow];changed[column]=['EUR','USER_SUPPLIED_UNVERIFIED','Other source','2026-01-11T00:00:00Z'][[1,5,6,7].indexOf(column)];reject(csv([baseRow,changed]),'AMBIGUOUS_SOURCE');}reject(csv([baseRow,baseRow]),'OVERLAPPING_INTERVAL');
});
test('unknown or duplicate headers and wrong record widths are never guessed',()=>{
 reject(csv([baseRow],[...headers.slice(0,7),'unknown']),'CSV_HEADER');reject(csv([baseRow],[...headers.slice(0,7),'assetId']),'CSV_HEADER');reject(csv([[...baseRow,'extra']]),'CSV_COLUMNS');reject(csv([baseRow.slice(0,7)]),'CSV_COLUMNS');reject(csv([baseRow],headers.map(x=>' '+x)),'CSV_HEADER');
});
test('text/UTF8/cell/record limits reject oversized input without truncation',()=>{
 reject('x'.repeat(524289),'CSV_LIMIT');reject('₹'.repeat(400000),'CSV_LIMIT');const row=[...baseRow];row[6]='x'.repeat(513);reject(csv([row]),'CSV_LIMIT');reject(csv(Array.from({length:1025},()=>baseRow)),'CSV_LIMIT');
});
test('Unicode, control characters and non-CSV inputs fail closed',()=>{
 for(const text of ['\uD800','\uDC00','\u0000'])reject(text,'INVALID_CSV');reject({},'INVALID_CSV');reject('','CSV_LIMIT');reject(headers.join(','),'INSUFFICIENT_SAMPLE');reject('https://example.invalid/data.csv','INSUFFICIENT_SAMPLE');
});
test('unsupported options and forged observation classes cannot upgrade trust',()=>{
 reject(csv(),'INVALID_FIELDS',{...options,upload:true});const row=[...baseRow];row[5]='VERIFIED_OBSERVATION';reject(csv([row]),'UNSUPPORTED_SOURCE');reject(csv(),'UNSUPPORTED_FREQUENCY',{...options,periodSeconds:0});reject(csv(),'INCOMPATIBLE_CURRENCY',{...options,baseCurrency:'EUR'});const getters={...options};Object.defineProperty(getters,'alignment',{get(){throw Error('must not execute');}});reject(csv(),'INVALID_RECORD',getters);
});

test('CSV1024-record capacity reconciles all rows and never uploads',()=>{
 const at=index=>new Date(Date.UTC(2026,0,1)+index*86400000).toISOString().replace('.000Z','Z');const rows=[];
 for(let day=0;day<256;day++)for(let asset=0;asset<4;asset++)rows.push([`manual:asset${asset}`,'USD',at(day),at(day+1),'0','SYNTHETIC_TEST','Capacity fixture','2027-01-01T00:00:00Z']);
 const result=parseReturnCsv(csv(rows),options);assert.equal(result.importReport.recordCount,1024);assert.equal(result.importReport.assetCount,4);assert.equal(result.importReport.alignedRows,256);assert.equal(result.importReport.dataUploaded,false);
});
test('large decimal spellings survive adapter export and import exactly',()=>{
 const row=[...baseRow];row[4]='9007199254740993.000000000000000000000000000000000001';const parsed=parseReturnCsv(csv([row]),options);const restored=parseReturnCsv(exportReturnCsv(parsed.request).text,options);assert.equal(restored.request.series[0].observations[0].value,row[4]);
});

test('published example CSV is explicitly synthetic and reconciles its four observations',()=>{
 const text=readFileSync(new URL('fixtures/synthetic-returns-v1.csv',import.meta.url),'utf8');const result=parseReturnCsv(text,options);assert.equal(result.importReport.recordCount,4);assert.equal(result.importReport.alignedRows,2);assert.ok(result.request.series.every(row=>row.source.sourceClass==='SYNTHETIC_TEST'&&row.source.label==='Synthetic example only'));
});
