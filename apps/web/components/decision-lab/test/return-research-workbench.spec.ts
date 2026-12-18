import {test,expect,type Page} from '../../../e2e/browser-test';
import AxeBuilder from '@axe-core/playwright';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {SYNTHETIC_RETURN_CSV,canonicalSerialize,alignedReturnEconomicRequest} from '../../../../../packages/decision-lab/index.mjs';
const analyze=(page:Page)=>page.getByRole('button',{name:'Analyze returns',exact:true}).click();
const example=(page:Page)=>page.getByRole('button',{name:'Load synthetic example',exact:true}).click();
const asset=(page:Page,id:string)=>page.getByRole('region',{name:`${id} estimates`,exact:true});
async function conventions(page:Page){await page.getByLabel('Fixed period (seconds)',{exact:true}).fill('86400');await page.getByLabel('Supplied return definition',{exact:true}).selectOption('PRICE_ONLY');}
async function choose(page:Page,content:string|Buffer,name='supplied.csv'){await page.getByLabel('Return CSV file',{exact:true}).setInputFiles({name,mimeType:'text/csv',buffer:typeof content==='string'?Buffer.from(content,'utf8'):content});}
test.beforeEach(async({page})=>{
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(!['localhost','127.0.0.1'].includes(url.hostname))return route.abort();if(url.pathname==='/health')return route.fulfill({json:{status:'ready'}});if(url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{detail:'Isolated fixture; upstream disabled'}});return route.continue()});
 await page.goto('/decision-lab/returns',{waitUntil:'domcontentloaded'});await expect(page.getByRole('heading',{name:'Return research',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Analyze returns',exact:true})).toBeEnabled();
});
test('blank inputs invent no history and explicit synthetic example reconciles exact goldens',async({page})=>{
 await expect(page.getByLabel('Fixed period (seconds)',{exact:true})).toBeEmpty();await expect(page.getByLabel('Supplied return definition',{exact:true})).toHaveValue('');await expect(page.getByRole('button',{name:'Export JSON evidence'})).toHaveCount(0);await example(page);await analyze(page);await expect(asset(page,'manual:sample-a').locator('[data-metric=mean]')).toHaveText('0');await expect(asset(page,'manual:sample-b').locator('[data-metric=mean]')).toHaveText('0.005');await expect(asset(page,'manual:sample-a').locator('[data-metric=cumulative]')).toHaveText('-0.0001');await expect(asset(page,'manual:sample-b').locator('[data-metric=cumulative]')).toHaveText('0.0094');await expect(page.getByRole('heading',{name:'Common-period estimates',exact:true})).toBeFocused();await expect(page.getByText(/MANUAL SUPPLIED DATA/)).toContainText('PARTIAL');
});
test('chosen UTF8 file preserves BOM/coverage and covariance with no source upgrade',async({page})=>{
 await conventions(page);await choose(page,'\uFEFF'+SYNTHETIC_RETURN_CSV);await analyze(page);await expect(page.getByText(/Leading BOM removed and reported/)).toBeVisible();await page.getByText('Coverage, covariance and method',{exact:true}).click();await expect(page.getByRole('region',{name:'Covariance matrix',exact:true})).toContainText('-0.0005');await expect(page.getByText(/SYNTHETIC_TEST · as of/)).toHaveCount(2);
});
test('edits and Clear invalidate data, export and pending source selection',async({page})=>{
 await example(page);await analyze(page);await expect(asset(page,'manual:sample-a')).toBeVisible();await expect(page.getByRole('heading',{name:'Common-period estimates',exact:true})).toBeFocused();await page.getByLabel('Valuation currency',{exact:true}).fill('EUR');await expect(page.getByLabel('Valuation currency',{exact:true})).toHaveValue('EUR');await expect(asset(page,'manual:sample-a')).toHaveCount(0);await expect(page.getByRole('button',{name:'Export JSON evidence'})).toHaveCount(0);await page.getByRole('button',{name:'Clear',exact:true}).click();await expect(page.getByLabel('Fixed period (seconds)',{exact:true})).toBeEmpty();await expect(page.getByText(/Selected in memory:/)).toHaveCount(0);
});
for(const [name,content,message] of [
 ['invalid-utf8.csv',Buffer.from([0xff,0xfe,0,0]),'valid UTF-8'],
 ['binary.txt',Buffer.from('not csv'),'nonempty .csv'],
 ['oversized.csv',Buffer.alloc(1048577),'up to 1 MiB'],
 ['malformed.csv',Buffer.from('a,b,c\n"unclosed'),'not closed'],
 ['formula.csv',Buffer.from(SYNTHETIC_RETURN_CSV.replaceAll('Synthetic example only','=HYPERLINK(x)')),'formula prefix'],
 ] as const)test(`rejects ${name} without a fabricated result`,async({page})=>{
 await conventions(page);await choose(page,content,name);if(['invalid-utf8.csv','malformed.csv','formula.csv'].includes(name))await analyze(page);await expect(page.locator('form [role=alert]')).toContainText(message);await expect(page.getByRole('button',{name:'Export JSON evidence'})).toHaveCount(0);await expect(asset(page,'manual:sample-a')).toHaveCount(0);
});
test('a gap disables full-window cumulative return and exact matching rejects mismatched periods',async({page})=>{
 const lines=SYNTHETIC_RETURN_CSV.trimEnd().split('\n'),a=lines[3].split(','),b=lines[4].split(',');for(const row of [a,b]){row[2]='2026-01-03T00:00:00Z';row[3]='2026-01-04T00:00:00Z';}const text=[...lines.slice(0,4),a.join(','),b.join(',')].join('\n')+'\n';await conventions(page);await choose(page,text);await analyze(page);await expect(page.getByText(/2 common periods/)).toBeVisible();await expect(asset(page,'manual:sample-a').locator('[data-metric=cumulative]')).toHaveText('Unavailable');await page.getByLabel('Interval alignment',{exact:true}).selectOption('EXACT_INTERVAL_MATCH');await analyze(page);await expect(page.locator('form [role=alert]')).toContainText('Exact matching requires');
});
test('malicious source markup remains inert text',async({page})=>{
 const dialogs:string[]=[];page.on('dialog',dialog=>{dialogs.push(dialog.message());void dialog.dismiss()});await conventions(page);await choose(page,SYNTHETIC_RETURN_CSV.replaceAll('Synthetic example only','<img src=x onerror=alert(1)>'));await analyze(page);await expect(asset(page,'manual:sample-a')).toContainText('<img src=x onerror=alert(1)>');await expect(page.locator('img[src="x"]')).toHaveCount(0);expect(dialogs).toEqual([]);
});
test('file read completion cannot restore a cleared result',async({page})=>{
 await page.evaluate(()=>{const original=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){return new Promise(resolve=>setTimeout(()=>{void original.call(this).then(resolve)},250))}});await conventions(page);await choose(page,SYNTHETIC_RETURN_CSV);await page.getByRole('button',{name:'Clear',exact:true}).click();await page.waitForTimeout(400);await expect(asset(page,'manual:sample-a')).toHaveCount(0);await expect(page.getByRole('button',{name:'Export JSON evidence'})).toHaveCount(0);
});
test('download is actual JSON with independent hashes, exact fractions and unverified provenance',async({page})=>{
 await example(page);await analyze(page);const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export JSON evidence'}).click()]);const report=JSON.parse(await readFile((await download.path())!,'utf8'));expect(report.byteFingerprint).toBe(createHash('sha256').update(SYNTHETIC_RETURN_CSV).digest('hex'));const envelope=canonicalSerialize({evidenceSchemaVersion:'1',format:'RIVEXIS_RETURN_CSV_V1',byteFingerprint:report.byteFingerprint,request:JSON.parse(alignedReturnEconomicRequest(report.request)),importReport:report.importReport});expect(report.requestFingerprint).toBe(createHash('sha256').update(envelope).digest('hex'));expect(report.result.series[1].arithmeticMean).toEqual({numerator:'1',denominator:'200'});expect(report.result.provenance.verifiedObservation).toBe(false);expect(report.importReport.encoding).toBe('UTF-8_STRICT');
});
test('edits cancel asynchronous exports rather than downloading a stale report',async({page})=>{
 await example(page);await analyze(page);await page.evaluate(()=>{const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=((algorithm:AlgorithmIdentifier,data:BufferSource)=>new Promise(resolve=>setTimeout(()=>{void original(algorithm,data).then(resolve)},200))) as SubtleCrypto['digest']});let downloads=0;page.on('download',()=>downloads++);await page.getByRole('button',{name:'Export JSON evidence'}).click();await page.getByLabel('Valuation currency',{exact:true}).fill('EUR');await page.waitForTimeout(600);expect(downloads).toBe(0);await expect(page.getByText(/JSON download requested/)).toHaveCount(0);
});
test('offline file analysis never transmits or stores supplied content',async({page,context})=>{
 await conventions(page);const before=await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}})),leaked:string[]=[];page.on('request',request=>{if((request.url()+' '+(request.postData()??'')).includes('PRIVATE_LOCAL_987654'))leaked.push(request.url())});await choose(page,SYNTHETIC_RETURN_CSV.replaceAll('Synthetic example only','PRIVATE_LOCAL_987654'));await expect(page.getByRole('status')).toContainText('File loaded into this page locally');await context.setOffline(true);await analyze(page);await expect(asset(page,'manual:sample-a')).toBeVisible();expect(leaked).toEqual([]);expect(await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}))).toEqual(before);await context.setOffline(false);
});
test('hydration guard prevents native file submission; keyboard uses local analysis',async({page})=>{
 let release!:()=>void;const scripts=new Promise<void>(resolve=>{release=resolve});await page.route('**/*.js',async route=>{await scripts;await route.continue()});await page.reload({waitUntil:'commit'});await expect(page.getByLabel('Return CSV file',{exact:true})).toBeDisabled();await expect(page.getByRole('button',{name:'Analyze returns',exact:true})).toBeDisabled();release();await expect(page.getByRole('button',{name:'Analyze returns',exact:true})).toBeEnabled();await example(page);await page.getByLabel('Fixed period (seconds)',{exact:true}).press('Enter');await expect(asset(page,'manual:sample-b')).toBeVisible();await expect(page).toHaveURL('http://127.0.0.1:3106/decision-lab/returns');
});
for(const theme of ['dark','light'])for(const width of [320,1440])test(`return research ${theme} ${width}px responsive accessibility`,async({page},info)=>{
 await page.setViewportSize({width,height:900});await page.evaluate(value=>{document.documentElement.dataset.theme=value},theme);await example(page);await analyze(page);await page.getByText('Coverage, covariance and method',{exact:true}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);for(const control of await page.locator('fieldset input:visible,fieldset select:visible').all()){const box=await control.boundingBox();expect(box!.width).toBeGreaterThan(100);expect(box!.height).toBeGreaterThanOrEqual(44)}const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();expect(audit.violations.filter(v=>['serious','critical'].includes(v.impact??''))).toEqual([]);await page.screenshot({path:info.outputPath(`return-research-${theme}-${width}.png`),fullPage:true});
});

