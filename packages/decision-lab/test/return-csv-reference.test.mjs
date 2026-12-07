import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseReturnCsv,exportReturnCsv} from '../return-csv.mjs';
const fixture=JSON.parse(readFileSync(new URL('return-csv-reference-v1.json',import.meta.url),'utf8'));
test('32 independent CSV writer manifests preserve exact decoded requests and provenance',()=>{
 assert.equal(fixture.sourceClass,'SYNTHETIC_TEST');assert.equal(fixture.cases.length,32);
 for(const row of fixture.cases){const result=parseReturnCsv(row.text,row.options);assert.deepEqual(result.request,row.expectedRequest);assert.equal(result.importReport.recordCount,row.records);assert.equal(result.importReport.hadLeadingBom,row.bom);}
});
test('independent Python CSV reader decodes all32 product exports without numerical coercion',()=>{
 const texts=fixture.cases.map(row=>exportReturnCsv(row.expectedRequest).text);
 const result=spawnSync('python',[fileURLToPath(new URL('../../../scripts/decision-lab/reference_return_csv.py',import.meta.url)),'--decode-exports'],{input:JSON.stringify(texts),encoding:'utf8',windowsHide:true,timeout:10000,maxBuffer:4*1024*1024});assert.equal(result.status,0,result.stderr);const decoded=JSON.parse(result.stdout);assert.equal(decoded.length,fixture.cases.length);for(const [index,rows] of decoded.entries()){const expected=fixture.cases[index].expectedExportRows;assert.equal(rows.length,expected.length);for(const [row,cells] of rows.entries()){assert.equal(cells.length,expected[row].length);for(const [column,value] of cells.entries())assert.equal(value,expected[row][column],`Case${index} record${row} column${column}`);}}
});
