import {test,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {proxyEdgeApi} from './edge-api-proxy.ts';

const origin='https://rivexis-web.rudrasingh0718.workers.dev';
const realFetch=globalThis.fetch;
test('Google callback preserves redirect, privacy headers and both cookie mutations',async()=>{
 let calls=0;
 globalThis.fetch=async(url,init)=>{
  calls++;assert.equal(init.redirect,'manual');assert.equal(init.headers.get('x-rivexis-forwarded-origin'),origin);
  assert.ok(String(url).includes('/api/v1/auth/google/callback?state=fixture&code=fixture'));
  const headers=new Headers({'location':origin+'/workspace','cache-control':'no-store','referrer-policy':'no-referrer'});
  headers.append('set-cookie','__Host-rvx_google=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax');
  headers.append('set-cookie','rvx_session=fixture; Path=/; HttpOnly; Secure; SameSite=Lax');
  return new Response(null,{status:303,headers});
 };
 const response=await proxyEdgeApi(new Request(origin+'/api/v1/auth/google/callback?state=fixture&code=fixture'),'/api/v1/auth/google/callback');
 assert.equal(response.status,303);assert.equal(response.headers.get('location'),origin+'/workspace');assert.equal(response.headers.getSetCookie().length,2);
 assert.equal(response.headers.get('referrer-policy'),'no-referrer');assert.equal(calls,1);
});
for(const partial of [false,true])test(`stalled ${partial?'partial':'empty'} body expires before upstream dispatch`,{timeout:1000},async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const calls=harness();let cancelled=false;
 const body=new ReadableStream({start(c){if(partial)c.enqueue(new TextEncoder().encode('{'))},cancel(){cancelled=true}});
 const pending=proxyEdgeApi(request({body}),'/api/v1/account/settings');
 await Promise.resolve();await Promise.resolve();
 t.mock.timers.tick(9999);assert.equal(calls.length,0);
 t.mock.timers.tick(1);
 const result=await pending;
 assert.equal(result.status,408);assert.equal(calls.length,0);assert.equal(cancelled,true);
 assert.equal(result.headers.get('cache-control'),'no-store');
});
test('receiving another chunk does not renew the total upload deadline',{timeout:1000},async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const calls=harness();let source,cancelled=false;
 const body=new ReadableStream({start(c){source=c;c.enqueue(new TextEncoder().encode('{'))},cancel(){cancelled=true}});
 const pending=proxyEdgeApi(request({body}),'/api/v1/account/settings');
 await Promise.resolve();await Promise.resolve();t.mock.timers.tick(9000);
 source.enqueue(new TextEncoder().encode('"x":'));await Promise.resolve();await Promise.resolve();
 t.mock.timers.tick(1000);
 assert.equal((await pending).status,408);assert.equal(calls.length,0);assert.equal(cancelled,true);
});
for(const early of [false,true])test(`${early?'already':'subsequently'} aborted upload never reaches upstream`,async()=>{
 const calls=harness(),controller=new AbortController();let cancelled=false;
 const body=new ReadableStream({cancel(){cancelled=true}});
 const req=new Request(origin+'/api/v1/account/settings',{method:'POST',body,duplex:'half',signal:controller.signal});
 if(early)controller.abort();
 const pending=proxyEdgeApi(req,'/api/v1/account/settings');
 if(!early)controller.abort();
 assert.equal((await pending).status,408);assert.equal(calls.length,0);
 if(!early)assert.equal(cancelled,true);
});
test('completed upload removes its deadline and abort listener',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const calls=harness(),controller=new AbortController();let cancelled=false;
 const body=new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('{}'));c.close()},cancel(){cancelled=true}});
 const req=new Request(origin+'/api/v1/account/settings',{method:'POST',body,duplex:'half',signal:controller.signal});
 assert.equal((await proxyEdgeApi(req,'/api/v1/account/settings')).status,200);
 t.mock.timers.tick(10000);controller.abort();await Promise.resolve();
 assert.equal(cancelled,false);assert.equal(calls.length,1);assert.equal(new TextDecoder().decode(calls[0].init.body),'{}');
});
afterEach(()=>{globalThis.fetch=realFetch;delete process.env.RIVEXIS_E2E_BLOCK_EXTERNAL_UPSTREAM});
function harness(){
 const calls=[];
 globalThis.fetch=async(url,init)=>{calls.push({url:String(url),init});return new Response('{"upstream":true}',{headers:{'set-cookie':'test-only-cookie','content-encoding':'gzip','content-length':'17'}})};
 return calls;
}
function request({path='/api/v1/auth/web/login',method='POST',headers={},body='{}'}={}){
 return new Request(origin+path,{method,headers,...(!['GET','HEAD'].includes(method)?{body,...(body instanceof ReadableStream?{duplex:'half'}:{})}:{})});
}
for(const method of ['POST','PUT','PATCH','DELETE'])test(`${method}: foreign origin is denied before upstream or cookie creation`,async()=>{
 const calls=harness();const result=await proxyEdgeApi(request({method,headers:{origin:'https://untrusted.example'}}),'/api/v1/auth/web/login');
 assert.equal(result.status,403);assert.equal(calls.length,0);assert.equal(result.headers.get('set-cookie'),null);assert.equal(result.headers.get('cache-control'),'no-store');
});
for(const supplied of ['null',origin+'.untrusted.example','http://rivexis-web.rudrasingh0718.workers.dev',origin+':444'])test(`origin ${supplied} is not the exact request origin`,async()=>{
 const calls=harness();assert.equal((await proxyEdgeApi(request({headers:{origin:supplied}}),'/api/v1/auth/web/login')).status,403);assert.equal(calls.length,0);
});
test('cross-site fetch metadata is rejected even without Origin',async()=>{
 const calls=harness();assert.equal((await proxyEdgeApi(request({headers:{'sec-fetch-site':'cross-site'}}),'/api/v1/auth/web/signup')).status,403);assert.equal(calls.length,0);
});
test('fetch metadata cannot override a foreign Origin',async()=>{
 const calls=harness();assert.equal((await proxyEdgeApi(request({headers:{origin:'https://untrusted.example','sec-fetch-site':'same-origin'}}),'/api/v1/auth/password-reset/request')).status,403);assert.equal(calls.length,0);
});
test('same-origin write preserves bytes, CSRF, cookie and response semantics',async()=>{
 const calls=harness();const payload='{"displayName":"Owner Δ"}';
 const result=await proxyEdgeApi(request({body:payload,headers:{origin,'x-rivexis-csrf':'test-csrf',cookie:'test-only-session','x-rivexis-forwarded-origin':'https://untrusted.example'}}),'/api/v1/account/settings');
 assert.equal(result.status,200);assert.equal(new TextDecoder().decode(calls[0].init.body),payload);assert.equal(calls[0].init.headers.get('x-rivexis-csrf'),'test-csrf');assert.equal(calls[0].init.headers.get('cookie'),'test-only-session');assert.equal(calls[0].init.headers.get('x-rivexis-forwarded-origin'),origin);assert.equal(result.headers.get('cache-control'),'no-store');assert.equal(result.headers.get('set-cookie'),'test-only-cookie');assert.equal(result.headers.get('content-encoding'),null);assert.equal(result.headers.get('content-length'),null);assert.equal(calls[0].init.redirect,'manual');
});
test('non-browser request without origin retains upstream authentication and CSRF responsibility',async()=>{
 const calls=harness();await proxyEdgeApi(request(),'/api/v1/defi/snapshot');assert.equal(calls.length,1);
});
test('foreign-origin GET does not become a local authorization bypass',async()=>{
 const calls=harness();await proxyEdgeApi(request({method:'GET',headers:{origin:'https://untrusted.example'}}),'/api/v1/account/settings');assert.equal(calls.length,1);assert.equal(calls[0].init.body,undefined);
});
test('same-origin local development uses the actual request origin',async()=>{
 const calls=harness();await proxyEdgeApi(new Request('http://127.0.0.1:3019/api/v1/auth/web/login',{method:'POST',headers:{origin:'http://127.0.0.1:3019'},body:'{}'}),'/api/v1/auth/web/login');assert.equal(calls.length,1);
});
test('RVEA same-origin auth preserves origin, body and cookie semantics',async()=>{
 const calls=harness(),rvea='https://rivexis.rvea.info';
 const result=await proxyEdgeApi(new Request(rvea+'/api/v1/auth/web/login',{
  method:'POST',headers:{origin:rvea,'x-rivexis-csrf':'test-csrf',cookie:'test-only-session'},body:'{"test":"rvea"}',
 }),'/api/v1/auth/web/login');
 assert.equal(result.status,200);assert.equal(calls.length,1);
 assert.equal(calls[0].init.headers.get('origin'),rvea);
 assert.equal(calls[0].init.headers.get('x-rivexis-forwarded-origin'),rvea);
 assert.equal(calls[0].init.headers.get('cookie'),'test-only-session');
 assert.equal(new TextDecoder().decode(calls[0].init.body),'{"test":"rvea"}');
 assert.equal(result.headers.get('set-cookie'),'test-only-cookie');
});

