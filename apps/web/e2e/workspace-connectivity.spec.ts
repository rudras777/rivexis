import {test,expect,type Page} from './browser-test';
import AxeBuilder from '@axe-core/playwright';
import {contractReadFunctions} from '../lib/contract-abi';
import {DEFAULT_PREFERENCES,validateAccountUpdate} from '../../../supabase/functions/rivexis-api/account-preferences.mjs';
const address='0x'+'1'.repeat(40);
async function setup(page:Page){
 let account={profile:{displayName:'Analyst',email:'qa@example.invalid',emailVerified:true,createdAt:null,lastSignInAt:null},preferences:structuredClone(DEFAULT_PREFERENCES)};
 const updates:unknown[]=[];
 await page.route('**/health',r=>r.fulfill({json:{status:'ready'}}));
 await page.route('**/api/v1/auth/session-status',r=>r.fulfill({json:{authenticated:true,email_verified:true}}));
 await page.route('**/api/v1/auth/web/csrf',r=>r.fulfill({json:{csrf_token:'TEST_CSRF'}}));
 await page.route('**/api/v1/workspaces',r=>r.fulfill({json:{items:[{id:'OWNER',name:'Primary workspace',role:'Individual',access_role:'OWNER'}]}}));
 await page.route('**/api/v1/account/settings',r=>{if(r.request().method()==='PATCH'){expect(r.request().headers()['x-rivexis-csrf']).toBe('TEST_CSRF');const input=validateAccountUpdate(r.request().postDataJSON());updates.push(input);account={...account,preferences:input.preferences!}}return r.fulfill({json:account})});
 return {updates};
}
test('six categories disclose destinations only on intentional interaction and retain keyboard focus',async({page})=>{
 await setup(page);await page.setViewportSize({width:1600,height:1000});await page.goto('/workspace/overview',{waitUntil:'domcontentloaded'});
 const nav=page.getByRole('navigation',{name:'Workspace',exact:true});await expect(nav).toBeVisible();await expect(nav.getByRole('button')).toHaveCount(5);await expect(nav.getByRole('link',{name:'Overview',exact:true})).toHaveAttribute('aria-current','page');
 await expect(nav.getByRole('link',{name:'LiquidationGuard',exact:true})).toBeHidden();const risk=nav.getByRole('button',{name:'Risk Intelligence',exact:false});await risk.hover();await expect(nav.getByRole('link',{name:'LiquidationGuard',exact:true})).toBeVisible();await page.mouse.move(0,700);await expect(nav.getByRole('link',{name:'LiquidationGuard',exact:true})).toBeHidden();
 const onchain=nav.getByRole('button',{name:'On-Chain',exact:false});await onchain.focus();await page.keyboard.press('ArrowDown');await expect(nav.getByRole('link',{name:'Wallets',exact:false})).toBeFocused();await page.keyboard.press('Escape');await expect(onchain).toBeFocused();await expect(onchain).toHaveAttribute('aria-expanded','false');await onchain.click();await nav.getByRole('link',{name:'Contracts',exact:false}).click();await expect(page).toHaveURL(/\/workspace\/contracts$/);await expect(onchain).toHaveAttribute('data-active','true');
});
test('clicking a hover-open category keeps destinations available until a second activation',async({page})=>{
 await setup(page);await page.setViewportSize({width:1920,height:1000});await page.goto('/workspace/overview',{waitUntil:'domcontentloaded'});
 const nav=page.getByRole('navigation',{name:'Workspace',exact:true}),trigger=nav.getByRole('button',{name:'Decision Intelligence',exact:true}),destination=nav.getByRole('link',{name:'Defense Planner',exact:true});
 await trigger.hover();await expect(trigger).toHaveAttribute('aria-expanded','true');await expect(destination).toBeVisible();
 await trigger.click();await expect(trigger).toHaveAttribute('aria-expanded','true');await expect(destination).toBeVisible();
 await trigger.click();await expect(trigger).toHaveAttribute('aria-expanded','false');await expect(destination).toBeHidden();
 await trigger.focus();await page.keyboard.press('ArrowDown');await expect(destination).toBeFocused();await page.keyboard.press('Escape');await expect(trigger).toBeFocused();await expect(trigger).toHaveAttribute('aria-expanded','false');
});

