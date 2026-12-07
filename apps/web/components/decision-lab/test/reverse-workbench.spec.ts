import {test,expect,type Page} from '../../../e2e/browser-test';
import AxeBuilder from '@axe-core/playwright';
import {readFile} from 'node:fs/promises';
const field=(page:Page,key:string)=>page.locator(`[name="${key}"]`);
const primary=(page:Page)=>page.getByRole('status',{name:'Primary solver outcome',exact:true});
async function example(page:Page,model='manual-loss-budget'){
 await page.getByLabel('Solver',{exact:true}).selectOption(model);
 await page.getByRole('button',{name:'Load worked example',exact:true}).click();
}
const solve=(page:Page)=>page.getByRole('button',{name:'Solve constraints',exact:true}).click();
test.beforeEach(async({page})=>{
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(!['127.0.0.1','localhost'].includes(url.hostname))return route.abort();if(url.pathname==='/health')return route.fulfill({json:{status:'ready'}});if(url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{detail:'Isolated fixture; no upstream forwarding'}});return route.continue()});
 await page.goto('/decision-lab/reverse-risk',{waitUntil:'domcontentloaded'});
 await expect(field(page,'asOf')).toHaveValue(/^\d{4}-.*Z$/);
});
test('loss budget golden and forward slacks match explicit assumptions',async({page})=>{
 await example(page);await solve(page);await expect(primary(page)).toHaveText('2000.00');
 await expect(page.getByRole('row').filter({hasText:'Total Modeled Stress Loss'})).toContainText('200.00');
 await expect(page.getByRole('row').filter({hasText:'Risk Slack'})).toContainText('0.00');
 await expect(page.getByRole('heading',{name:'Modeled outcome',exact:true})).toBeFocused();
});
for(const [objective,health,value] of [['REPAY_TO_TARGET','2','1000.00'],['ADD_COLLATERAL_TO_TARGET','2','2500.00'],['MAX_ADDITIONAL_DEBT','1.3','1153.84']])test(`collateral objective ${objective} reproduces mandate golden with conservative rounding`,async({page})=>{
 await example(page,'manual-collateral-target');await page.getByLabel('Objective',{exact:true}).selectOption(objective);await field(page,'targetHealth').fill(health);await solve(page);await expect(primary(page)).toHaveText(value);await expect(page.getByRole('region',{name:'Modeled outcome'})).toContainText('FEASIBLE');
});
test('inputs begin blank and edits, model switch and clear invalidate results',async({page})=>{
 for(const key of ['capital','riskFraction','adverseShockFraction','fixedCosts'])await expect(field(page,key)).toBeEmpty();
 await example(page);await solve(page);await field(page,'capital').fill('20000');await expect(primary(page)).toHaveCount(0);await expect(page.getByRole('button',{name:'Export JSON evidence'})).toHaveCount(0);
 await solve(page);await page.getByLabel('Solver',{exact:true}).selectOption('manual-collateral-target');await expect(primary(page)).toHaveCount(0);await expect(field(page,'debt')).toBeEmpty();
 await example(page,'manual-collateral-target');await solve(page);await page.getByRole('button',{name:'Clear',exact:true}).click();await expect(primary(page)).toHaveCount(0);await expect(field(page,'debt')).toBeEmpty();
});
test('zero shock with unknown caps is underdetermined without infinity or fabricated exposure',async({page})=>{
 await example(page);await field(page,'adverseShockFraction').fill('0');await page.getByRole('checkbox',{name:'Total exposure cap unknown',exact:true}).check();await page.getByRole('checkbox',{name:'Available capital unknown',exact:true}).check();await solve(page);
 await expect(primary(page)).toHaveText('No finite bound');await expect(page.getByRole('region',{name:'Modeled outcome'})).toContainText('UNDERDETERMINED');await expect(page.getByRole('row').filter({hasText:'Pre Lot Upper Bound'})).toContainText('Undefined');
});
test('known zero cap binds and increased fixed costs cannot improve exposure',async({page})=>{
 await example(page);await field(page,'fixedCosts').fill('10');await solve(page);await expect(primary(page)).toHaveText('1900.00');
 await field(page,'maxTotalExposure').fill('0');await solve(page);await expect(primary(page)).toHaveText('0.00');await expect(page.getByRole('region',{name:'Modeled outcome'})).toContainText('INFEASIBLE');
});
test('insufficient action capital remains infeasible and never claims target execution',async({page})=>{
 await example(page,'manual-collateral-target');await field(page,'availableCapital').fill('999');await solve(page);await expect(primary(page)).toHaveText('1000.00');await expect(page.getByRole('region',{name:'Modeled outcome'})).toContainText('INFEASIBLE');await expect(page.getByText('This candidate does not satisfy the supplied constraints. It is not an actionable solution.',{exact:true})).toBeVisible();
});
test('debt-free health is undefined and full-close exception must be explicit',async({page})=>{
 await example(page,'manual-collateral-target');await field(page,'debt').fill('0');await solve(page);await expect(page.getByRole('row').filter({hasText:'Before Illustrative Health'})).toContainText('Undefined');
 await field(page,'debt').fill('1');await field(page,'weightedCollateral').fill('0');await field(page,'repaymentLot').fill('2');await page.getByRole('checkbox',{name:'Allow an exact full repayment',exact:false}).uncheck();await solve(page);await expect(primary(page)).toHaveText('Undefined');await expect(page.getByRole('region',{name:'Modeled outcome'})).toContainText('INFEASIBLE');
 await page.getByRole('checkbox',{name:'Allow an exact full repayment',exact:false}).check();await solve(page);await expect(primary(page)).toHaveText('1.00');await expect(page.getByRole('row').filter({hasText:'After Illustrative Health'})).toContainText('Undefined');
});
test('actual download retains exact rounded candidate, assumptions and manual provenance',async({page})=>{
 await example(page,'manual-collateral-target');await page.getByLabel('Objective',{exact:true}).selectOption('MAX_ADDITIONAL_DEBT');await field(page,'targetHealth').fill('1.3');await solve(page);
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export JSON evidence'}).click();const path=await(await pending).path();expect(path).not.toBeNull();const report=JSON.parse(await readFile(path!,'utf8'));
 expect(report.product).toBe('RIVEXIS — Risk, Value, Execution, Analysis');expect(report.request.targetHealth).toBe('1.3');expect(report.result.financialMetrics.candidateAmount.exact).toEqual({numerator:'28846',denominator:'25'});expect(report.result.provenance).toEqual({providerRequests:0,verifiedObservation:false});expect(report.result.requestFingerprint).toMatch(/^sha256:[a-f0-9]{64}$/);
});
test('editing during a pending hash cancels obsolete evidence',async({page})=>{
 await page.evaluate(()=>{const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=async(...args:Parameters<SubtleCrypto['digest']>)=>{await new Promise(resolve=>setTimeout(resolve,350));return original(...args)}});
 await example(page);await solve(page);let downloads=0;page.on('download',()=>downloads++);await page.getByRole('button',{name:'Export JSON evidence'}).click();await field(page,'capital').fill('20000');await page.waitForTimeout(550);expect(downloads).toBe(0);await expect(primary(page)).toHaveCount(0);await expect(page.getByText(/JSON download requested/)).toHaveCount(0);
});
test('offline solve sends and stores no financial input',async({page,context})=>{
 await example(page);await field(page,'availableCapital').fill('100000');const before=await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}));const leaks:string[]=[];page.on('request',request=>{if((request.url()+' '+(request.postData()??'')).includes('98765.4321'))leaks.push(request.url())});await context.setOffline(true);await field(page,'capital').fill('98765.4321');await solve(page);await expect(primary(page)).toHaveText('19753.00');expect(leaks).toEqual([]);expect(await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}))).toEqual(before);await context.setOffline(false);
});
test('hydration prevents native submission and keyboard solve remains local',async({page})=>{
 let release!:()=>void;const pending=new Promise<void>(resolve=>{release=resolve});await page.route('**/*.js',async route=>{await pending;await route.continue()});await page.reload({waitUntil:'commit'});await expect(page.locator('fieldset')).toHaveAttribute('disabled','');await expect(field(page,'capital')).toBeDisabled();await expect(page.getByRole('button',{name:'Solve constraints'})).toBeDisabled();release();await expect(field(page,'capital')).toBeEnabled();await example(page);await field(page,'capital').press('Enter');await expect(primary(page)).toHaveText('2000.00');await expect(page).toHaveURL('http://127.0.0.1:3106/decision-lab/reverse-risk');
});
test('invalid numerical constraints fail without stale result',async({page})=>{
 await example(page);await solve(page);await field(page,'riskFraction').fill('2');await solve(page);await expect(page.locator('form [role=alert]')).toContainText('cannot exceed one');await expect(primary(page)).toHaveCount(0);
});
for(const model of ['manual-loss-budget','manual-collateral-target'])for(const theme of ['dark','light'])for(const width of [320,1440])test(`${model} ${theme} ${width}px layout and accessibility`,async({page},info)=>{
 await page.setViewportSize({width,height:900});await page.evaluate(value=>{document.documentElement.dataset.theme=value;document.documentElement.classList.toggle('light',value==='light')},theme);await example(page,model);await solve(page);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 for(const element of await page.locator('input:not([type=checkbox]),select,button').all()){if(await element.isVisible()){const height=await element.evaluate(el=>el.getBoundingClientRect().height);expect(height).toBeGreaterThanOrEqual(44)}}
 const numericWidth=await page.locator('table td').first().evaluate(el=>el.getBoundingClientRect().width/el.closest('table')!.getBoundingClientRect().width);expect(numericWidth).toBeGreaterThanOrEqual(.4);
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);await page.screenshot({path:info.outputPath(`${model}-${theme}-${width}.png`),fullPage:true});
});
