import {expect,test} from './browser-test';

for(const path of ['/login','/signup']){
 for(const width of [390,1440])test(`Google entry ${path} fits ${width}px without changing email login`,async({page},testInfo)=>{
  await page.setViewportSize({width,height:900});
  await page.route('**/health',route=>route.fulfill({json:{status:'ready'}}));
  await page.route('**/api/v1/auth/session-status',route=>route.fulfill({json:{authenticated:false,email_verified:false}}));
  await page.route('**/api/v1/auth/google/status',route=>route.fulfill({json:{enabled:true}}));
  await page.route('**/api/v1/auth/google/start',route=>route.fulfill({status:503,json:{detail:'fixture unavailable'}}));
  await page.goto(path);
  await expect(page.getByRole('button',{name:'Continue with Google'})).toBeVisible();
  await expect(page.locator('.formCard')).toHaveCSS('border-top-width','0px');
  if(width===1440){
   await expect(page.locator('.authVisual')).toBeVisible();
   await expect.poll(()=>page.locator('.authVisual img').evaluate((image:HTMLImageElement)=>image.complete&&image.naturalWidth>0)).toBe(true);
   const artwork=await page.locator('.authVisual img').boundingBox();
   const panel=await page.locator('.authVisual').boundingBox();
   const form=await page.locator('.formCard').boundingBox();
   expect(artwork!.x).toBeGreaterThanOrEqual(panel!.x+24);
   expect(artwork!.x+artwork!.width).toBeLessThanOrEqual(panel!.x+panel!.width-24);
   expect(artwork!.x-form!.x-form!.width).toBeGreaterThanOrEqual(48);
  }
  else await expect(page.locator('.authVisual')).toBeHidden();
  const email=await page.getByLabel('Email',{exact:true}).boundingBox();
  const google=await page.getByRole('button',{name:'Continue with Google'}).boundingBox();
  expect(email!.y).toBeGreaterThan(google!.y+google!.height+24);
  expect(email!.width).toBeGreaterThanOrEqual(width===390?width-50:390);
  await expect(page.getByRole('button',{name:'Continue with Google'})).toHaveCSS('background-color','rgb(19, 19, 20)');
  const logo=await page.getByRole('link',{name:'Rivexis home',exact:true}).boundingBox();
  expect(logo!.x).toBeLessThanOrEqual(32);
  expect(logo!.y).toBeLessThanOrEqual(32);
  await page.screenshot({path:testInfo.outputPath(`google-${path.slice(1)}-${width}.png`),fullPage:true});
  await page.getByRole('button',{name:'Continue with Google'}).click();
  await expect(page.locator('.formCard [role=alert]')).toHaveText('Google sign-in is unavailable. Try again or use email login.');
  await expect(page.getByLabel('Email',{exact:true})).toBeEnabled();
  await expect(page.getByRole('button',{name:'Continue with Google'})).toBeEnabled();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 });
 test(`inactive Google entry leaves ${path} usable`,async({page})=>{
  await page.route('**/api/v1/auth/session-status',route=>route.fulfill({json:{authenticated:false,email_verified:false}}));
  await page.route('**/api/v1/auth/google/status',route=>route.fulfill({json:{enabled:false}}));
  await page.goto(path);await expect(page.getByLabel('Email',{exact:true})).toBeEnabled();
  await expect(page.getByRole('button',{name:'Continue with Google'})).toHaveCount(0);
 });
}
test('Google launch carries safe destination and rejects an unexpected provider host',async({page})=>{
 await page.route('**/api/v1/auth/session-status',route=>route.fulfill({json:{authenticated:false,email_verified:false}}));
 await page.route('**/api/v1/auth/google/status',route=>route.fulfill({json:{enabled:true}}));
 let launches=0;
 await page.route('**/api/v1/auth/google/start',route=>{
  launches++;expect(route.request().method()).toBe('POST');expect(route.request().postDataJSON()).toEqual({next:'/workspace/reports'});
  return route.fulfill({json:{url:'https://evil.invalid/auth/v1/authorize?provider=google'}});
 });
 await page.goto('/login?next=/workspace/reports');await page.getByRole('button',{name:'Continue with Google'}).click();
 await expect(page.locator('.formCard [role=alert]')).toContainText('Google sign-in is unavailable');expect(launches).toBe(1);
 await expect(page).toHaveURL(url=>url.pathname==='/login'&&url.searchParams.get('next')==='/workspace/reports');
});
test('Google cancellation has distinct feedback and removes the error marker',async({page})=>{
 await page.route('**/api/v1/auth/session-status',route=>route.fulfill({json:{authenticated:false,email_verified:false}}));
 await page.goto('/login?google=failed');await expect(page.locator('.formCard [role=alert]')).toHaveText('Google sign-in did not complete. Try again or use email login.');
 await expect(page).toHaveURL(/\/login$/);
});