test('a pending hover close cannot dismiss a different keyboard-opened category',async({page})=>{
 await setup(page);await page.setViewportSize({width:1920,height:1000});await page.goto('/workspace/overview',{waitUntil:'domcontentloaded'});
 const nav=page.getByRole('navigation',{name:'Workspace',exact:true});await expect(nav).toBeVisible();await page.clock.install();
 const risk=nav.getByRole('button',{name:'Risk Intelligence',exact:true}),decision=nav.getByRole('button',{name:'Decision Intelligence',exact:true});
 await risk.hover();await page.clock.runFor(160);await expect(risk).toHaveAttribute('aria-expanded','true');
 await page.mouse.move(0,700);await decision.focus();await page.keyboard.press('ArrowDown');await page.clock.runFor(320);
 await expect(decision).toHaveAttribute('aria-expanded','true');await expect(nav.getByRole('link',{name:'Defense Planner',exact:true})).toBeFocused();
});
test('a clicked category stays available after the pointer leaves until dismissed',async({page})=>{
 await setup(page);await page.setViewportSize({width:1920,height:1000});await page.goto('/workspace/overview',{waitUntil:'domcontentloaded'});
 const nav=page.getByRole('navigation',{name:'Workspace',exact:true});await expect(nav).toBeVisible();await page.clock.install();
 const decision=nav.getByRole('button',{name:'Decision Intelligence',exact:true});await decision.hover();await page.clock.runFor(160);await decision.click();
 await page.mouse.move(0,700);await page.clock.runFor(320);await expect(decision).toHaveAttribute('aria-expanded','true');await expect(nav.getByRole('link',{name:'Defense Planner',exact:true})).toBeVisible();
 await page.getByRole('heading',{name:'Overview',exact:true}).click();await expect(decision).toHaveAttribute('aria-expanded','false');
});
test('Escape cancels an uncommitted hover opening',async({page})=>{
 await setup(page);await page.setViewportSize({width:1920,height:1000});await page.goto('/workspace/overview',{waitUntil:'domcontentloaded'});
 const nav=page.getByRole('navigation',{name:'Workspace',exact:true});await expect(nav).toBeVisible();await page.clock.install();
 const risk=nav.getByRole('button',{name:'Risk Intelligence',exact:true});await risk.hover();await risk.press('Escape');await page.clock.runFor(320);
 await expect(risk).toHaveAttribute('aria-expanded','false');await expect(nav.getByRole('link',{name:'LiquidationGuard',exact:true})).toBeHidden();
});

test('workspace page alignment settles immediately while public scrolling keeps its motion',async({page})=>{
 await setup(page);await page.emulateMedia({reducedMotion:'no-preference'});await page.setViewportSize({width:1600,height:400});
 await page.goto('/workspace/contracts',{waitUntil:'domcontentloaded'});await expect(page.getByRole('heading',{name:'Contracts',level:1,exact:true})).toBeVisible();
 const workspace=await page.evaluate(()=>{window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});const before=scrollY;window.scrollTo({top:0});return {before,after:scrollY}});
 expect(workspace.before).toBeGreaterThan(100);expect(workspace.after).toBe(0);
 await page.getByRole('link',{name:'Rivexis home',exact:true}).click();await expect(page).toHaveURL(/\/$/);await expect(page.getByRole('heading',{level:1})).toBeVisible();
 const publicPage=await page.evaluate(()=>{window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});const before=scrollY;window.scrollTo({top:0});return {before,after:scrollY}});
 expect(publicPage.before).toBeGreaterThan(100);expect(publicPage.after).toBeGreaterThan(0);await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(0);
});