test('unavailable browser file access stays unavailable without fake data',async({page})=>{
 await page.evaluate(()=>{File.prototype.arrayBuffer=()=>Promise.reject(new DOMException('Fixture read unavailable','NotReadableError'))});await conventions(page);await choose(page,SYNTHETIC_RETURN_CSV);await expect(page.locator('form [role=alert]')).toContainText('browser could not read this local file');await expect(page.getByRole('button',{name:'Export JSON evidence'})).toHaveCount(0);await expect(asset(page,'manual:sample-a')).toHaveCount(0);
});

test('compact mobile research preserves readable assumptions and clear cookie access after export',async({page})=>{
 await page.setViewportSize({width:305,height:900});
 await expect(page.getByText(/Exported data are private and unencrypted/)).not.toBeVisible();
 await page.getByText('Assumptions and data',{exact:true}).click();
 await expect(page.getByText(/Exported data are private and unencrypted/)).toBeVisible();
 expect(await page.getByText(/Declare the actual fixed interval/).evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(14);
 await page.getByText('Assumptions and data',{exact:true}).click();
 await example(page);await analyze(page);
 await page.getByRole('heading',{name:'Common-period estimates',exact:true}).press('Control+End');
 const button=page.getByRole('button',{name:'Export JSON evidence'}),settings=page.getByRole('button',{name:'Cookie Preferences',exact:true});
 await button.scrollIntoViewIfNeeded();
 const a=await button.boundingBox(),b=await settings.boundingBox();expect(a).not.toBeNull();expect(b).not.toBeNull();
 const overlap=Math.max(0,Math.min(a!.x+a!.width,b!.x+b!.width)-Math.max(a!.x,b!.x))*Math.max(0,Math.min(a!.y+a!.height,b!.y+b!.height)-Math.max(a!.y,b!.y));expect(overlap).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await settings.click();await expect(page.getByRole('dialog')).toBeVisible();
 await page.getByRole('button',{name:'Reject Non-Essential Cookies',exact:true}).click();await expect(button).toBeVisible();
});