test('Google privacy disclosure opens before any identity handoff',async({page})=>{
 await page.route('**/api/v1/auth/session-status',route=>route.fulfill({json:{authenticated:false,email_verified:false}}));
 await page.route('**/api/v1/auth/google/status',route=>route.fulfill({json:{enabled:true}}));
 let launches=0;await page.route('**/api/v1/auth/google/start',route=>{launches++;return route.fulfill({status:503,json:{detail:'Not requested'}})});
 await page.goto('/login');await page.getByRole('link',{name:'Google sign-in privacy',exact:true}).click();
 await expect(page).toHaveURL(/\/security#google-signin-privacy$/);
 await expect(page.getByRole('heading',{name:'Google sign-in and your data',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'review or revoke Rivexis access in your Google Account',exact:true})).toHaveAttribute('href','https://myaccount.google.com/connections');
 expect(launches).toBe(0);
});

const cases=[
  {name:'login',path:'/login',endpoint:'/api/v1/auth/web/login',fields:[['Email','fixture@example.invalid'],['Password','synthetic-password-123']],button:'Log in',status:401,body:{detail:'Invalid credentials'},feedback:'Invalid email or password.'},
  {name:'signup',path:'/signup',endpoint:'/api/v1/auth/web/signup',fields:[['Email','fixture@example.invalid'],['Password','synthetic-password-123']],button:'Continue',status:200,body:{verification_required:true,email_status:'accepted'},feedback:'Follow the instructions in the email to confirm your address.'},
  {name:'recovery request',path:'/forgot-password',endpoint:'/api/v1/auth/password-reset/request',fields:[['Email','fixture@example.invalid']],button:'Send reset link',status:202,body:{status:'accepted'},feedback:'Recovery request received.'},
  {name:'verification resend',path:'/verify-email',endpoint:'/api/v1/auth/email-verification/request',fields:[['Email','fixture@example.invalid']],button:'Send verification email',status:202,body:{status:'accepted'},feedback:'Verification request received.'},
  {name:'verification code',path:'/verify-email',endpoint:'/api/v1/auth/email-verification/confirm',fields:[['Email','fixture@example.invalid'],['Verification code','synthetic-code']],button:'Verify account',status:400,body:{detail:'Invalid code'},feedback:'This verification code is invalid or expired.'},
  {name:'password update',path:'/reset-password',endpoint:'/api/v1/auth/password-reset/confirm',fields:[['Recovery token','synthetic-code'],['Email','fixture@example.invalid'],['New password','synthetic-password-123'],['Confirm new password','synthetic-password-123']],button:'Update password',status:400,body:{detail:'Invalid recovery'},feedback:'This recovery link is invalid or expired.'},
] as const;

for(const scenario of cases)test(`delayed JavaScript never loses a ${scenario.name} submission to native navigation`,async({page})=>{
  let releaseScripts!:()=>void;
  const scriptsReady=new Promise<void>(resolve=>{releaseScripts=resolve});
  await page.route('**/*',async route=>{
    if(route.request().resourceType()==='script'||new URL(route.request().url()).pathname.endsWith('.js'))await scriptsReady;
    await route.continue();
  });
  await page.route('**/health',route=>route.fulfill({status:200,json:{status:'ready'}}));
  await page.route('**/api/v1/auth/session-status',route=>route.fulfill({status:200,json:{authenticated:false,email_verified:false}}));
  let apiPosts=0,nativePosts=0;
  page.on('request',request=>{if(request.method()==='POST'&&new URL(request.url()).pathname===scenario.path)nativePosts++});
  await page.route(`**${scenario.endpoint}`,route=>{apiPosts++;return route.fulfill({status:scenario.status,json:scenario.body})});
  try{
    await page.goto(scenario.path,{waitUntil:'commit'});
    const fields=page.locator('.formCard input:not([type="hidden"])');
    await expect(fields.first()).toBeVisible();
    for(const field of await fields.all())await expect(field).toBeDisabled();
    for(const button of await page.locator('.formCard button[type="submit"]').all())await expect(button).toBeDisabled();
  }finally{releaseScripts()}
  for(const [label,value] of scenario.fields)await page.getByRole('textbox',{name:label,exact:true}).or(page.getByLabel(label,{exact:true})).fill(value);
  await page.getByRole('button',{name:scenario.button,exact:true}).click();
  await expect(page.locator('.formCard [role="alert"], .formCard [role="status"]')).toContainText(scenario.feedback);
  expect(apiPosts).toBe(1);expect(nativePosts).toBe(0);
  if(scenario.name==='signup')await expect(page.getByLabel('Email',{exact:true})).toHaveValue('fixture@example.invalid');
});