const menuCases=[
 ['Risk Intelligence','/workspace'],['Transaction Intelligence','/workspace/transactions'],['Decision Intelligence','/workspace/frontier'],['On-Chain','/workspace/contracts'],['Research & Monitoring','/workspace/reports'],
] as const;
for(const width of [375,1920])for(const [category,route] of menuCases)test(`icon and name destinations remain readable for ${category} at ${width}px`,async({page})=>{
 await setup(page);await page.setViewportSize({width,height:900});await page.goto(route,{waitUntil:'domcontentloaded'});
 if(width<1120)await page.getByLabel('Open workspace navigation').click();
 const nav=page.getByRole('navigation',{name:width<1120?'Mobile workspace':'Workspace',exact:true});
 const trigger=nav.getByRole('button',{name:category,exact:true});await trigger.focus();await page.keyboard.press('ArrowDown');
 const dropdown=nav.locator('.workspaceDropdown').filter({visible:true});await expect(dropdown).toBeVisible();
 const rows=await dropdown.getByRole('link').evaluateAll(links=>links.map(link=>{
  const box=link.getBoundingClientRect(),label=link.querySelector('strong')!.getBoundingClientRect(),icon=link.querySelector('svg')!,iconBox=icon.getBoundingClientRect();
  return {name:link.getAttribute('aria-label')??'Menu destination',labelInside:label.top>=box.top&&label.bottom<=box.bottom&&label.left>=box.left&&label.right<=box.right,iconInside:iconBox.top>=box.top&&iconBox.bottom<=box.bottom&&iconBox.left>=box.left&&iconBox.right<=label.left,decorativeIcon:icon.getAttribute('aria-hidden')==='true',nameOnly:link.textContent?.trim()===link.getAttribute('aria-label'),touchTarget:box.height>=40};
 }));
 expect(rows.length).toBeGreaterThan(0);
 for(const row of rows){expect(row.labelInside,row.name).toBe(true);expect(row.iconInside,row.name).toBe(true);expect(row.decorativeIcon,row.name).toBe(true);expect(row.nameOnly,row.name).toBe(true);expect(row.touchTarget,row.name).toBe(true)}
 await expect(dropdown.locator('[aria-current=page]')).toHaveCount(1);
 await page.screenshot({path:test.info().outputPath(`menu-${width}.png`)});
 await page.keyboard.press('Escape');if(width<1120){await expect(page.getByLabel('Open workspace navigation')).toBeFocused();await expect(nav).toBeHidden()}else{await expect(trigger).toBeFocused();await expect(dropdown).toBeHidden()}
});

