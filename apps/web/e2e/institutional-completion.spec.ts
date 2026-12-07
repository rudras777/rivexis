import {test,expect,openWorkspaceSwitcher,type Page} from './browser-test';
import {sampleSnapshot} from '../../../supabase/functions/rivexis-api/defi-sample.mjs';
import {frontier,format} from '../../../supabase/functions/rivexis-api/defi-unified-model.mjs';
import {readFileSync} from 'node:fs';
import {DEFAULT_PREFERENCES} from '../../../supabase/functions/rivexis-api/account-preferences.mjs';
const wallet='0x6164eb38bADD2d7A8ab87CD9939ddAcfbB007f18';
function fixture(now=Date.now()){return {...sampleSnapshot(now),sample:false,wallet,blockNumber:'18001',blockHash:'0x'+'1'.repeat(64)};}
async function setup(page:Page){
 await page.route('**/health',r=>r.fulfill({status:200,json:{status:'ready'}}));
 await page.route('**/api/v1/auth/session-status',r=>r.fulfill({status:200,json:{authenticated:true,email_verified:true}}));
 await page.route('**/api/v1/auth/web/csrf',r=>r.fulfill({status:200,json:{csrf_token:'TEST_CSRF'}}));
 await page.route('**/api/v1/workspaces',r=>r.fulfill({status:200,json:{items:[{id:'COMPLETION_WORKSPACE',name:'Test workspace',role:'Individual',access_role:'OWNER'}]}}));
 await page.route('**/api/v1/account/settings',r=>r.fulfill({json:{profile:{displayName:'Test analyst',email:'qa@example.invalid',emailVerified:true},preferences:DEFAULT_PREFERENCES}}));
}

