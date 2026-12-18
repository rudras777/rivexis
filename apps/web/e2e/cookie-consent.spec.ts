import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {CONSENT_KEY,CONSENT_TTL,makeConsent} from '../lib/cookie-consent.mjs';
import {mockWorkspaceAccess} from './workspace-test-navigation';
test.use({storageState:{cookies:[],origins:[]}});
const title='Your privacy. Your choice.';

test('first eligible visit waits three seconds, with optional scripts blocked throughout',async({page})=>{
 await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));const optional:string[]=[];page.on('request',r=>{if(/tradingview|doubleclick|google-analytics|googletagmanager/.test(r.url()))optional.push(r.url())});
 await page.goto('/');await expect(page.locator('[data-consent-platform]')).toHaveAttribute('data-consent-ready','true');await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.clock.runFor(2500);await expect(page.getByRole('dialog')).toHaveCount(0);await page.clock.runFor(600);await expect(page.getByRole('dialog')).toBeVisible();expect(optional).toEqual([]);
});
test.beforeEach(async({page})=>{const goto=page.goto.bind(page);page.goto=(url,options)=>goto(url,options?.waitUntil?options:{...options,waitUntil:'domcontentloaded'});await page.route('**/health',r=>r.fulfill({json:{status:'ready'}}));await page.route('**/api/v1/auth/session-status',r=>r.fulfill({json:{authenticated:false,email_verified:false}}));await mockWorkspaceAccess(page)});
test('first visit, real keyboard trap, inert platform, outside and Escape cannot dismiss',async({page})=>{
 await page.goto('/');await expect(page.getByRole('heading',{name:title})).toBeVisible();await expect(page.locator('[data-consent-platform]')).toHaveAttribute('inert','');
 await page.keyboard.press('Escape');await page.mouse.click(2,2);await expect(page.getByRole('dialog')).toBeVisible();
 await page.getByRole('link',{name:'Cookie Policy',exact:true}).focus();await page.keyboard.press('Tab');await expect(page.getByRole('button',{name:'Accept All Cookies',exact:true})).toBeFocused();
 await page.keyboard.press('Shift+Tab');await expect(page.getByRole('link',{name:'Cookie Policy',exact:true})).toBeFocused();
 await page.getByRole('button',{name:'Reject Non-Essential Cookies',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.locator('[data-consent-platform]')).not.toHaveAttribute('inert');
 await page.reload();await expect(page.getByRole('button',{name:'Cookie Preferences',exact:true})).toBeVisible();await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('optional defaults off; manage/save; full accept then immediate withdrawal',async({page})=>{
 await page.route('**/api/v1/auth/session-status',r=>r.fulfill({json:{authenticated:false,email_verified:false}}));await page.goto('/login');await page.getByRole('button',{name:'Manage Preferences',exact:true}).click();await expect(page.getByRole('checkbox')).not.toBeChecked();
 await page.getByRole('button',{name:'Save Preferences',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Cookie Preferences',exact:true}).click();await page.getByRole('button',{name:'Accept All Cookies',exact:true}).click();
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).externalMedia,CONSENT_KEY)).toBe(true);
 await page.getByRole('button',{name:'Cookie Preferences',exact:true}).click();await expect(page.getByRole('checkbox')).toBeChecked();await page.getByRole('button',{name:'Reject Non-Essential Cookies',exact:true}).click();
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).externalMedia,CONSENT_KEY)).toBe(false);
});
for(const route of ['/privacy','/cookies','/security'])test(`policy accessible before consent: ${route}`,async({page})=>{
 await page.goto(route);await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.locator('main h1')).toBeVisible();await expect(page.getByRole('button',{name:'Cookie Preferences',exact:true})).toBeVisible();
});
for(const route of ['/login','/signup','/workspace/overview','/decision-lab/compare'])test(`gateway covers direct route ${route}`,async({page})=>{
 if(route.startsWith('/workspace'))await page.route('**/api/v1/auth/session-status',r=>r.fulfill({json:{authenticated:true,email_verified:true}}));await page.goto(route);await expect(page).toHaveURL(new RegExp(route+'$'));await expect(page.getByRole('heading',{name:title})).toBeVisible();await page.getByRole('button',{name:'Reject Non-Essential Cookies',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('no third-party widget request before opt-in; revocation unmounts; model UI remains',async({page})=>{
 const external:string[]=[];page.on('request',r=>{if(/tradingview|doubleclick|google-analytics|googletagmanager|cloudflareinsights/.test(r.url()))external.push(r.url())});
 await page.route('https://s3.tradingview.com/**',r=>r.fulfill({contentType:'application/javascript',body:'/* isolated consent network sentinel */'}));
 await page.route('**/api/v1/auth/session-status',r=>r.fulfill({json:{authenticated:true,email_verified:true}}));await page.goto('/workspace/overview');await page.getByRole('button',{name:'Reject Non-Essential Cookies',exact:true}).click();await page.locator('.exchangeChart > summary').click();
 await expect(page.locator('.exchangeChart')).toContainText('Optional external media is off');await expect(page.locator('.exchangeChart iframe')).toHaveCount(0);expect(external).toEqual([]);
 await page.locator('.exchangeChart').getByRole('button',{name:'Cookie Settings',exact:true}).click();await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Save Preferences',exact:true}).click();
 const frame=page.locator('.exchangeChart iframe');await expect(frame).toHaveCount(1);await frame.scrollIntoViewIfNeeded();
 await expect.poll(()=>frame.evaluate((el:HTMLIFrameElement)=>el.contentDocument===null||!!el.contentDocument?.body?.textContent?.includes('this browser could not isolate the provider'))).toBe(true);
 if(await frame.evaluate((el:HTMLIFrameElement)=>el.contentDocument===null))await expect.poll(()=>external.length).toBeGreaterThan(0);else expect(external).toEqual([]);
 await page.getByRole('button',{name:'Cookie Preferences',exact:true}).click();await page.getByRole('button',{name:'Reject Non-Essential Cookies',exact:true}).click();await expect(page.locator('.exchangeChart iframe')).toHaveCount(0);
 await expect(page.getByRole('heading',{name:'Overview',exact:true})).toBeVisible();await expect(page.locator('[data-consent-platform]')).not.toHaveAttribute('inert');
});
test('expiry, version changes, corrupted state require a new decision',async({page})=>{
 for(const value of ['{',JSON.stringify({...makeConsent({externalMedia:true}),version:'old'}),JSON.stringify(makeConsent({externalMedia:true},Date.now()-CONSENT_TTL-1000))]){
  await page.goto('/privacy');await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key:CONSENT_KEY,value});await page.goto('/');await expect(page.getByRole('heading',{name:title})).toBeVisible();
 }
});
test('cross-tab withdrawal and preference deletion re-gate; auth cookie untouched',async({page,context})=>{
 await context.addCookies([{name:'synthetic_session',value:'fixture-only',domain:'127.0.0.1',path:'/',httpOnly:true}]);
 await page.goto('/');await page.getByRole('button',{name:'Accept All Cookies',exact:true}).click();const other=await context.newPage();await other.route('**/health',r=>r.fulfill({json:{status:'ready'}}));await other.route('**/api/v1/auth/session-status',r=>r.fulfill({json:{authenticated:false,email_verified:false}}));await other.goto('/privacy',{waitUntil:'commit'});await expect(other.locator('[data-consent-platform]')).toHaveAttribute('data-consent-ready','true');
 await other.getByRole('button',{name:'Cookie Preferences',exact:true}).click();await other.getByRole('button',{name:'Reject Non-Essential Cookies',exact:true}).click();
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).externalMedia,CONSENT_KEY)).toBe(false);
 await other.evaluate(key=>localStorage.removeItem(key),CONSENT_KEY);await expect(page.getByRole('dialog')).toBeVisible();expect((await context.cookies()).find(c=>c.name==='synthetic_session')?.value).toBe('fixture-only');await other.close();
});
test('storage blocked: explicit decision gives access in memory, including focus refresh',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError')}})});
 await page.route('**/api/v1/auth/session-status',r=>r.fulfill({json:{authenticated:false,email_verified:false}}));await page.goto('/login');await page.getByRole('button',{name:'Reject Non-Essential Cookies',exact:true}).click();await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(page.getByRole('dialog')).toHaveCount(0);await page.getByRole('button',{name:'Cookie Preferences',exact:true}).click();await page.getByRole('button',{name:'Save Preferences',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('without JavaScript public content and policies remain reachable, optional media absent',async({browser,baseURL})=>{
 const context=await browser.newContext({javaScriptEnabled:false,storageState:{cookies:[],origins:[]}});const page=await context.newPage();await page.goto(baseURL!+'/',{waitUntil:'domcontentloaded'});await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.locator('iframe')).toHaveCount(0);await page.getByRole('link',{name:'Privacy Policy',exact:true}).click();await expect(page.getByRole('heading',{name:'Privacy Policy',exact:true})).toBeVisible();await context.close();
});
for(const theme of ['dark','light'])for(const width of [320,390,1440])test(`responsive gateway, equal decisions, accessible controls ${theme} ${width}`,async({page},info)=>{
 await page.addInitScript(theme=>localStorage.setItem('rivexis_appearance',JSON.stringify({theme,motion:'system',contrast:'standard',density:'comfortable',textSize:'standard'})),theme);await page.setViewportSize({width,height:800});await page.goto('/');await expect(page.getByRole('heading',{name:title})).toBeVisible();await expect(page.getByRole('button',{name:'Accept All Cookies',exact:true})).toBeEnabled();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await expect(page.locator('html')).toHaveAttribute('data-theme',theme);await expect(page.getByRole('button',{name:'Accept All Cookies',exact:true})).toHaveCSS('background-color','rgb(205, 232, 78)');await expect(page.getByRole('dialog')).toHaveCSS('background-color',theme==='dark'?'rgb(0, 0, 0)':'rgb(250, 250, 247)');
 const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(result.violations.filter(v=>['serious','critical'].includes(v.impact!))).toEqual([]);
 await page.screenshot({path:info.outputPath(`cookie-gateway-${theme}-${width}.png`),fullPage:false});await page.getByRole('button',{name:'Manage Preferences',exact:true}).click();await expect(page.getByRole('checkbox')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
