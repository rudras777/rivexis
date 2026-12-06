import test from 'node:test';
import assert from 'node:assert/strict';
import {googleAuth,googleSigningSecret} from './google-auth.mjs';
import {hkdfSync} from 'node:crypto';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const origin='https://rivexis.rvea.info',other='https://rivexis-web.rudrasingh0718.workers.dev';
const base='/api/v1/auth/google',secret='fixture-only-cookie-signing-secret-123456';
const fixtureRoot='fixture-only-server-root-secret-not-a-live-key-0123456789';
const keyInput={serviceKey:fixtureRoot,anonKey:'fixture-public-key',supabaseUrl:'https://fixture.supabase.co'};
for(const enabled of [false,true])test('real Edge route resolves server signing without an extra secret; enabled='+enabled,async()=>{
 let handler,providerCalls=0;
 const source=stripTypeScriptTypes(readFileSync(new URL('./index.ts',import.meta.url),'utf8').replace(/^import .*;\r?$/gm,''));
 const env={SUPABASE_URL:keyInput.supabaseUrl,SUPABASE_SERVICE_ROLE_KEY:fixtureRoot,SUPABASE_ANON_KEY:keyInput.anonKey,RIVEXIS_GOOGLE_AUTH_ENABLED:String(enabled)};
 const context=vm.createContext({Deno:{env:{get:name=>env[name]},serve:value=>{handler=value}},createClient:()=>{providerCalls++;return {}},googleAuth,googleSigningSecret,LIVE_ORIGIN:origin,PUBLIC_ORIGINS:new Set([origin,other]),Response,Request,Headers,URL});
 new vm.Script(source).runInContext(context);
 const response=await handler(new Request(origin+base+'/status'));
 assert.equal(response.status,200);assert.deepEqual(await response.json(),{enabled});
 assert.equal(providerCalls,1);assert.equal(response.headers.get('set-cookie'),null);
});
test('server derivation agrees with independent HKDF and binds project/purpose',async()=>{
 const actual=await googleSigningSecret(keyInput);
 const expected=Buffer.from(hkdfSync('sha256',fixtureRoot,'https://fixture.supabase.co','rivexis/google-auth/pkce-cookie/v1',32)).toString('base64url');
 assert.equal(actual,expected);assert.equal(actual.length,43);assert.notEqual(actual,fixtureRoot);
 assert.equal(await googleSigningSecret(keyInput),actual);
 assert.notEqual(await googleSigningSecret({...keyInput,supabaseUrl:'https://another.supabase.co'}),actual);
 assert.notEqual(Buffer.from(hkdfSync('sha256',fixtureRoot,'https://fixture.supabase.co','another-purpose',32)).toString('base64url'),actual);
});
for(const [kind,values] of [['missing root',{serviceKey:undefined}],['short root',{serviceKey:'short'}],['anonymous key',{anonKey:fixtureRoot}],['publishable key',{serviceKey:'sb_publishable_this_is_a_public_key_with_enough_characters'}],['insecure project',{supabaseUrl:'http://fixture.supabase.co'}],['invalid project',{supabaseUrl:'invalid'}],['invalid override',{override:'short'}]])test(kind+' cannot configure Google signing',async()=>{
 assert.equal(await googleSigningSecret({...keyInput,...values}),'');
});
test('independent signing override preserves its exact existing value',async()=>{
 assert.equal(await googleSigningSecret({...keyInput,override:secret}),secret);
 assert.equal(await googleSigningSecret({...keyInput,override:''}),await googleSigningSecret(keyInput));
});
function harness(overrides={}){
 let exchanges=0,reads=0,ensures=0,time=1000000;
 const user={id:'fixture-user',email_confirmed_at:'2026-12-06'};
 const session={access_token:'fixture-access',refresh_token:'fixture-refresh'};
 const createClient=(_url,_key,options)=>({auth:{
  signInWithOAuth:async input=>{
   options.auth.storage.setItem('fixture-code-verifier','fixture-verifier');
   return {data:{url:'https://fixture.supabase.co/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(input.options.redirectTo)},error:null};
  },
  exchangeCodeForSession:async code=>{exchanges++;assert.equal(code,'fixture-code');assert.equal(options.auth.storage.getItem('fixture-code-verifier'),'fixture-verifier');return {data:{user,session},error:overrides.exchangeError??null}},
  getUser:async token=>{reads++;assert.equal(token,session.access_token);return {data:{user:overrides.user??user},error:overrides.readError??null}},
 }});
 const dependencies={enabled:true,secret,origins:new Set([origin,other]),supabaseUrl:'https://fixture.supabase.co',anonKey:'fixture-public',createClient,
  ensureUser:async()=>{ensures++;if(overrides.databaseError)throw new Error('private database detail')},
  sessionCookie:value=>'rvx_session='+Buffer.from(JSON.stringify(value)).toString('base64url')+'; Path=/; HttpOnly; Secure; SameSite=Lax',now:()=>time,...overrides};
 const send=(path,{method='GET',cookie,body,source=origin,headers={}}={})=>googleAuth(new Request(origin+base+path,{method,headers:{'x-rivexis-forwarded-origin':source,...(method==='POST'?{origin:source}:{}),...(cookie?{cookie}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})}),base+path,dependencies);
 async function start(next='/workspace/reports'){
  const response=await send('/start',{method:'POST',body:{next}});assert.equal(response.status,200);
  const cookie=response.headers.get('set-cookie').split(';')[0],body=await response.json();
  const callback=new URL(new URL(body.url).searchParams.get('redirect_to'));
  return {cookie,path:'/callback'+callback.search+'&code=fixture-code',callback,response};
 }
 // Handler receives only pathname separately, matching the real Edge router.
 const callback=async(flow,options={})=>{
  const url=origin+base+flow.path;
  return googleAuth(new Request(url,{headers:{'x-rivexis-forwarded-origin':origin,cookie:flow.cookie,...options.headers}}),base+'/callback',dependencies);
 };
 return {send,start,callback,calls:()=>({exchanges,reads,ensures}),advance:ms=>{time+=ms}};
}
test('inactive or missing signing secret never creates a provider client',async()=>{
 for(const overrides of [{enabled:false},{secret:''}]){
  const h=harness({...overrides,createClient:()=>{throw new Error('must not run')}});
  assert.deepEqual(await (await h.send('/status')).json(),{enabled:false});
  assert.equal((await h.send('/start',{method:'POST',body:{}})).status,503);
 }
});
test('PKCE completes only after verified identity and existing account bridge',async()=>{
 const h=harness(),flow=await h.start(),response=await h.callback(flow);
 assert.equal(response.status,303);assert.equal(response.headers.get('location'),origin+'/workspace/reports');
 const cookies=response.headers.getSetCookie();assert.equal(cookies.length,2);
 assert.match(cookies[0],/__Host-rvx_google=;.*Max-Age=0; HttpOnly; Secure; SameSite=Lax/);
 assert.match(cookies[1],/rvx_session=.+HttpOnly; Secure; SameSite=Lax/);
 assert.equal(response.headers.get('cache-control'),'no-store');assert.equal(response.headers.get('referrer-policy'),'no-referrer');
 assert.equal(await response.text(),'');assert.deepEqual(h.calls(),{exchanges:1,reads:1,ensures:1});
});
test('launch cookie has five minute lifetime and no session/provider tokens',async()=>{
 const h=harness(),flow=await h.start();assert.match(flow.response.headers.get('set-cookie'),/Max-Age=300; HttpOnly; Secure; SameSite=Lax/);
 const payload=JSON.parse(Buffer.from(flow.cookie.split('=')[1].split('.')[0],'base64url'));
 assert.equal(payload.storage['fixture-code-verifier'],'fixture-verifier');assert.equal(payload.expires,1300000);
 assert.ok(!JSON.stringify(payload).includes('fixture-access'));
});
for(const next of ['https://evil.invalid','//evil.invalid','/workspace?next=https://evil.invalid','/workspace/../admin'])test('untrusted return path '+next,async()=>{
 const h=harness(),flow=await h.start(next),response=await h.callback(flow);assert.equal(response.headers.get('location'),origin+'/workspace');
});
test('cross-site launch and wrong methods are rejected',async()=>{
 const h=harness();assert.equal((await h.send('/start')).status,405);
 assert.equal((await h.send('/start',{method:'POST',body:{},headers:{origin:'https://evil.invalid'}})).status,403);
 assert.equal((await h.send('/start',{method:'POST',body:{},headers:{'sec-fetch-site':'cross-site'}})).status,403);
 assert.equal((await h.send('/start',{method:'POST',body:{},source:'https://evil.invalid'})).status,403);
 assert.deepEqual(h.calls(),{exchanges:0,reads:0,ensures:0});
});
for(const kind of ['tampered','missing','expired','wrong-state','cancelled','missing-code','different-origin','existing-session'])test(kind+' callback cannot authenticate',async()=>{
 const h=harness(),flow=await h.start();
 if(kind==='tampered')flow.cookie=flow.cookie.slice(0,-5)+'xxxxx';
 if(kind==='missing')flow.cookie='';
 if(kind==='expired')h.advance(300001);
 if(kind==='wrong-state')flow.path=flow.path.replace(/state=[^&]+/,'state=wrong');
 if(kind==='cancelled')flow.path+='&error=access_denied';
 if(kind==='missing-code')flow.path=flow.path.replace('&code=fixture-code','');
 const response=await h.callback(flow,{headers:kind==='different-origin'?{'x-rivexis-forwarded-origin':other}:kind==='existing-session'?{cookie:flow.cookie+'; rvx_session=existing'}:{}});
 assert.equal(response.status,303);assert.ok(response.headers.get('location').endsWith('/login?google=failed'));
 assert.equal(response.headers.getSetCookie().length,1);assert.equal(h.calls().exchanges,0);
});
for(const [kind,overrides] of [['exchange error',{exchangeError:{message:'private provider detail'}}],['unverified',{user:{id:'fixture-user'}}],['different identity',{user:{id:'other',email_confirmed_at:'yes'}}],['provider outage',{readError:{status:503}}],['account outage',{databaseError:true}]])test(kind+' cannot issue a session',async()=>{
 const h=harness(overrides),flow=await h.start(),response=await h.callback(flow);
 assert.equal(response.headers.get('location'),origin+'/login?google=failed');assert.equal(response.headers.getSetCookie().length,1);
 assert.ok(!(await response.text()).includes('private'));
});
test('a pre-existing login is never replaced at launch',async()=>{
 const h=harness();assert.equal((await h.send('/start',{method:'POST',body:{},cookie:'rvx_session=existing'})).status,409);
});

test('server-derived signing completes without an extra provisioned secret or disclosure',async()=>{
 const derived=await googleSigningSecret(keyInput),h=harness({secret:derived}),flow=await h.start(),response=await h.callback(flow);
 assert.equal(response.headers.get('location'),origin+'/workspace/reports');assert.equal(h.calls().ensures,1);
 const visible=flow.cookie+JSON.stringify([...response.headers])+await response.text();
 assert.ok(!visible.includes(fixtureRoot));assert.ok(!visible.includes(derived));
});
test('server-root rotation invalidates only the old short-lived Google flow',async()=>{
 const original=harness({secret:await googleSigningSecret(keyInput)}),flow=await original.start();
 const rotated=harness({secret:await googleSigningSecret({...keyInput,serviceKey:fixtureRoot+'-rotated'})}),response=await rotated.callback(flow);
 assert.equal(response.headers.get('location'),origin+'/login?google=failed');assert.equal(response.headers.getSetCookie().length,1);
 assert.equal(rotated.calls().exchanges,0);assert.ok(!response.headers.get('set-cookie').includes('rvx_session='));
});