for(const viewport of [{width:650,height:240},{width:1920,height:240},{width:1440,height:900}])test(`dropdown stays inside a short or enlarged workspace at ${viewport.width}x${viewport.height}`,async({page})=>{
 await setup(page);await page.setViewportSize(viewport);
 if(viewport.width===1440)await page.route('**/api/v1/account/settings',r=>r.fulfill({json:{profile:{displayName:'Analyst',email:'qa@example.invalid',emailVerified:true},preferences:{...DEFAULT_PREFERENCES,textSize:'large'}}}));
 await page.goto('/workspace',{waitUntil:'domcontentloaded'});const mobile=viewport.width!==1920;
 if(mobile)await page.getByLabel('Open workspace navigation').click();
 const nav=page.getByRole('navigation',{name:mobile?'Mobile workspace':'Workspace',exact:true}),trigger=nav.getByRole('button',{name:'Risk Intelligence',exact:true});
 await trigger.focus();await page.keyboard.press('ArrowDown');const dropdown=nav.locator('.workspaceDropdown').filter({visible:true});await expect(dropdown).toBeVisible();
 const panel=mobile?nav:dropdown,box=(await panel.boundingBox())!;expect(box.y).toBeGreaterThanOrEqual(0);expect(box.y+box.height).toBeLessThanOrEqual(viewport.height-8);
 for(const link of await dropdown.getByRole('link').all()){
  await link.focus();await expect(link).toBeFocused();
  // Require full visual intersection, including scroll-container clipping,
  // before retaining both strict panel-boundary measurements.
  await expect(link).toBeInViewport({ratio:1});
  await expect.poll(()=>link.evaluate((el,mobile)=>{const parent=el.closest(mobile?'nav':'.workspaceDropdown')!;const a=el.getBoundingClientRect(),p=parent.getBoundingClientRect();return a.top>=p.top&&a.bottom<=p.bottom},mobile),{message:'Focused destination must fit entirely inside its scroll panel'}).toBe(true);
  const a=(await link.boundingBox())!,p=(await panel.boundingBox())!;expect(a.y).toBeGreaterThanOrEqual(p.y);expect(a.y+a.height).toBeLessThanOrEqual(p.y+p.height);
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
for(const width of [320,768,1440])test(`connections and tooltips are accessible without overflow at ${width}px`,async({page})=>{
 await setup(page);await page.setViewportSize({width,height:1000});await page.goto('/workspace/contracts',{waitUntil:'domcontentloaded'});
 const info=page.getByRole('button',{name:'About contract connection'});await info.focus();await expect(page.getByRole('tooltip')).toBeVisible();const tip=(await page.getByRole('tooltip').boundingBox())!;expect(tip.x).toBeGreaterThanOrEqual(0);expect(tip.x+tip.width).toBeLessThanOrEqual(width);await page.keyboard.press('Escape');await expect(page.getByRole('tooltip')).toBeHidden();await info.click();await expect(page.getByRole('tooltip')).toBeVisible();await page.getByRole('heading',{name:'Contracts',exact:true}).click();await expect(page.getByRole('tooltip')).toBeHidden();
 if(width<1120){await page.getByLabel('Open workspace navigation').click();const nav=page.getByRole('navigation',{name:'Mobile workspace'});await nav.getByRole('button',{name:'On-Chain',exact:false}).click();await nav.getByRole('link',{name:'Networks',exact:false}).click();await expect(page).toHaveURL(/\/workspace\/networks$/)}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);const scan=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(scan.violations).toEqual([]);await page.screenshot({path:`test-results/workspace-connectivity-${width}.png`});
});
test('landing charts and persisted Settings motion controls honor the device across routes',async({page})=>{
 const api=await setup(page);await page.goto('/',{waitUntil:'domcontentloaded'});const art=page.getByRole('figure',{name:'Illustrative capital versus health factor frontier'}).locator('svg'),root=page.locator('html');await expect(art).toBeVisible();await expect(art).toHaveCSS('animation-name','none');await expect(page.locator('.blockchainBackground,.publicMotionPreferences')).toHaveCount(0);
 await page.goto('/workspace/settings',{waitUntil:'domcontentloaded'});await page.getByRole('tab',{name:'Appearance',exact:true}).click();const motion=page.getByLabel('Motion Preferences',{exact:true});await motion.selectOption('reduce');await page.getByRole('button',{name:'Save changes',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'Account settings saved'})).toBeVisible();await expect(root).toHaveAttribute('data-motion','reduce');
 await page.goto('/',{waitUntil:'domcontentloaded'});await expect(root).toHaveAttribute('data-motion','reduce');await expect(art).toHaveCSS('animation-name','none');await page.reload({waitUntil:'domcontentloaded'});await expect(root).toHaveAttribute('data-motion','reduce');
 await page.goto('/workspace/settings',{waitUntil:'domcontentloaded'});await page.getByRole('tab',{name:'Appearance',exact:true}).click();await expect(motion).toHaveValue('reduce');await motion.selectOption('system');await page.getByRole('button',{name:'Save changes',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'Account settings saved'})).toBeVisible();await expect(root).toHaveAttribute('data-motion','system');expect(api.updates).toHaveLength(2);
 await page.goto('/',{waitUntil:'domcontentloaded'});await expect(art).toBeVisible();await expect(page.locator('.publicMotionPreferences')).toHaveCount(0);await page.emulateMedia({reducedMotion:'reduce'});await expect(art).toHaveCSS('animation-name','none');await expect(page.locator('.backgroundMotionButton,.blockchainBackground')).toHaveCount(0);
});

