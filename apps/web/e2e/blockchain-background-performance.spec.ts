import {test,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';

const phase=(process.env.RIVEXIS_PERFORMANCE_TAG||'orbit-local').replace(/[^a-z0-9-]/gi,'').slice(0,40);
for(const mobile of [false,true])test(`Static Ethereum hero measured with fourfold CPU throttling: ${mobile?'mobile':'desktop'}`,async({page,context},testInfo)=>{
 await page.setViewportSize(mobile?{width:390,height:844}:{width:1440,height:900});
 const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(()=>{
  const metrics={lcp:0,lcpElement:"",cls:0,longTasks:0,longTaskTime:0,draws:0,interactions:[] as {id:number;duration:number;inputDelay:number}[]};Object.assign(window,{blockchainMeasured:metrics});
  for(const type of ['largest-contentful-paint','layout-shift','longtask','event'])try{new PerformanceObserver(list=>{for(const entry of list.getEntries()){
   if(type==='largest-contentful-paint'){metrics.lcp=entry.startTime;metrics.lcpElement=(entry as PerformanceEntry&{element?:Element}).element?.tagName||'';}
   if(type==='layout-shift'&&!(entry as PerformanceEntry&{hadRecentInput:boolean}).hadRecentInput)metrics.cls+=(entry as PerformanceEntry&{value:number}).value;
   if(type==='longtask'){metrics.longTasks++;metrics.longTaskTime+=entry.duration;}
   if(type==='event'){const e=entry as PerformanceEntry&{interactionId?:number;processingStart:number};if(e.interactionId)metrics.interactions.push({id:e.interactionId,duration:e.duration,inputDelay:e.processingStart-e.startTime});}
  }}).observe({type,buffered:true,...(type==='event'?{durationThreshold:16}:{})})}catch{}
  const original=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,...args:unknown[]){const result=Reflect.apply(original,this,args);if(args[0]==='webgl'&&result){const gl=result as WebGLRenderingContext,draw=gl.drawArrays.bind(gl);gl.drawArrays=(mode,first,count)=>{draw(mode,first,count);metrics.draws++}}return result} as typeof original;
 });
 await page.goto('/');
 await page.waitForTimeout(1000);const start=await page.evaluate(()=>(window as unknown as {blockchainMeasured:{draws:number}}).blockchainMeasured.draws);await page.waitForTimeout(1000);
 const measured=await page.evaluate(()=>({...(window as unknown as {blockchainMeasured:{draws:number;lcp:number;lcpElement:string;cls:number;longTasks:number;longTaskTime:number}}).blockchainMeasured,navigation:performance.getEntriesByType('navigation').map(e=>({ttfb:(e as PerformanceNavigationTiming).responseStart,responseEnd:(e as PerformanceNavigationTiming).responseEnd,domContentLoaded:(e as PerformanceNavigationTiming).domContentLoadedEventEnd,loadEventEnd:(e as PerformanceNavigationTiming).loadEventEnd})),paint:performance.getEntriesByType('paint').map(e=>({name:e.name,startTime:e.startTime})),fontStatus:document.fonts.status,resources:performance.getEntriesByType('resource').map(entry=>({name:new URL(entry.name).pathname,transferSize:(entry as PerformanceResourceTiming).transferSize,duration:entry.duration,startTime:entry.startTime,responseEnd:(entry as PerformanceResourceTiming).responseEnd,initiatorType:(entry as PerformanceResourceTiming).initiatorType})),overflow:document.documentElement.scrollWidth>innerWidth}));
 // Keep selector/DOM traversal outside the paint-measurement window.
 await expect(page.locator('.blockchainBackground')).toHaveCount(0);await expect(page.locator('.ethereumOrbitArt img')).toBeVisible();await expect(page.locator('canvas,.riskAtlas')).toHaveCount(0);
 const draws=measured.draws-start;expect(draws).toBeLessThanOrEqual(125);expect(draws).toBe(0);expect(measured.overflow).toBe(false);expect(errors).toEqual([]);
 const measuredUrl=page.url();await page.screenshot({path:`../../../../outputs/${phase}-${mobile?'mobile':'desktop'}.png`});
 await page.locator('.folioNav').getByRole('link',{name:'Log in',exact:true}).click();await expect(page).toHaveURL(/\/login$/);
 const interactions=await page.evaluate(()=>((window as unknown as {blockchainMeasured?:{interactions:{id:number;duration:number;inputDelay:number}[]}}).blockchainMeasured?.interactions)||[]);
 await writeFile(`../../../../outputs/${phase}-${mobile?'mobile':'desktop'}-measurements.json`,JSON.stringify({measuredAt:new Date().toISOString(),url:measuredUrl,cpuThrottling:4,networkThrottling:false,traceMode:testInfo.project.use.trace,videoMode:testInfo.project.use.video,fieldData:false,lighthouse:false,interactionMetric:'Observed lab EventTiming durations; not field INP',maxObservedInteractionLatencyMs:interactions.length?Math.max(...interactions.map(e=>e.duration)):null,drawsInObservedSecond:draws,errors,...measured,interactions},null,2));
});
