/** Only local synthetic test artifacts; never browser profiles, auth headers or customer data. */
import {existsSync,readFileSync,readdirSync,lstatSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../../apps/web/test-results/',import.meta.url));
const report=path.join(root,'compatibility-results.json');
const expectedNames=new Set(['monitor rejects invalid block identity without replacing verified evidence','verification works with a manually supplied email when session storage is blocked']);
let complete=false;
if(existsSync(report)&&lstatSync(report).isFile()&&lstatSync(report).size<=5_000_000){
 const result=JSON.parse(readFileSync(report,'utf8'));
 const tests=[];
 function walk(suites){for(const suite of suites??[]){for(const spec of suite.specs??[])for(const test of spec.tests??[])tests.push({title:spec.title,test});walk(suite.suites)}}
 walk(result.suites);
 complete=result.stats?.expected===40&&result.stats.unexpected===0&&result.stats.skipped===0&&result.stats.flaky===0&&Array.isArray(result.errors)&&result.errors.length===0
  &&tests.length===40&&[...expectedNames].every(name=>tests.filter(item=>item.title===name).length===20)
  &&tests.every(({title,test})=>expectedNames.has(title)&&test.projectName==='firefox'&&test.expectedStatus==='passed'&&test.results?.length===1&&test.results[0].status==='passed');
 console.log(JSON.stringify({scope:'Two frozen fixture cases; twenty repetitions each; no retries; stop on first failure',complete,stats:result.stats,errors:result.errors},null,2));
}
let printed=0;
if(existsSync(root))for(const entry of readdirSync(root,{withFileTypes:true})){
 if(!entry.isDirectory()||!(/^(bounded-monitor-lifecycle|browser-storage-resilience)/.test(entry.name)))continue;
 const context=path.join(root,entry.name,'error-context.md');
 if(!existsSync(context)||!lstatSync(context).isFile()||lstatSync(context).size>200_000)continue;
 console.log(`Synthetic fixture failure: ${entry.name}\n${readFileSync(context,'utf8').split('\n').slice(0,160).join('\n')}`);
 if(++printed===4)break;
}
if(!printed)console.log('No matching failed fixture context was produced. This is not a test-pass assertion.');
if(!complete){console.error('Bounded Firefox diagnostic incomplete or failed; this does not waive the existing strict compatibility gate.');process.exitCode=1}
