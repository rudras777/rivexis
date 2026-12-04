import {test,expect} from './browser-test';
for(const width of [390,1440])test(`deployed static Ethereum orbit at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:900});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/',{waitUntil:'domcontentloaded'});
 await expect(page.locator('meta[name="rivexis-build"]')).toHaveAttribute('content',process.env.RIVEXIS_EXPECTED_BUILD_SHA!);
 await expect(page.locator('.blockchainBackground,.blockchainCube,.blockchainLines,.signatureRiskField,.riskAtlas,.atlasEnvironment,.atlasControls,canvas')).toHaveCount(0);
 const art=page.locator('.ethereumOrbitArt img');await expect(art).toBeVisible();await expect(art).toHaveJSProperty('complete',true);expect(await art.evaluate(e=>(e as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 await expect(page.locator('.publicMotionPreferences,.backgroundMotionButton')).toHaveCount(0);
 await page.emulateMedia({reducedMotion:'reduce'});await expect(art).toHaveCSS('animation-name','none');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:test.info().outputPath(`ethereum-orbit-live-${width}.png`)});expect(errors).toEqual([]);
});
