import {test,expect,type Page} from '../../../e2e/browser-test';
import AxeBuilder from '@axe-core/playwright';
import {readFile} from 'node:fs/promises';
const field=(page:Page,name:string)=>page.locator(`[name="${name}"]`);
const calculate=(page:Page)=>page.getByRole('button',{name:'Compare scenarios',exact:true}).click();
const example=(page:Page)=>page.getByRole('button',{name:'Load worked example',exact:true}).click();
const outcome=(page:Page,name:string)=>page.getByRole('region',{name:`${name} outcome`,exact:true});
test.beforeEach(async({page})=>{
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(!['localhost','127.0.0.1'].includes(url.hostname))return route.abort();if(url.pathname==='/health')return route.fulfill({json:{status:'ready'}});if(url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{detail:'Isolated fixture; upstream forwarding disabled'}});return route.continue()});
 await page.goto('/decision-lab/compare',{waitUntil:'domcontentloaded'});await expect(page.getByRole('heading',{name:'Sell or borrow',exact:true})).toBeVisible();await expect(field(page,'asOf')).toHaveValue(/^\d{4}-.*Z$/);
});
test('equal cash goal golden outcomes retain the infeasible do-nothing baseline',async({page})=>{
 await example(page);await calculate(page);
 await expect(outcome(page,'Sell asset').locator('[data-metric=endingEquity]')).toHaveText('8000.00');await expect(outcome(page,'Borrow cash').locator('[data-metric=endingEquity]')).toHaveText('7800.00');
 await expect(outcome(page,'Do nothing')).toContainText('INFEASIBLE');await expect(page.getByTestId('loan-minus-sale')).toHaveText('-200.00');await expect(page.getByTestId('comparison-break-even')).toHaveText('1100.00');
 await expect(page.getByRole('heading',{name:'Common-horizon outcomes',exact:true})).toBeFocused();
 await field(page,'terminalPrice').fill('1200');await calculate(page);
 await expect(outcome(page,'Sell asset').locator('[data-metric=endingEquity]')).toHaveText('9600.00');await expect(outcome(page,'Borrow cash').locator('[data-metric=endingEquity]')).toHaveText('9800.00');
});
test('blank economic inputs and edits cannot leave stale outcomes or export',async({page})=>{
 for(const key of ['quantity','cash','price','annualRate','terminalPrice','saleFeeRate','borrowFeeRate'])await expect(field(page,key)).toBeEmpty();
 await expect(page.getByRole('button',{name:'Export JSON evidence'})).toHaveCount(0);await example(page);await calculate(page);await field(page,'price').fill('1001');await expect(page.getByTestId('loan-minus-sale')).toHaveCount(0);await expect(page.getByRole('button',{name:'Export JSON evidence'})).toHaveCount(0);
});
test('known zero loan cap preserves the infeasible reason without a substitute row',async({page})=>{
 await example(page);await page.getByRole('checkbox',{name:'Additional principal cap not supplied',exact:true}).uncheck();await field(page,'borrowPrincipalCap').fill('0');await calculate(page);
 await expect(page.getByText(/Required principal exceeds/)).toBeVisible();await expect(outcome(page,'Borrow cash')).toHaveCount(0);await expect(page.getByTestId('comparison-break-even')).toHaveText('Unavailable');
});
test('already funded cash goal does not fabricate duplicate sale and loan paths',async({page})=>{
 await example(page);await field(page,'cash').fill('3000');await calculate(page);await expect(outcome(page,'Do nothing')).toContainText('COMPLETE');await expect(outcome(page,'Sell asset')).toHaveCount(0);await expect(outcome(page,'Borrow cash')).toHaveCount(0);await expect(page.getByText(/Existing available cash already funds/)).toBeVisible();
});
test('locked holdings fail only the sale and restricted cash cannot finance withdrawal',async({page})=>{
 await example(page);await field(page,'cash').fill('2000');await field(page,'restrictedCash').fill('2000');await field(page,'lockedQuantity').fill('10');await calculate(page);await expect(page.getByText(/Required sale exceeds/)).toBeVisible();await expect(outcome(page,'Sell asset')).toHaveCount(0);await expect(outcome(page,'Borrow cash').locator('[data-metric=endingLiabilities]')).toHaveText('2200.00');
});
test('invalid annual rate or earlier horizon cannot produce a result',async({page})=>{
 await example(page);await field(page,'annualRate').fill('-0.1');await calculate(page);await expect(page.locator('form [role=alert]')).toBeVisible();await expect(page.getByTestId('loan-minus-sale')).toHaveCount(0);await field(page,'annualRate').fill('0.1');await field(page,'horizonAt').fill('2025-12-06T00:00:00Z');await calculate(page);await expect(page.locator('form [role=alert]')).toBeVisible();
});
test('actual JSON download preserves exact states, canonical digest and manual provenance',async({page})=>{
 await example(page);await calculate(page);const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export JSON evidence'}).click();const path=await(await pending).path();expect(path).not.toBeNull();const report=JSON.parse(await readFile(path!,'utf8'));
 expect(report.product).toBe('RIVEXIS — Risk, Value, Execution, Analysis');expect(report.result.financialMetrics.loanMinusSale.exact).toEqual({numerator:'-200',denominator:'1'});expect(report.request.planning.borrowPrincipalCap).toBeNull();expect(report.result.requestFingerprint).toMatch(/^sha256:[0-9a-f]{64}$/);expect(report.result.provenance).toEqual({providerRequests:0,verifiedObservation:false});
});
test('editing during hashing cancels stale export',async({page})=>{
 await page.evaluate(()=>{const digest=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=async(...args:Parameters<SubtleCrypto['digest']>)=>{await new Promise(resolve=>setTimeout(resolve,350));return digest(...args)}});
 await example(page);await calculate(page);let downloads=0;page.on('download',()=>downloads++);await page.getByRole('button',{name:'Export JSON evidence'}).click();await field(page,'terminalPrice').fill('1200');await page.waitForTimeout(550);expect(downloads).toBe(0);await expect(page.getByText(/JSON download requested/)).toHaveCount(0);
});
test('offline calculation transmits and stores no financial input',async({page,context})=>{
 await example(page);const before=await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}})),leaked:string[]=[];page.on('request',request=>{if((request.url()+' '+(request.postData()??'')).includes('98765.4321'))leaked.push(request.url())});await context.setOffline(true);await field(page,'terminalPrice').fill('98765.4321');await calculate(page);await expect(page.getByTestId('loan-minus-sale')).toBeVisible();expect(leaked).toEqual([]);expect(await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}))).toEqual(before);await context.setOffline(false);
});
test('hydration disables native submission and Enter uses the local model',async({page})=>{
 let release!:()=>void;const scripts=new Promise<void>(resolve=>{release=resolve});await page.route('**/*.js',async route=>{await scripts;await route.continue()});await page.reload({waitUntil:'commit'});await expect(field(page,'price')).toBeDisabled();await expect(page.getByRole('button',{name:'Compare scenarios'})).toBeDisabled();release();await expect(field(page,'price')).toBeEnabled();await example(page);await field(page,'terminalPrice').press('Enter');await expect(page.getByTestId('comparison-break-even')).toHaveText('1100.00');await expect(page).toHaveURL('http://127.0.0.1:3106/decision-lab/compare');
});
test('financial equality failing the supplied minimum is not presented as a feasible target',async({page})=>{
 await example(page);await field(page,'terminalPrice').fill('1200');await page.getByRole('checkbox',{name:'Minimum ending equity not supplied',exact:true}).uncheck();await field(page,'minimumEndingEquity').fill('9500');await calculate(page);
 await expect(page.getByTestId('comparison-break-even')).toHaveText('1100.00');await expect(page.getByText(/At the financial break-even price, the supplied minimum ending equity is not met/)).toBeVisible();
});
test('unknown service status does not make financial form controls move during edits or affect public scrolling',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});await page.route('**/health',route=>route.fulfill({status:503,json:{status:'unavailable'}}));await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.getByTestId('service-availability')).toContainText('Service status unknown');
 expect(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
 await example(page);await calculate(page);await field(page,'terminalPrice').fill('1200');
 const unknown=page.getByRole('checkbox',{name:'Minimum ending equity not supplied',exact:true});
 await unknown.uncheck();await expect(unknown).not.toBeChecked();await field(page,'minimumEndingEquity').fill('9500');await calculate(page);
 await expect(page.getByText(/At the financial break-even price, the supplied minimum ending equity is not met/)).toBeVisible();
 await unknown.check();await expect(unknown).toBeChecked();await expect(field(page,'minimumEndingEquity')).toBeDisabled();
 await page.getByRole('link',{name:'Rivexis home',exact:true}).click();await expect(page.getByRole('heading',{name:'Sell or borrow',exact:true})).toHaveCount(0);
 expect(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior)).toBe('smooth');
});
for(const theme of ['dark','light'])for(const width of [320,1440])test(`${theme} ${width}px layout is responsive and accessible`,async({page},info)=>{
 await page.setViewportSize({width,height:900});await page.evaluate(value=>{document.documentElement.dataset.theme=value},theme);await example(page);await calculate(page);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 for(const control of await page.locator('fieldset input:not([type=checkbox]):visible').all()){const box=await control.boundingBox();expect(box!.width).toBeGreaterThan(100);expect(box!.height).toBeGreaterThanOrEqual(44)}
 const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();expect(audit.violations.filter(v=>['serious','critical'].includes(v.impact??''))).toEqual([]);await page.screenshot({path:info.outputPath(`comparison-${theme}-${width}.png`),fullPage:true});
});
