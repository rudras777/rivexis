/** Validate only the isolated original public-policy diagnostic, never customer data. */
import {readFileSync,lstatSync} from 'node:fs';
const path=new URL('../../test-results/firefox-nojs-results.json',import.meta.url);
if(lstatSync(path).size>5_000_000)throw Error('Diagnostic report exceeds bound');
const report=JSON.parse(readFileSync(path,'utf8')),tests=[];
function walk(suites){for(const suite of suites??[]){for(const spec of suite.specs??[])for(const test of spec.tests??[])tests.push({title:spec.title,test});walk(suite.suites)}}
walk(report.suites);
const title='without JavaScript public content and policies remain reachable, optional media absent';
const complete=report.stats?.expected===20&&report.stats.unexpected===0&&report.stats.skipped===0&&report.stats.flaky===0&&Array.isArray(report.errors)&&report.errors.length===0&&tests.length===20&&tests.every(row=>row.title===title&&row.test.projectName==='firefox'&&row.test.expectedStatus==='passed'&&row.test.results?.length===1&&row.test.results[0].status==='passed');
console.log(JSON.stringify({scope:'Original no-JavaScript public policy case; twenty repetitions; no retries',complete,stats:report.stats,errors:report.errors}));
if(!complete)throw Error('No-JavaScript diagnostic incomplete or failed; existing full compatibility gate remains required');