test('desktop workspace content uses the viewport across overview, contracts and settings',async({page})=>{
 test.setTimeout(60000);await setup(page);
 for(const width of [1200,1440,1920,2560])for(const route of ['/workspace/overview','/workspace/contracts','/workspace/settings']){
  await page.setViewportSize({width,height:1000});await page.goto(route,{waitUntil:'domcontentloaded'});
  const main=page.locator('.workspaceMain');await expect(main).toBeVisible();
  const content=main.locator(route.endsWith('/settings')?'.settingsPage':'.connectionPanel');
  await expect(content).toBeVisible();
  const {bounds,box}=await content.evaluate(el=>({bounds:el.closest('.workspaceMain')!.getBoundingClientRect().toJSON(),box:el.getBoundingClientRect().toJSON()}));
  expect(bounds.width).toBeGreaterThan(width*.98);expect(box.width,`${route} ${width}px`).toBeGreaterThan(width*.89);
  expect(box.x-bounds.x).toBeLessThanOrEqual(width*.035);expect(bounds.x+bounds.width-box.x-box.width).toBeLessThanOrEqual(width*.035);
  const sectionSizes=await main.locator('h2').evaluateAll(headings=>headings.filter(el=>el.getBoundingClientRect().height>0).map(el=>parseFloat(getComputedStyle(el).fontSize)));
  for(const size of sectionSizes)expect(size,`${route} section title at ${width}px`).toBeLessThanOrEqual(20);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
});
test('liquidation illustration matches independent example arithmetic and aligns labels to their health-factor markers',async({page})=>{
 await setup(page);
 for(const width of [320,390,1440]){
  await page.setViewportSize({width,height:1000});await page.goto('/',{waitUntil:'domcontentloaded'});
  const figure=page.locator('.thresholdPlate');
  // Independent reference: 10*3000*.8/18000; after shock, 10*2400*.8/18000.
  await expect(figure.locator('.thresholdHeadline strong')).toHaveText(['1.333','1.066']);
  await expect(figure.locator('figcaption')).toContainText('Hypothetical inputs');
  await expect(figure).toContainText('Hypothetical inputs; no live oracle or execution evidence');
  await expect(figure.locator('.healthAxisRange span')).toHaveText(['0.800','1.500']);
  const positions=await figure.locator('.healthAxisTrack').evaluate(track=>{
   const box=track.getBoundingClientRect();
   return ['Boundary','Baseline','Scenario'].map(name=>{
    const mark=track.querySelector('.healthAxis'+name)!,label=mark.querySelector('span')!;
    const m=mark.getBoundingClientRect(),l=label.getBoundingClientRect();
    return {name,fraction:(m.x-box.x)/box.width,labelCenterError:Math.abs((l.x+l.width/2)-(m.x+m.width/2)),labelLeft:l.x,labelRight:l.right};
   });
  });
  for(const [index,expected] of [2/7,16/21,8/21].entries()){
   expect(positions[index].fraction).toBeCloseTo(expected,3);
   expect(positions[index].labelCenterError).toBeLessThan(1);
   expect(positions[index].labelLeft).toBeGreaterThanOrEqual(0);expect(positions[index].labelRight).toBeLessThanOrEqual(width);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
});

test('planner selection, supported preview and route return retain the original plan',async({page})=>{
 await setup(page);const snapshot=fixture();
 await page.route('**/api/v1/defi/snapshot',r=>r.fulfill({status:200,json:snapshot}));
 await page.route('**/api/v1/defi/transaction',r=>r.fulfill({status:200,json:{status:'PREVIEW_ONLY',simulation:'SUCCEEDED_AT_BLOCK',blockNumber:'19002',blockHash:'0x'+'2'.repeat(64),nonceAtBlock:7,before:{healthFactorRaw:'1333333333333333333'},after:{healthFactorRaw:'1500000000000000000'},gasRaw:'100000',feeReserveWei:'100000000000000',blockers:[],warnings:[]}}));
 await page.goto('/workspace/frontier',{waitUntil:'domcontentloaded'});await page.getByLabel('Public Ethereum address',{exact:true}).fill(wallet);await page.getByRole('button',{name:'Inspect wallet',exact:true}).click();await page.getByRole('button',{name:'Calculate alternatives'}).click();
 await expect(page.getByRole('region',{name:'Selected defense plan comparison'})).toBeVisible();
 await page.getByLabel('Alternative',{exact:true}).selectOption('1');await expect(page.getByRole('heading',{name:'Inspect alternative 2'})).toBeVisible();
 await page.getByRole('button',{name:/Select alternative 1:/}).press('Enter');await expect(page.getByRole('heading',{name:'Inspect alternative 1'})).toBeVisible();
 // Opening a different card must also select that alternative.
 await page.locator('.alternative').nth(1).getByRole('button',{name:'Preview action'}).click();await expect(page).toHaveURL(/\/workspace\/transactions$/);
 await expect(page.getByLabel('Token amount',{exact:true})).not.toHaveValue('');await page.getByRole('button',{name:'Preview transaction'}).click();
 await expect(page.getByText('Simulation block 19002 · Observed nonce 7')).toBeVisible();await expect(page.getByText('Block 18001',{exact:false})).toBeVisible();
 if(await page.getByLabel('Open workspace navigation').isVisible())await page.getByLabel('Open workspace navigation').click();await page.getByRole('button',{name:'Decision Intelligence',exact:false}).filter({visible:true}).click();await page.getByRole('link',{name:'Defense Planner',exact:true}).click();await expect(page.getByRole('heading',{name:'Inspect alternative 2'})).toBeVisible();
 await page.getByLabel('Capital budget / USD',{exact:true}).fill('100');await expect(page.getByRole('region',{name:'Selected defense plan comparison'})).toHaveCount(0);
});
test('private saved comparison reopens as historical and requires refresh for new work',async({page})=>{
 await setup(page);const snapshot=fixture(Date.now()-600000),constraints={budget:'3000',target:'1.5',gasReserve:'25',objective:'target',shocks:{}};
 await page.route('**/api/v1/defi-reports',r=>r.fulfill({status:200,json:{items:[{id:'OWNER_ARCHIVE',created_at:new Date().toISOString(),receipt:{snapshot,constraints,result:frontier(snapshot,constraints,snapshot.blockTimestamp*1000)}}]}}));
 await page.goto('/workspace/reports',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Load saved reports'}).click();await page.getByRole('button',{name:'Open comparison'}).click();
 await expect(page).toHaveURL(/\/workspace\/frontier$/);await expect(page.getByText('HISTORICAL COMPARISON · REFRESH REQUIRED')).toBeVisible();
 await expect(page.getByRole('region',{name:'Selected defense plan comparison'})).toBeVisible();await expect(page.getByRole('button',{name:'Calculate alternatives'})).toBeDisabled();await expect(page.locator('.alternative').first().getByRole('button',{name:'Preview action'})).toBeDisabled();
 const fresh={...fixture(),blockNumber:'18002',blockHash:'0x'+'2'.repeat(64)};let refreshRequests=0;
 await page.route('**/api/v1/defi/snapshot',r=>{refreshRequests++;expect(r.request().postDataJSON()).toEqual({wallet,coverage:'aave'});return r.fulfill({status:200,json:fresh})});
 const started=Date.now();let responseStatus:number|null=null;
 try{
  // Validate transport completion separately from the UI replacement. The API
  // has its own bounded deadline; a five-second UI assertion cannot stand in for it.
  const [response]=await Promise.all([page.waitForResponse('**/api/v1/defi/snapshot'),page.getByRole('button',{name:'Refresh evidence ↻'}).click()]);
  responseStatus=response.status();expect(refreshRequests).toBe(1);expect(response.ok()).toBe(true);expect(await response.json()).toEqual(fresh);
  await expect(page.getByText('HISTORICAL COMPARISON · REFRESH REQUIRED')).toHaveCount(0);await expect(page.locator('.evidenceStrip')).toContainText('Block 18002');await expect(page.getByRole('button',{name:'Calculate alternatives'})).toBeEnabled();
 }finally{console.info('REPORT_REFRESH_EVIDENCE '+JSON.stringify({requests:refreshRequests,responseStatus,elapsedMs:Date.now()-started,historicalMarkers:await page.getByText('HISTORICAL COMPARISON · REFRESH REQUIRED').count()}))}
});
test('unverified identities receive a usable verification route before workspace content',async({page})=>{
 await setup(page);await page.route('**/api/v1/workspaces',r=>r.fulfill({status:403,json:{detail:'Email verification is required before analysis or reports'}}));
 await page.goto('/workspace/frontier',{waitUntil:'domcontentloaded'});await expect(page.getByRole('heading',{name:'Verify your email'})).toBeVisible();await expect(page.getByRole('link',{name:'Verify email',exact:true})).toHaveAttribute('href','/verify-email?next=%2Fworkspace%2Ffrontier');await expect(page.getByRole('button',{name:'Inspect wallet',exact:true})).toHaveCount(0);
});
test('public and account pages retain the native cursor without a decorative overlay',async({page})=>{
 await setup(page);await page.setViewportSize({width:1440,height:1000});await page.goto('/',{waitUntil:'domcontentloaded'});
 await expect(page.locator('.heroFolioWrap')).toHaveCount(0);await expect(page.getByRole('slider')).toHaveCount(0);
 await expect(page.locator('.signatureRiskField,.riskAtlas,canvas')).toHaveCount(0);await expect(page.locator('.blockchainBackground')).toHaveCount(0);await expect(page.locator('.ethereumOrbitArt img')).toBeVisible();await page.emulateMedia({reducedMotion:'reduce'});await expect(page.locator('.blockchainBackground,.blockchainCube,.blockchainLines')).toHaveCount(0);await expect(page.locator('.precisionPointer')).toHaveCount(0);
 await page.getByRole('link',{name:'Log in',exact:true}).first().hover();await expect(page.locator('.precisionPointer')).toHaveCount(0);
 for(const route of ['/login','/workspace']){
  // Exercise each actual page: an authenticated /login redirects into /workspace.
  const authenticated=route==='/workspace';
  await page.route('**/api/v1/auth/session-status',r=>r.fulfill({status:200,json:{authenticated,email_verified:authenticated}}));
  await page.goto(route,{waitUntil:'domcontentloaded'});
  await expect(page).toHaveURL(new RegExp(`${route}$`));
  if(authenticated)await expect(page.locator('.workspaceMain')).toBeVisible();
  else await expect(page.getByRole('heading',{name:'Log in',exact:true})).toBeVisible();
  await expect(page.locator('.precisionPointer')).toHaveCount(0);
  expect(await page.evaluate(()=>getComputedStyle(document.body).cursor)).not.toBe('none');
 }
 expect(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');expect(await page.evaluate(()=>getComputedStyle(document.body).cursor)).not.toBe('none');
});

test('a verified OTP response opens the original feature with a refreshed account cache',async({page})=>{
 await setup(page);await page.route('**/api/v1/auth/session-status',r=>r.fulfill({status:200,json:{authenticated:false,email_verified:false}}));
 await page.route('**/api/v1/auth/email-verification/confirm',async r=>{await page.route('**/api/v1/auth/session-status',v=>v.fulfill({status:200,json:{authenticated:true,email_verified:true}}));await r.fulfill({status:200,json:{status:'verified',authenticated:true,csrf_token:'TEST_CSRF'}})});
 await page.goto('/verify-email?next=%2Fworkspace%2Ffrontier',{waitUntil:'domcontentloaded'});await page.getByLabel('Email',{exact:true}).fill('qa@example.invalid');await page.getByLabel('Verification code').fill('test-only-code');await page.getByRole('button',{name:'Verify account'}).click();
 await expect(page).toHaveURL(/\/workspace\/frontier$/);await expect(page.getByRole('button',{name:'Inspect wallet',exact:true})).toBeVisible();
});

// Deliberately hypothetical balances on recorded protocol structures. The canonical
// planner computes the alternatives; no alternative list or financial result is mocked.
function multiActionFixture(){
 const s=JSON.parse(readFileSync(new URL('../../../certification-reports/morpho-portfolio-reference.json',import.meta.url),'utf8')).snapshot;
 const delta=Math.floor(Date.now()/1000)-s.blockTimestamp;s.blockTimestamp+=delta;
 for(const p of s.positions)if(p.oracleEvidence){p.market.lastUpdateRaw=String(s.blockTimestamp);p.oracleEvidence.blockTimestamp=String(s.blockTimestamp);for(const f of p.oracleEvidence.feeds)for(const i of [2,3])f.round[i]=String(Number(f.round[i])+delta);}
 s.sample=false;s.nativeBalanceRaw='100000000000000000000';
 const a=s.positions.find((p:{protocol:string})=>p.protocol==='Aave V3'),m=s.positions.find((p:{protocol:string})=>p.protocol==='Morpho Blue'),loan=structuredClone(m.reserves.find((r:{symbol:string})=>r.symbol==='USDC'));
 loan.debtRaw='25000000000';a.reserves.push(loan);a.reserves[0].collateralRaw='10000000000000000000';
 for(const p of s.positions)for(const r of p.reserves)r.walletRaw=r.symbol==='USDC'?'1000000000000':r.symbol==='WBTC'?'1000000000':'10000000000000000000';
 return s;
}
const multiConstraints={budget:'1000000',gasReserve:'10',target:'1.50',objective:'max-min',shocks:{}};
for(const width of [375,1440])test(`multi-position planner hands each action to GasGuard independently at ${width}px`,async({page})=>{
 await setup(page);await page.setViewportSize({width,height:1000});const snapshot=multiActionFixture(),result=frontier(snapshot,multiConstraints);
 expect(result.alternatives[0].actions).toHaveLength(2);expect(result.alternatives[0].actions[1].sharesRaw).toBeTruthy();
 const requests:Record<string,unknown>[]=[];
 await page.route('**/api/v1/defi/snapshot',r=>r.fulfill({status:200,json:snapshot}));
 await page.route('**/api/v1/defi/transaction',r=>{requests.push(r.request().postDataJSON());return r.fulfill({status:200,json:{status:'PREVIEW_ONLY',simulation:'SUCCEEDED_AT_BLOCK',blockNumber:'19002',nonceAtBlock:7,before:{healthFactorRaw:'1333333333333333333'},after:{healthFactorRaw:'1500000000000000000'},gasRaw:'100000',feeReserveWei:'100000000000000',blockers:[],warnings:[]}})});
 await page.goto('/workspace/frontier',{waitUntil:'domcontentloaded'});await page.getByLabel('Protocol coverage').selectOption('combined');await page.getByLabel('Public Ethereum address',{exact:true}).fill(snapshot.wallet);await page.getByRole('button',{name:'Inspect wallet',exact:true}).click();
 await page.getByLabel('Capital budget / USD',{exact:true}).fill(multiConstraints.budget);await page.getByLabel('Assumed total fee reserve / USD',{exact:true}).fill(multiConstraints.gasReserve);await page.getByRole('combobox',{name:/^Risk objective/}).selectOption('max-min');await page.getByRole('button',{name:'Calculate alternatives'}).click();
 await expect(page.locator('.alternative')).toHaveCount(result.alternatives.length);
 const card=page.locator('.alternative').first();await expect(card).toContainText('Independent previews; combined execution is not simulated.');await expect(card.getByRole('button')).toHaveCount(2);await card.screenshot({path:`test-results/frontier-independent-${width}.png`});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 for(const [index,action] of result.alternatives[0].actions.entries()){
  await page.getByLabel('Alternative',{exact:true}).selectOption('1'); // Deliberately start from a different strategy.
  await card.getByRole('button').nth(index).click();await expect(page).toHaveURL(/\/workspace\/transactions$/);
  await expect(page.getByLabel('Transaction position')).toHaveValue(action.positionId);await expect(page.getByLabel('Asset',{exact:true})).toHaveValue(action.asset);await expect(page.getByLabel('Action',{exact:true})).toHaveValue(action.kind);
  const amount=format(action.amountRaw,action.decimals,action.decimals);await expect(page.getByLabel('Token amount',{exact:true})).toHaveValue(amount);
  await expect(page.getByText('Each preview reads fresh chain state and excludes other planned actions; it does not validate combined execution.',{exact:false})).toBeVisible();
  expect(requests).toHaveLength(index); // Selecting an action never calls RPC or executes a transaction.
  await page.getByRole('button',{name:'Preview transaction'}).click();await expect(page.getByText('Simulation block 19002 · Observed nonce 7')).toBeVisible();
  expect(requests[index]).toEqual({wallet:snapshot.wallet,coverage:'combined',positionId:action.positionId,asset:action.asset,kind:action.kind,amount,...(action.sharesRaw?{sharesRaw:action.sharesRaw}:{})});
  if(await page.getByLabel('Open workspace navigation').isVisible())await page.getByLabel('Open workspace navigation').click();await page.getByRole('button',{name:'Decision Intelligence',exact:false}).filter({visible:true}).click();await page.getByRole('link',{name:'Defense Planner',exact:true}).click();await expect(page.getByRole('heading',{name:'Inspect alternative 1'})).toBeVisible();await expect(page.getByLabel('Capital budget / USD',{exact:true})).toHaveValue(multiConstraints.budget);await expect(page.locator('.alternative')).toHaveCount(result.alternatives.length);
 }
});

test('historical multi-action comparisons keep every individual preview disabled',async({page})=>{
 await setup(page);const snapshot=multiActionFixture();
 await page.route('**/api/v1/defi-reports',r=>r.fulfill({status:200,json:{items:[{id:'MULTI_ARCHIVE',created_at:new Date().toISOString(),receipt:{snapshot,constraints:multiConstraints}}]}}));
 let transactionRequests=0;await page.route('**/api/v1/defi/transaction',r=>{transactionRequests++;return r.abort()});
 await page.goto('/workspace/reports',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Load saved reports'}).click();await page.getByRole('button',{name:'Open comparison'}).click();
 await expect(page.getByText('HISTORICAL COMPARISON · REFRESH REQUIRED')).toBeVisible();const buttons=page.locator('.alternative').first().getByRole('button');await expect(buttons).toHaveCount(2);await expect(buttons.nth(0)).toBeDisabled();await expect(buttons.nth(1)).toBeDisabled();expect(transactionRequests).toBe(0);
});

test('workspace inspection has separated navigation and readable aligned controls across breakpoints',async({page})=>{
 test.setTimeout(60000);await setup(page);
 for(const width of [360,390,768,1024,1280,1440,1920]){
  await page.setViewportSize({width,height:1000});await page.goto('/workspace',{waitUntil:'domcontentloaded'});
  const inspect=page.getByRole('button',{name:'Inspect wallet',exact:true});await expect(inspect).toBeVisible();
  const geometry=await inspect.evaluate(button=>{
   const input=document.querySelector('#wallet-address')!,header=document.querySelector('.workspaceHeaderBar')!,heading=document.querySelector('.instrumentHeader')!;
   return {button:button.getBoundingClientRect().toJSON(),input:input.getBoundingClientRect().toJSON(),header:header.getBoundingClientRect().toJSON(),heading:heading.getBoundingClientRect().toJSON(),overflow:document.documentElement.scrollWidth>innerWidth};
  });
  expect(geometry.header.height).toBe(width<=700?64:80);
  expect(geometry.heading.y,`${width}px first content`).toBeLessThan(width<=700?160:200);expect(geometry.overflow).toBe(false);
  expect(geometry.button.height).toBeGreaterThanOrEqual(width<=700?44:40);
  if(width>700){expect(Math.abs(geometry.button.y-geometry.input.y)).toBeLessThan(2);expect(Math.abs(geometry.button.height-geometry.input.height)).toBeLessThan(2)}
  else expect(geometry.button.y).toBeGreaterThanOrEqual(geometry.input.bottom);
  await expect(page.locator('.workspaceScope')).toHaveCount(0);const selector=await openWorkspaceSwitcher(page);await expect(selector).toBeVisible();await expect(selector).toHaveValue('COMPLETION_WORKSPACE');await expect(page.locator('.accountMenu .workspaceSelector')).toContainText('Workspace');await page.getByLabel('Account menu',{exact:true}).click();
  const brand=page.locator('.workspaceHeaderBar .brand');const placement=await brand.evaluate(el=>({logo:el.getBoundingClientRect().toJSON(),header:el.closest('header')!.getBoundingClientRect().toJSON()}));expect(placement.logo.width).toBeGreaterThanOrEqual(width<=700?112:144);expect(Math.abs(placement.logo.y+placement.logo.height/2-placement.header.y-placement.header.height/2)).toBeLessThan(2);await expect(brand.locator('svg image')).toHaveAttribute('href','/brand/rivexis-x-original.png');await expect(brand.locator('svg image')).toHaveAttribute('filter',/^url\(#brand-tint-/);
  await expect(page.locator('.workspaceHeaderBar')).not.toContainText('⌄');await expect(page.locator('.instrumentFooter,.emptyPositionNote,.precisionPointer')).toHaveCount(0);
  if(width>=1440){const nav=page.locator('.workspaceDesktopNav');const gaps=await nav.evaluate(el=>Array.from(el.children).slice(1).map((child,i)=>child.getBoundingClientRect().left-el.children[i].getBoundingClientRect().right));for(const gap of gaps)expect(gap).toBeGreaterThanOrEqual(20);await expect(nav.getByRole('button').first()).toHaveCSS('font-weight','400')}
  await page.getByRole('button',{name:'Explore a hypothetical sample',exact:true}).click();
  await expect(page.getByText('HYPOTHETICAL SAMPLE · NOT LIVE',{exact:true})).toBeVisible();
  await expect(page.getByRole('region',{name:'Observed portfolio metrics'})).toContainText('$30,000.00');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
});