test('legacy Worker origin cannot authorize a browser write to the separate RVEA hostname',async()=>{
 const calls=harness();
 const result=await proxyEdgeApi(new Request('https://rivexis.rvea.info/api/v1/auth/web/login',{
  method:'POST',headers:{origin},body:'{}',
 }),'/api/v1/auth/web/login');
 assert.equal(result.status,403);assert.equal(calls.length,0);
});

test('declared oversized body is refused without forwarding',async()=>{
 const calls=harness();assert.equal((await proxyEdgeApi(request({headers:{'content-length':'131073'}}),'/api/v1/auth/web/login')).status,413);assert.equal(calls.length,0);
});
test('streamed size is enforced when Content-Length is absent',async()=>{
 const calls=harness();let cancelled=false;let chunks=0;
 // Keep the oversized source open so cancellation is observable independently
 // of stream prefetch/microtask ordering.
 const body=new ReadableStream({pull(c){if(chunks++<3)c.enqueue(new Uint8Array(65536))},cancel(){cancelled=true}});
 const result=await proxyEdgeApi(request({body}),'/api/v1/auth/web/signup');assert.equal(result.status,413);assert.equal(calls.length,0);assert.equal(cancelled,true);
});
test('understated Content-Length cannot bypass the streamed byte limit',async()=>{
 const calls=harness();assert.equal((await proxyEdgeApi(request({headers:{'content-length':'2'},body:'a'.repeat(131073)}),'/api/v1/auth/web/login')).status,413);assert.equal(calls.length,0);
});
test('exact 128KiB boundary is forwarded byte-for-byte',async()=>{
 const calls=harness();await proxyEdgeApi(request({body:'a'.repeat(131072)}),'/api/v1/auth/web/login');assert.equal(calls.length,1);assert.equal(calls[0].init.body.byteLength,131072);
});
test('UTF-8 bytes rather than string characters determine the limit',async()=>{
 const calls=harness();assert.equal((await proxyEdgeApi(request({body:'€'.repeat(43691)}),'/api/v1/auth/web/login')).status,413);assert.equal(calls.length,0);
});
test('failed request stream produces an honest error without an upstream write',async()=>{
 const calls=harness();const body=new ReadableStream({start(c){c.error(new Error('test-only failure'))}});assert.equal((await proxyEdgeApi(request({body}),'/api/v1/account/settings')).status,400);assert.equal(calls.length,0);
});
test('empty write remains supported',async()=>{
 const calls=harness();await proxyEdgeApi(new Request(origin+'/api/v1/auth/web/logout',{method:'POST'}),'/api/v1/auth/web/logout');assert.equal(calls.length,1);assert.equal(calls[0].init.body,undefined);
});
test('sample-address protection still precedes forwarding',async()=>{
 const calls=harness();const result=await proxyEdgeApi(request({body:JSON.stringify({demo:false,input:{wallet:'0x1111111111111111111111111111111111111111'}})}),'/api/v1/analysis/portfolio');assert.equal(result.status,422);assert.equal(calls.length,0);
});
test('malformed JSON keeps the upstream canonical validation',async()=>{
 const calls=harness();await proxyEdgeApi(request({body:'{'}),'/api/v1/analysis/portfolio');assert.equal(calls.length,1);
});
test('local E2E blockade remains fail-closed after request validation',async()=>{
 const calls=harness();process.env.RIVEXIS_E2E_BLOCK_EXTERNAL_UPSTREAM='1';assert.equal((await proxyEdgeApi(request(),'/api/v1/auth/web/login')).status,503);assert.equal(calls.length,0);
});
test('report routing, query parameters and no-redirect behavior are retained',async()=>{
 const calls=harness();await proxyEdgeApi(new Request(origin+'/api/v1/history?limit=20'),'/api/v1/history');assert.equal(calls[0].url,'https://ivszvufdonfgwjpfgwii.supabase.co/functions/v1/rivexis-decision-reports/api/v1/history?limit=20');
});

