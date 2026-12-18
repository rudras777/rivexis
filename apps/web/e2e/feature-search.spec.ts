import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {mockWorkspaceAccess} from './workspace-test-navigation';
import {DEFAULT_PREFERENCES} from '../../../supabase/functions/rivexis-api/account-preferences.mjs';

test.beforeEach(async({page})=>{
 await page.route('**/health',route=>route.fulfill({json:{status:'ready'}}));
 await page.route('**/api/v1/auth/session-status',route=>route.fulfill({json:{authenticated:false,email_verified:false}}));
 await mockWorkspaceAccess(page);
 await page.route('**/api/v1/account/settings',route=>route.fulfill({json:{profile:{displayName:'Fixture analyst',email:'fixture@example.invalid',emailVerified:true},preferences:DEFAULT_PREFERENCES}}));
});

test('public search uses local results, correct guest destinations and no private prefetch or query storage',async({page})=>{
 const privateReads:string[]=[];page.on('request',r=>{if(/\/api\/v1\/(defi|workspaces|account)/.test(r.url()))privateReads.push(r.url())});await page.goto('/');
 const before=await page.evaluate(()=>({...localStorage}));await page.getByRole('button',{name:'Search features',exact:true}).click();const input=page.getByRole('searchbox',{name:'Search features'});await expect(input).toBeFocused();await input.fill('gas fees');
 await expect(page.getByRole('navigation',{name:'Feature results'}).getByRole('link',{name:'GasGuard',exact:true})).toHaveAttribute('href','/login?next=%2Fworkspace%2Ftransactions');
 await input.fill('yield');await expect(page.getByRole('navigation',{name:'Feature results'}).getByRole('link')).toHaveCount(1);await expect(page.getByRole('navigation',{name:'Feature results'}).getByRole('link')).toHaveAttribute('href','/decision-lab/yield');
 expect(privateReads).toEqual([]);expect(await page.evaluate(()=>({...localStorage}))).toEqual(before);expect(page.url()).not.toContain('yield');await input.press('Enter');await expect(page).toHaveURL(/\/decision-lab\/yield$/);
});

test('search supports keyboard selection, Escape, focus return, reset and safe empty results',async({page})=>{
 await page.goto('/');const trigger=page.getByRole('button',{name:'Search features',exact:true});await expect(trigger).toBeEnabled();await page.keyboard.press('Control+k');const input=page.getByRole('searchbox',{name:'Search features'});await expect(input).toBeFocused();await input.fill('portfolio');await input.press('ArrowDown');await expect(page.getByRole('navigation',{name:'Feature results'}).getByRole('link',{name:'Portfolio Impact'})).toBeFocused();await page.keyboard.press('Escape');await expect(page.locator('dialog[open]')).toHaveCount(0);await expect(trigger).toBeFocused();
 await trigger.click();await expect(input).toHaveValue('');await input.fill('<script>alert(1)</script>');await expect(page.getByRole('status',{name:''}).filter({hasText:'No features found.'})).toBeVisible();await expect(page.getByRole('navigation',{name:'Feature results'}).getByRole('link')).toHaveCount(0);await page.getByRole('button',{name:'Close search'}).click();await expect(trigger).toBeFocused();
});

test('signed-in search points directly to workspace tools and preserves editable form shortcuts',async({page})=>{
 await page.route('**/api/v1/auth/session-status',route=>route.fulfill({json:{authenticated:true,email_verified:true}}));await page.goto('/workspace/overview');await page.getByRole('button',{name:'Search features',exact:true}).click();await page.getByRole('searchbox',{name:'Search features'}).fill('contracts');await expect(page.getByRole('navigation',{name:'Feature results'}).getByRole('link')).toHaveAttribute('href','/workspace/contracts');await page.getByRole('searchbox',{name:'Search features'}).press('Enter');await expect(page).toHaveURL(/\/workspace\/contracts$/);await expect(page.getByRole('button',{name:'Search features',exact:true})).toBeVisible();
 const field=page.getByLabel('Contract address',{exact:true});await expect(field).toBeVisible();await field.focus();await page.keyboard.press('Control+k');await expect(page.locator('dialog[open]')).toHaveCount(0)
});

test('new visitor consent takes priority over an open search without allowing shortcut bypass',async({page})=>{
 await page.context().clearCookies();await page.addInitScript(()=>localStorage.removeItem('rivexis_cookie_consent'));await page.clock.install({time:new Date('2026-12-19T00:00:00Z')});await page.clock.pauseAt(new Date('2026-12-19T00:00:01Z'));await page.goto('/');await expect(page.locator('[data-consent-platform]')).toHaveAttribute('data-consent-ready','true');await page.getByRole('button',{name:'Search features',exact:true}).click();await expect(page.locator('dialog[open]')).toBeVisible();await page.clock.runFor(3100);await expect(page.getByRole('heading',{name:'Your privacy. Your choice.'})).toBeVisible();await expect(page.locator('dialog[open]')).toHaveCount(0);await page.keyboard.press('Control+k');await expect(page.locator('dialog[open]')).toHaveCount(0);await page.getByRole('button',{name:'Reject Non-Essential Cookies',exact:true}).click();await page.getByRole('button',{name:'Search features',exact:true}).click();await expect(page.locator('dialog[open]')).toBeVisible();
});

for(const width of [320,375,430,768,1024,1440,1920])test(`search and continuous landing layout ${width}`,async({page})=>{
 await page.setViewportSize({width,height:1000});
 for(const path of ['/','/workspace/overview']){
  await page.goto(path);await expect(page.getByRole('button',{name:'Search features',exact:true})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  if(path==='/')for(const side of await page.locator('main>section').evaluateAll(elements=>elements.map(el=>getComputedStyle(el).borderTopWidth)))expect(side).toBe('0px');
  await page.getByRole('button',{name:'Search features',exact:true}).click();await expect(page.locator('dialog[open]')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);const box=await page.locator('dialog[open]').boundingBox();expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(width);await page.keyboard.press('Escape');
 }
});

for(const theme of ['dark','light'])test(`search dialog accessible in ${theme} appearance`,async({page})=>{
 await page.addInitScript(theme=>localStorage.setItem('rivexis_appearance',JSON.stringify({theme,motion:'reduce',contrast:'standard',density:'comfortable',textSize:'standard'})),theme);await page.setViewportSize({width:375,height:900});await page.goto('/');await page.getByRole('button',{name:'Search features',exact:true}).click();expect(await page.getByRole('searchbox',{name:'Search features'}).evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);for(const size of await page.getByRole('navigation',{name:'Feature results'}).getByRole('link').evaluateAll(els=>els.map(el=>parseFloat(getComputedStyle(el).fontSize))))expect(size).toBeGreaterThanOrEqual(16);const scan=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(scan.violations.filter(v=>v.impact==='serious'||v.impact==='critical')).toEqual([]);
});
