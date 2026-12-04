import {test,expect} from './browser-test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async({page})=>{await page.route('**/health',r=>r.fulfill({json:{status:'ready'}}));await page.route('**/api/v1/auth/session-status',r=>r.fulfill({json:{authenticated:false,email_verified:false}}))});
const removed='.blockchainBackground,.blockchainCube,.blockchainLines,.blockchainNode,.blockchainSignal,.signatureRiskField,.riskAtlas,.riskFieldPlane,.atlasControls,canvas';
test('static approved orbit replaces legacy decoration without financial requests',async({page})=>{
 let financial=0,legacy=0;page.on('request',r=>{if(/\/api\/v1\/defi\//.test(r.url()))financial++;if(/risk-atlas-renderer/.test(r.url()))legacy++});
 await page.goto('/',{waitUntil:'domcontentloaded'});
 await expect(page.locator(removed)).toHaveCount(0);
 const art=page.locator('.ethereumOrbitArt img');await expect(art).toBeVisible();await expect(art).toHaveJSProperty('complete',true);expect(await art.evaluate(e=>(e as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 await expect(art).toHaveAttribute('alt','');await expect(page.locator('.ethereumOrbitArt')).toHaveAttribute('aria-hidden','true');
 await expect(page.locator('.continuousHero .eyebrow,.folioHeroFoot,.backgroundMotionButton')).toHaveCount(0);
 expect(financial).toBe(0);expect(legacy).toBe(0);
 expect((await page.locator('.continuousHero').boundingBox())!.height).toBeLessThanOrEqual(950);
});
test('orbit stays static under motion preferences and does not intercept input',async({page})=>{
 await page.goto('/',{waitUntil:'domcontentloaded'});
 for(const motion of ['reduce','no-preference'] as const){await page.emulateMedia({reducedMotion:motion});await expect(page.locator(removed)).toHaveCount(0);await expect(page.locator('.ethereumOrbitArt img')).toHaveCSS('animation-name','none');}
 expect(await page.locator('.ethereumOrbitArt').evaluate(e=>getComputedStyle(e).pointerEvents)).toBe('none');
 expect(await page.evaluate(()=>getComputedStyle(document.body).cursor)).not.toBe('none');
 await page.locator('.folioNav').getByRole('link',{name:'Log in',exact:true}).click();await expect(page).toHaveURL(/\/login$/);
 await expect(page.locator('.ethereumOrbitArt,canvas')).toHaveCount(0);
});
test('data saving and limited CPU require no optional rendering engine',async({browser})=>{for(const mode of ['cpu','data']){const context=await browser.newContext();try{const page=await context.newPage();await page.route('**/health',r=>r.fulfill({json:{status:'ready'}}));await page.route('**/api/v1/auth/session-status',r=>r.fulfill({json:{authenticated:false,email_verified:false}}));await page.addInitScript(mode=>{if(mode==='cpu')Object.defineProperty(navigator,'hardwareConcurrency',{value:2});else Object.defineProperty(navigator,'connection',{value:{saveData:true}})},mode);await page.goto('/',{waitUntil:'domcontentloaded'});await expect(page.locator(removed)).toHaveCount(0);await expect(page.locator('.ethereumOrbitArt img')).toBeVisible()}finally{await context.close()}}});
test('forced colors hide decoration and preserve account entry',async({page})=>{await page.emulateMedia({forcedColors:'active'});await page.goto('/',{waitUntil:'domcontentloaded'});await expect(page.locator('.ethereumOrbitArt')).toBeHidden();await expect(page.locator('.folioNav').getByRole('link',{name:'Sign up',exact:false})).toBeVisible();await expect(page.locator('.backgroundMotionButton')).toHaveCount(0)});
test('orbit is restricted to the homepage',async({page})=>{for(const route of ['/','/login','/workspace/settings']){await page.goto(route,{waitUntil:'domcontentloaded'});await expect(page.locator(removed)).toHaveCount(0);await expect(page.locator('.ethereumOrbitArt')).toHaveCount(route==='/'?1:0)}});
test('landing remains accessible and fits mobile, tablet and desktop',async({page})=>{for(const width of [390,768,1440]){await page.setViewportSize({width,height:1000});await page.goto('/',{waitUntil:'domcontentloaded'});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);const art=await page.locator('.ethereumOrbitArt').boundingBox();expect(art!.x).toBeGreaterThanOrEqual(0);expect(art!.x+art!.width).toBeLessThanOrEqual(width+1);const scan=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(scan.violations.filter(v=>v.impact==='serious'||v.impact==='critical')).toEqual([]);await page.screenshot({path:test.info().outputPath(`orbit-${width}.png`)})}});
test('server-rendered public footers omit motion controls and retain resource links without JavaScript',async({browser})=>{const context=await browser.newContext({javaScriptEnabled:false});try{const page=await context.newPage();for(const route of ['/','/about','/security','/docs','/methodology']){await page.goto(route,{waitUntil:'domcontentloaded'});const footer=page.getByRole('contentinfo');await expect(footer.locator('.publicMotionPreferences')).toHaveCount(0);await expect(footer.getByRole('button',{name:/background motion/i})).toHaveCount(0);await expect(footer.getByRole('link',{name:'Methodology',exact:true})).toHaveAttribute('href','/methodology');await expect(page.locator(removed)).toHaveCount(0);await expect(page.locator('.ethereumOrbitArt')).toHaveCount(route==='/'?1:0)}}finally{await context.close()}});
