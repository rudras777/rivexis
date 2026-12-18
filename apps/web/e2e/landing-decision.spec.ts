import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {mkdir} from 'node:fs/promises';
test.beforeEach(async({page})=>{await page.route('**/health',r=>r.fulfill({json:{status:'ready'}}));await page.route('**/api/v1/auth/session-status',r=>r.fulfill({json:{authenticated:false,email_verified:false}}));});
test('frontier and sensitivity controls use deterministic examples without optional requests',async({page,baseURL})=>{
 const external:string[]=[],errors:string[]=[];page.on('request',r=>{if(new URL(r.url()).origin!==new URL(baseURL!).origin)external.push(r.url())});page.on('pageerror',e=>errors.push(e.message));await page.goto('/');
 const frontier=page.getByRole('figure',{name:'Illustrative capital versus health factor frontier'});await expect(frontier.getByRole('img')).toHaveAttribute('aria-label',/Repay debt modeled/);await frontier.getByRole('button',{name:'Add collateral',exact:true}).click();await expect(frontier.getByRole('img')).toHaveAttribute('aria-label',/Add collateral modeled/);await expect(frontier).toContainText('1.466');await expect(frontier).toContainText('Supply 1 WETH');await frontier.getByRole('button',{name:'Repay debt',exact:true}).click();await expect(frontier).toContainText('Repay 2,100 USDC');await expect(frontier).toContainText('1.509');
 const groupedBars=frontier.locator('svg rect[data-series]');await expect(groupedBars).toHaveCount(10);for(const end of await groupedBars.evaluateAll(bars=>bars.map(bar=>Number(bar.getAttribute('y'))+Number(bar.getAttribute('height')))))expect(end).toBeCloseTo(220,6);
 const slider=page.getByRole('slider',{name:'Collateral price decrease'});await slider.focus();await slider.press('End');await expect(page.getByRole('img',{name:/Collateral-only shock -30 percent/})).toBeVisible();await slider.press('Home');await expect(page.getByRole('img',{name:/Collateral-only shock 0 percent/})).toBeVisible();
 await expect(page.getByRole('table',{name:'Illustrative defensive alternatives'})).toContainText('1.466');expect(errors).toEqual([]);expect(external).toEqual([]);
});
for(const width of [320,375,430,768,1024,1440,1920])test(`responsive landing ${width}`,async({page},info)=>{
 await page.setViewportSize({width,height:1000});await page.goto('/');await expect(page.getByRole('heading',{level:1})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const cookie=page.getByRole('button',{name:'Cookie Preferences',exact:true});expect(await cookie.evaluate(el=>getComputedStyle(el).position)).not.toBe('fixed');
 if(width>=1024){const cta=await page.locator('main>section').first().getByRole('link',{name:'Open Rivexis',exact:true}).boundingBox();expect(cta!.y+cta!.height).toBeLessThanOrEqual(1000);}
 const dir=process.env.RIVEXIS_LANDING_SCREENSHOTS;if(dir){await mkdir(dir,{recursive:true});await page.screenshot({path:`${dir}/landing-${width}-${info.project.name}.png`,fullPage:true});await page.screenshot({path:`${dir}/hero-${width}-${info.project.name}.png`});}
});
test('footer preference reopening, rejection and reload preserve access without a floating control',async({page})=>{
 await page.goto('/');const button=page.getByRole('button',{name:'Cookie Preferences',exact:true});await button.click();await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('button',{name:'Reject Non-Essential Cookies',exact:true}).click();await page.reload();await expect(page.getByRole('dialog')).toHaveCount(0);expect(await button.evaluate(el=>getComputedStyle(el).position)).not.toBe('fixed');await button.click();await expect(page.getByRole('dialog')).toBeVisible();
});
test('landing has no serious accessibility issues in either theme and reduced motion',async({page})=>{
 for(const theme of ['dark','light']){await page.addInitScript(t=>localStorage.setItem('rivexis_theme',t),theme);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(result.violations.filter(v=>['serious','critical'].includes(v.impact!))).toEqual([]);}
});
test('all landing CTAs point to implemented routes; no undeployed review tools advertised',async({page,request})=>{
 await page.goto('/');const paths=await page.locator('main a,footer a').evaluateAll(elements=>[...new Set(elements.map(a=>a.getAttribute('href')!).filter(h=>h.startsWith('/')&&!h.includes('#')))]);for(const path of paths){const result=await request.get(path);expect(result.status(),path).toBeLessThan(400);}await expect(page.locator('main')).not.toContainText(/Decision Invalidation|Outcome Verification|24\/7|AI-powered/);
});
