import {test,expect,type Page} from '../../../e2e/browser-test';
import AxeBuilder from '@axe-core/playwright';
import {readFile} from 'node:fs/promises';

const input=(page:Page,name:string)=>page.locator(`input[name="${name}"]`);
async function fill(page:Page){
 for(const [name,value] of Object.entries({cash:'1000',quantity:'2',price:'2000',debt:'500'}))await input(page,name).fill(value);
}
test.beforeEach(async({page})=>{
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(!['127.0.0.1','localhost'].includes(url.hostname))return route.abort();
  if(url.pathname==='/health')return route.fulfill({json:{status:'ready'}});
  if(url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{detail:'Isolated fixture: no provider forwarding'}});
  return route.continue();
 });
 await page.goto('/decision-lab');
 await expect(page.getByRole('heading',{name:'Decision Lab',exact:true})).toBeVisible();
 // Hydration is observable through the client-populated assumption timestamp.
 await expect(input(page,'asOf')).toHaveValue(/^\d{4}-.*Z$/);
});

test('guest exact accounting works offline and editing invalidates the result',async({page,context})=>{
 const outgoing:string[]=[];page.on('request',request=>outgoing.push(request.method()+' '+request.url()));
 await context.setOffline(true);await fill(page);await page.getByRole('button',{name:'Calculate balance sheet'}).click();
 await expect(page.getByRole('status',{name:'Modeled net equity'})).toHaveText('USD 4500.00');
 await expect(page.getByRole('row').filter({hasText:'Gross assets, including cash'})).toContainText('5000.00');
 await expect(page.getByRole('row').filter({hasText:'Liabilities'})).toContainText('500.00');
 expect(outgoing).toEqual([]);
 await input(page,'price').fill('1900');await expect(page.getByRole('status',{name:'Modeled net equity'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Export JSON evidence'})).toHaveCount(0);
});

test('manual values start empty and invalid restrictions do not create a result',async({page})=>{
 for(const name of ['cash','quantity','price','debt'])await expect(input(page,name)).toBeEmpty();
 await fill(page);await page.getByText('Restrictions and evidence',{exact:true}).click();
 await input(page,'lockedQuantity').fill('3');await page.getByRole('button',{name:'Calculate balance sheet'}).click();
 await expect(page.locator('form [role="alert"]')).toContainText('Collateral must be included in locked quantity');await expect(page.getByRole('status',{name:'Modeled net equity'})).toHaveCount(0);
 await input(page,'lockedQuantity').fill('2');await input(page,'collateralQuantity').fill('1');
 await input(page,'restrictedCash').fill('100');await page.getByRole('button',{name:'Calculate balance sheet'}).click();
 await expect(page.getByRole('status',{name:'Modeled net equity'})).toHaveText('USD 4500.00');
 await expect(page.getByRole('row').filter({hasText:'Available cash'})).toContainText('900.00');
 await input(page,'decimals').fill('1e1');await page.getByRole('button',{name:'Calculate balance sheet'}).click();
 await expect(page.locator('form [role="alert"]')).toContainText('whole number');
});

test('export preserves exact fractions, manual provenance and reproducibility fingerprint',async({page})=>{
 await fill(page);await input(page,'quantity').fill('0.123456789123456789');await input(page,'price').fill('0.123456789123456789');
 await page.getByRole('button',{name:'Calculate balance sheet'}).click();
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Export JSON evidence'}).click();
 const download=await downloadPromise;const file=await download.path();expect(file).not.toBeNull();
 const report=JSON.parse(await readFile(file!,'utf8'));
 expect(report.product).toBe('RIVEXIS — Risk, Value, Execution, Analysis');
 expect(report.result.requestFingerprint).toMatch(/^sha256:[0-9a-f]{64}$/);
 expect(report.result.provenance).toEqual({providerRequests:0,verifiedObservation:false});
 expect(report.result.financialMetrics.assetValue.exact).toEqual({numerator:'15241578780673678515622620750190521',denominator:'1000000000000000000000000000000000000'});
 expect(report.request.currentState.assets[0].quantity).toBe('0.123456789123456789');
 await page.getByRole('button',{name:'Clear',exact:true}).click();await expect(input(page,'quantity')).toBeEmpty();
 await expect(page.getByRole('button',{name:'Export JSON evidence'})).toHaveCount(0);
});

test('editing during asynchronous evidence generation cancels the stale download',async({page})=>{
 await page.evaluate(()=>{
  const digest=crypto.subtle.digest.bind(crypto.subtle);
  const gate={started:false,finished:false,release:()=>{}};
  const pending=new Promise<void>(resolve=>{gate.release=resolve});
  Object.defineProperty(window,'__rivexisEvidenceGate',{value:gate});
  crypto.subtle.digest=async(...args:Parameters<SubtleCrypto['digest']>)=>{gate.started=true;await pending;try{return await digest(...args)}finally{gate.finished=true}};
 });
 await fill(page);await page.getByRole('button',{name:'Calculate balance sheet'}).click();
 let downloads=0;page.on('download',()=>downloads++);
 await page.getByRole('button',{name:'Export JSON evidence'}).click();
 await expect.poll(()=>page.evaluate(()=>(window as unknown as {__rivexisEvidenceGate:{started:boolean}}).__rivexisEvidenceGate.started)).toBe(true);
 await input(page,'cash').fill('1001');await expect(input(page,'cash')).toHaveValue('1001');
 await expect(page.getByRole('status',{name:'Modeled net equity'})).toHaveCount(0);
 await page.evaluate(()=>(window as unknown as {__rivexisEvidenceGate:{release:()=>void}}).__rivexisEvidenceGate.release());
 await expect.poll(()=>page.evaluate(()=>(window as unknown as {__rivexisEvidenceGate:{finished:boolean}}).__rivexisEvidenceGate.finished)).toBe(true);
 await page.waitForTimeout(600);expect(downloads).toBe(0);
 await expect(page.getByRole('status',{name:'Modeled net equity'})).toHaveCount(0);
});

test('financial form is disabled before JavaScript and keyboard submission stays local',async({page,context})=>{
 let release!:()=>void;const scripts=new Promise<void>(resolve=>{release=resolve});
 await page.route('**/*.js',async route=>{await scripts;await route.continue()});
 await page.reload({waitUntil:'commit'});
 await expect(page.locator('fieldset')).toHaveAttribute('disabled','');
 await expect(input(page,'cash')).toBeDisabled();
 await expect(page.getByRole('button',{name:'Calculate balance sheet'})).toBeDisabled();
 release();await expect(input(page,'cash')).toBeEnabled();
 const before=await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}));
 const financialRequests:string[]=[];page.on('request',request=>{if(request.postData()?.includes('1234.567')||request.url().includes('1234.567'))financialRequests.push(request.url())});
 await fill(page);await input(page,'cash').fill('1234.567');await input(page,'debt').press('Enter');
 await expect(page.getByRole('status',{name:'Modeled net equity'})).toHaveText('USD 4734.57');
 await expect(page).toHaveURL('http://127.0.0.1:3106/decision-lab');
 expect(financialRequests).toEqual([]);
 expect(await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}))).toEqual(before);
 expect((await context.cookies()).some(cookie=>cookie.value.includes('1234.567'))).toBe(false);
});

for(const theme of ['dark','light'])for(const width of [320,390,1440])test(`${theme} layout ${width}px has readable controls and no overflow`,async({page},info)=>{
 await page.setViewportSize({width,height:900});
 await page.evaluate(value=>{document.documentElement.dataset.theme=value},theme);
 await fill(page);await page.getByRole('button',{name:'Calculate balance sheet'}).click();
 await expect(page.getByRole('status',{name:'Modeled net equity'})).toHaveText('USD 4500.00');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 for(const name of ['cash','quantity','price','debt']){const box=await input(page,name).boundingBox();expect(box!.width).toBeGreaterThan(110);expect(box!.height).toBeGreaterThanOrEqual(44)}
 const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
 expect(results.violations.filter(v=>['serious','critical'].includes(v.impact??''))).toEqual([]);
 await page.screenshot({path:info.outputPath(`manual-${theme}-${width}.png`),fullPage:true});
});