async function provider(page:Page,chain='0x1',reject=false){await page.addInitScript(({address,chain,reject})=>{
 const listeners:Record<string,Function[]>={};(window as any).walletMethods=[];(window as any).emitWallet=(name:string,value:unknown)=>(listeners[name]||[]).forEach(fn=>fn(value));
 const injected={request:async({method}:{method:string})=>{(window as any).walletMethods.push(method);if(reject&&method==='eth_requestAccounts')throw {code:4001};return method==='eth_chainId'?chain:[address]},on:(event:string,fn:Function)=>{(listeners[event]??=[]).push(fn)},removeListener:(event:string,fn:Function)=>{listeners[event]=(listeners[event]||[]).filter(x=>x!==fn)}};
 window.addEventListener('eip6963:requestProvider',()=>window.dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{info:{uuid:'test-wallet-provider',name:'Fixture wallet',icon:'data:image/svg+xml,UNTRUSTED'},provider:injected}})));
 },{address,chain,reject})}
async function choose(page:Page){await page.getByRole('button',{name:'Connect Wallet',exact:true}).click();await page.getByRole('button',{name:'Fixture wallet',exact:true}).click()}
test('EIP-6963 connection requests address access only and responds to account/network lifecycle',async({page})=>{
 await setup(page);await provider(page);await page.goto('/workspace/wallets',{waitUntil:'domcontentloaded'});expect(await page.evaluate(()=>(window as any).walletMethods)).toEqual([]);await choose(page);await expect(page.getByRole('dialog')).toBeHidden();expect(await page.evaluate(()=>(window as any).walletMethods)).toEqual(['eth_chainId','eth_requestAccounts','eth_chainId']);await expect(page.locator('.connectionPanel')).toContainText(address);
 const next='0x'+'2'.repeat(40);await page.evaluate(value=>(window as any).emitWallet('accountsChanged',[value]),next);await expect(page.locator('.connectionPanel')).toContainText(next);await page.evaluate(()=>(window as any).emitWallet('chainChanged','0x89'));await expect(page.getByRole('button',{name:'Forget wallet access'})).toHaveCount(0);await expect(page.locator('.connectionPanel')).toContainText('network changed');
 await choose(page);await page.getByRole('button',{name:'Forget wallet access'}).click();await expect(page.locator('.connectionPanel')).toContainText('Existing wallet permissions remain');expect(await page.evaluate(()=>(window as any).walletMethods)).not.toEqual(expect.arrayContaining(['eth_sendTransaction','personal_sign']));
});
test('unsupported network never requests accounts and rejected requests preserve honest state',async({page})=>{
 await setup(page);await provider(page,'0x89');await page.goto('/workspace/wallets',{waitUntil:'domcontentloaded'});await choose(page);await expect(page.getByRole('dialog')).toContainText('Choose Ethereum mainnet');expect(await page.evaluate(()=>(window as any).walletMethods)).toEqual(['eth_chainId']);
});
test('declined provider request does not save a connection or analysis preference',async({page})=>{
 const api=await setup(page);await provider(page,'0x1',true);await page.goto('/workspace/wallets',{waitUntil:'domcontentloaded'});await choose(page);await expect(page.getByRole('dialog')).toContainText('declined');expect(api.updates).toHaveLength(0);await expect(page.getByRole('button',{name:'Forget wallet access'})).toHaveCount(0);
});
test('contract inspection distinguishes observed code from ABI/source verification and persists only identity',async({page})=>{
 const state=await setup(page);const requests:unknown[]=[];await page.route('**/api/v1/on-chain/contract',r=>{requests.push(r.request().postDataJSON());return r.fulfill({json:{status:'OBSERVED',chainId:1,address,network:'Ethereum mainnet',blockNumber:'42',blockHash:'0x'+'2'.repeat(64),codeDetected:true,codeBytes:4,codeHash:'0x'+'3'.repeat(64),metadata:{name:{status:'OBSERVED',value:'Fixture token'},symbol:{status:'UNKNOWN'},decimals:{status:'OBSERVED',value:18},totalSupply:{status:'OBSERVED',value:'1'}},proxy:{implementation:null,beacon:null}}})});
 await page.route('**/api/v1/on-chain/read',r=>{expect(r.request().postDataJSON()).toEqual({chainId:1,address,data:'0x18160ddd'});return r.fulfill({json:{status:'OBSERVED',chainId:1,address,blockNumber:'43',blockHash:'0x'+'4'.repeat(64),data:'0x'+'0'.repeat(63)+'1'}})});
 await page.goto('/workspace/contracts',{waitUntil:'domcontentloaded'});await page.getByLabel('Contract address',{exact:true}).fill(address);await page.getByLabel('Optional JSON ABI').fill('bad');await page.getByRole('button',{name:'Inspect contract',exact:true}).click();await expect(page.locator('.connectionPanel [role=alert]')).toContainText('valid JSON');expect(requests).toHaveLength(0);await page.getByLabel('Optional JSON ABI').fill('');await page.getByRole('button',{name:'Inspect contract',exact:true}).click();await expect(page.getByRole('heading',{name:'Contract code observed'})).toBeVisible();await expect(page.getByRole('button',{name:'Read symbol',exact:true})).toBeDisabled();await page.getByRole('button',{name:'Read totalSupply',exact:true}).click();await expect(page.locator('.contractRead[role=status]')).toContainText('Block 43');await page.getByLabel('Contract label').fill('QA contract');await page.getByRole('button',{name:'Save contract identity'}).click();await expect(page.locator('.savedIdentity')).toContainText('QA contract');expect(JSON.stringify(state.updates)).not.toMatch(/18160ddd|ABI|codeHash|sourceVerified/);await page.getByRole('button',{name:'Open contract'}).click();await expect(page.getByRole('heading',{name:'Contract code observed'})).toHaveCount(0);await page.getByRole('button',{name:'Remove saved contract'}).click();await page.getByRole('button',{name:'Cancel removal'}).click();await expect(page.locator('.savedIdentity')).toHaveCount(1);await page.getByRole('button',{name:'Remove saved contract'}).click();await page.getByRole('button',{name:'Confirm removal'}).click();await expect(page.locator('.savedIdentity')).toHaveCount(0);
});

test('user ABI offers only bounded zero-argument scalar reads and never writable calls',()=>{
 const abi=[{type:'function',name:'observed',stateMutability:'view',inputs:[],outputs:[{type:'uint256'}]},{type:'function',name:'transfer',stateMutability:'nonpayable',inputs:[{type:'address'},{type:'uint256'}],outputs:[{type:'bool'}]},{type:'function',name:'balanceOf',stateMutability:'view',inputs:[{type:'address'}],outputs:[{type:'uint256'}]},{type:'function',name:'complex',stateMutability:'view',inputs:[],outputs:[{type:'tuple[]'}]}];
 expect(contractReadFunctions(JSON.stringify(abi)).map(fn=>fn.name)).toEqual(['observed']);expect(()=>contractReadFunctions(JSON.stringify([abi[0],abi[0]]))).toThrow(/unique/);expect(()=>contractReadFunctions('['+' '.repeat(16384)+']')).toThrow(/16 KB/);expect(()=>contractReadFunctions(JSON.stringify(Array.from({length:65},()=>abi[0])))).toThrow(/64 entries/);
});