for(const method of ['POST','PUT','PATCH','DELETE'])test(`${method}: upstream transport failure is a sanitized unconfirmed outcome, never a replay`,async()=>{
 let calls=0;globalThis.fetch=async()=>{calls++;throw new TypeError('internal upstream credential or address')};
 const result=await proxyEdgeApi(request({method}),'/api/v1/account/settings');
 assert.equal(result.status,502);assert.equal(result.headers.get('cache-control'),'no-store');assert.equal(result.headers.get('set-cookie'),null);
 const {detail}=await result.json();assert.match(detail,/Check the saved record/);assert.doesNotMatch(detail,/credential|internal/);assert.equal(calls,1);
});

test('upstream read transport failure gives an honest retry message, with no session cookie',async()=>{
 let calls=0;globalThis.fetch=async()=>{calls++;throw new TypeError('internal detail')};
 const result=await proxyEdgeApi(request({method:'GET'}),'/api/v1/account/settings');assert.equal(result.status,502);assert.equal(result.headers.get('set-cookie'),null);assert.equal(result.headers.get('cache-control'),'no-store');assert.equal((await result.json()).detail,'The service could not be reached. Try again when it is available.');assert.equal(calls,1);
});

test('an actual upstream status, body and cookie remain authoritative',async()=>{
 let calls=0;globalThis.fetch=async()=>{calls++;return Response.json({detail:'Session unavailable'},{status:503,headers:{'set-cookie':'test-only-provider-cookie'}})};
 const result=await proxyEdgeApi(request(),'/api/v1/auth/web/login');assert.equal(result.status,503);assert.deepEqual(await result.json(),{detail:'Session unavailable'});assert.equal(result.headers.get('set-cookie'),'test-only-provider-cookie');assert.equal(calls,1);
});
