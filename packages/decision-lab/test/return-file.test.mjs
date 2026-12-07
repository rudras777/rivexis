import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {parseReturnCsvBytes,createReturnFileEvidence} from '../return-file.mjs';
import {canonicalSerialize} from '../contracts.mjs';
import {alignedReturnEconomicRequest} from '../aligned-returns.mjs';
import {SYNTHETIC_RETURN_CSV} from '../return-example.mjs';
const settings={baseCurrency:'USD',returnBasis:'PRICE_ONLY',periodSeconds:86400,alignment:'COMMON_INTERVAL_INTERSECTION'};
const bytes=()=>new TextEncoder().encode(SYNTHETIC_RETURN_CSV);
const at='2026-01-10T00:00:00Z';
test('strict byte decoder preserves BOM reporting and exact supplied byte length',()=>{
 const input=new Uint8Array([239,187,191,...bytes()]);const result=parseReturnCsvBytes(input,settings);assert.equal(result.importReport.hadLeadingBom,true);assert.equal(result.importReport.suppliedByteLength,input.length);assert.equal(result.importReport.utf8EncodedTextBytes,input.length);assert.equal(result.importReport.encoding,'UTF-8_STRICT');assert.equal(result.importReport.dataUploaded,false);
});
for(const [index,input] of [new Uint8Array(),new Uint8Array(1048577),new Uint8Array([0xC0,0xAF]),new Uint8Array([0xED,0xA0,0x80]),new Uint8Array([0xFF,0xFE,0,0]),'https://example.invalid/data.csv'].entries())test(`invalid file bytes${index} fail closed`,()=>{assert.throws(()=>parseReturnCsvBytes(input,settings));});
test('sample mean/covariance/linking reconcile independent hand goldens with unverified sources',()=>{
 const result=parseReturnCsvBytes(bytes(),settings);assert.equal(result.importReport.alignedRows,2);assert.equal(result.importReport.recordCount,4);assert.equal(result.importReport.verifiedObservation,false);
});
test('byte and envelope digests agree with independent Node crypto and exclude generation time',async()=>{
 const input=bytes(),report=await createReturnFileEvidence(input,settings,{generatedAt:at,cryptoProvider:webcrypto});assert.equal(report.byteFingerprint,createHash('sha256').update(input).digest('hex'));assert.equal(report.requestFingerprint,createHash('sha256').update(canonicalSerialize({evidenceSchemaVersion:'1',format:'RIVEXIS_RETURN_CSV_V1',byteFingerprint:report.byteFingerprint,request:JSON.parse(alignedReturnEconomicRequest(report.request)),importReport:report.importReport})).digest('hex'));const later=await createReturnFileEvidence(input,settings,{generatedAt:'2026-01-11T00:00:00Z',cryptoProvider:webcrypto});assert.equal(report.requestFingerprint,later.requestFingerprint);assert.equal(report.result.series[0].arithmeticMean.toDecimal(6),'0.000000');assert.equal(report.result.series[1].arithmeticMean.toDecimal(6),'0.005000');assert.equal(report.result.covarianceMatrix[0][1].toDecimal(6),'-0.000500');assert.equal(report.result.series[0].cumulativeReturn.toDecimal(6),'-0.000100');assert.equal(report.result.series[1].cumulativeReturn.toDecimal(6),'0.009400');
});
test('source bytes are snapshotted before asynchronous hashing and caller memory remains mutable',async()=>{
 const input=bytes(),expected=createHash('sha256').update(input).digest('hex'),promise=createReturnFileEvidence(input,settings,{generatedAt:at,cryptoProvider:webcrypto});input.fill(0);const result=await promise;assert.equal(result.byteFingerprint,expected);assert.ok(Object.isFrozen(result.result.series));
});
test('file identity changes for BOM/newline differences while semantic input remains consistent',async()=>{
 const a=await createReturnFileEvidence(bytes(),settings,{generatedAt:at,cryptoProvider:webcrypto});const b=await createReturnFileEvidence(new TextEncoder().encode('\uFEFF'+SYNTHETIC_RETURN_CSV),settings,{generatedAt:at,cryptoProvider:webcrypto});assert.deepEqual(a.request,b.request);assert.notEqual(a.byteFingerprint,b.byteFingerprint);assert.notEqual(a.requestFingerprint,b.requestFingerprint);
});
test('unsupported hashing/invalid timestamp reject evidence and synthetic example stays identical',async()=>{
 await assert.rejects(createReturnFileEvidence(bytes(),settings,{generatedAt:at,cryptoProvider:{}}),error=>error.code==='HASH_UNAVAILABLE');await assert.rejects(createReturnFileEvidence(bytes(),settings,{generatedAt:'2026-02-30T00:00:00Z',cryptoProvider:webcrypto}),error=>error.code==='INVALID_TIME');assert.equal(SYNTHETIC_RETURN_CSV,readFileSync(new URL('fixtures/synthetic-returns-v1.csv',import.meta.url),'utf8').replaceAll('\r\n','\n'));
});

test('CRLF file bytes keep their own identity and interpretation changes remain hash-bound',async()=>{
 const input=bytes(),a=await createReturnFileEvidence(input,settings,{generatedAt:at,cryptoProvider:webcrypto}),b=await createReturnFileEvidence(new TextEncoder().encode(SYNTHETIC_RETURN_CSV.replaceAll('\n','\r\n')),settings,{generatedAt:at,cryptoProvider:webcrypto}),c=await createReturnFileEvidence(input,{...settings,returnBasis:'TOTAL_RETURN_SUPPLIED'},{generatedAt:at,cryptoProvider:webcrypto});assert.deepEqual(a.request,b.request);assert.notEqual(a.byteFingerprint,b.byteFingerprint);assert.notEqual(a.requestFingerprint,b.requestFingerprint);assert.equal(a.byteFingerprint,c.byteFingerprint);assert.notEqual(a.requestFingerprint,c.requestFingerprint);
});
test('only the selected byte view is copied and hashed, never adjacent buffer contents',async()=>{
 const contents=bytes(),container=new Uint8Array(contents.length+4);container.set([1,2]);container.set(contents,2);container.set([3,4],contents.length+2);const selected=container.subarray(2,contents.length+2),report=await createReturnFileEvidence(selected,settings,{generatedAt:at,cryptoProvider:webcrypto});assert.equal(report.byteFingerprint,createHash('sha256').update(contents).digest('hex'));assert.equal(report.importReport.suppliedByteLength,contents.length);
});
