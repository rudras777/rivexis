// Server-only PKCE flow. No Google API scopes, browser token storage or manual identity linking.
const COOKIE='__Host-rvx_google';
const CALLBACK='/api/v1/auth/google/callback';
const TTL=300;
const encoder=new TextEncoder();
const destinations=new Set(['/workspace','/workspace/overview','/workspace/wallets','/workspace/contracts','/workspace/networks','/workspace/scenarios','/workspace/frontier','/workspace/transactions','/workspace/reports','/workspace/history','/workspace/settings','/app','/demo']);
const base64=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const unbase64=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/').padEnd(Math.ceil(value.length/4)*4,'=')),c=>c.charCodeAt(0));
const cookie=value=>`${COOKIE}=${value}; Path=/; Max-Age=${value?TTL:0}; HttpOnly; Secure; SameSite=Lax`;
const headers=()=>new Headers({'cache-control':'no-store','referrer-policy':'no-referrer'});
const json=(status,body)=>Response.json(body,{status,headers:headers()});
function redirect(location,value=''){
 const h=headers();h.set('location',location);h.set('set-cookie',cookie(value));
 return new Response(null,{status:303,headers:h});
}
async function key(secret){return crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])}
async function sign(value,secret){
 const payload=base64(encoder.encode(JSON.stringify(value)));
 return payload+'.'+base64(new Uint8Array(await crypto.subtle.sign('HMAC',await key(secret),encoder.encode(payload))));
}
async function verify(value,secret){
 try{
  if(!value||value.length>6000)return null;
  const [payload,signature,extra]=value.split('.');
  if(extra||!await crypto.subtle.verify('HMAC',await key(secret),unbase64(signature),encoder.encode(payload)))return null;
  return JSON.parse(new TextDecoder().decode(unbase64(payload)));
 }catch{return null}
}

// Domain-separated server-only key; never use the service key directly as a MAC key.
// An explicit override is supported for independent key rotation. Invalid overrides
// fail closed rather than silently selecting a different key.
/** @param {{override?: string,serviceKey: string,anonKey: string,supabaseUrl: string}} settings */
export async function googleSigningSecret({override,serviceKey,anonKey,supabaseUrl}){
 if(override!==undefined&&override!=='')return typeof override==='string'&&override.length>=32?override:'';
 if(typeof serviceKey!=='string'||serviceKey.length<32||serviceKey===anonKey||serviceKey.startsWith('sb_publishable_'))return '';
 try{
  const project=new URL(supabaseUrl);
  if(project.protocol!=='https:')return '';
  const material=await crypto.subtle.importKey('raw',encoder.encode(serviceKey),'HKDF',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:encoder.encode(project.origin),info:encoder.encode('rivexis/google-auth/pkce-cookie/v1')},material,256);
  return base64(new Uint8Array(bits));
 }catch{return ''}
}

/** Dependencies are injected for isolated provider/security tests. */
export async function googleAuth(req,path,{enabled,secret,origins,supabaseUrl,anonKey,createClient,ensureUser,sessionCookie,now=Date.now}){
 const active=enabled===true&&typeof secret==='string'&&secret.length>=32;
 if(path==='/api/v1/auth/google/status')return req.method==='GET'?json(200,{enabled:active}):json(405,{detail:'GET required'});
 if(!active)return json(503,{detail:'Google sign-in is not available. Use email login.'});
 const source=req.headers.get('x-rivexis-forwarded-origin');
 // Only the existing same-origin BFF chooses an exact allowlisted public destination.
 if(!origins.has(source))return json(403,{detail:'Unsupported sign-in origin'});
 const fail=()=>redirect(source+'/login?google=failed');
 if(path==='/api/v1/auth/google/start'){
  if(req.method!=='POST')return json(405,{detail:'POST required'});
  if(req.headers.get('origin')!==source||req.headers.get('sec-fetch-site')==='cross-site')return json(403,{detail:'Cross-site sign-in is not allowed'});
  if((req.headers.get('cookie')??'').split(';').some(v=>v.trim().startsWith('rvx_session=')))return json(409,{detail:'Log out before switching accounts'});
  let input;try{input=await req.json()}catch{return json(422,{detail:'Invalid sign-in request'})}
  const next=destinations.has(input?.next)?input.next:'/workspace';
  const state=crypto.randomUUID(),storage={};
  const auth=createClient(supabaseUrl,anonKey,{auth:{flowType:'pkce',detectSessionInUrl:false,persistSession:true,autoRefreshToken:false,storage:{getItem:k=>storage[k]??null,setItem:(k,v)=>{storage[k]=v},removeItem:k=>{delete storage[k]}}}});
  try{
   const {data,error}=await auth.auth.signInWithOAuth({provider:'google',options:{redirectTo:source+CALLBACK+'?state='+state,skipBrowserRedirect:true}});
   if(error||!data?.url||!Object.keys(storage).some(k=>k.endsWith('-code-verifier')))return json(503,{detail:'Google sign-in is temporarily unavailable'});
   const target=new URL(data.url),provider=new URL(supabaseUrl);
   if(target.origin!==provider.origin||target.pathname!=='/auth/v1/authorize'||target.searchParams.get('provider')!=='google')return json(503,{detail:'Google sign-in is temporarily unavailable'});
   const signed=await sign({state,origin:source,next,expires:now()+TTL*1000,storage},secret);
   const h=headers();h.set('set-cookie',cookie(signed));
   return Response.json({url:target.href},{headers:h});
  }catch{return json(503,{detail:'Google sign-in is temporarily unavailable'})}
 }
 if(path!==CALLBACK)return json(404,{detail:'Not found'});
 if(req.method!=='GET')return json(405,{detail:'GET required'});
 if((req.headers.get('cookie')??'').split(';').some(v=>v.trim().startsWith('rvx_session=')))return fail();
 const raw=(req.headers.get('cookie')??'').split(';').find(v=>v.trim().startsWith(COOKIE+'='))?.trim().slice(COOKIE.length+1);
 const flow=await verify(raw,secret),url=new URL(req.url);
 if(!flow||flow.origin!==source||!Number.isFinite(flow.expires)||flow.expires<=now()||flow.expires>now()+TTL*1000||flow.state!==url.searchParams.get('state')||url.searchParams.has('error'))return fail();
 const code=url.searchParams.get('code');
 if(!code||code.length>4096)return fail();
 try{
  const auth=createClient(supabaseUrl,anonKey,{auth:{flowType:'pkce',detectSessionInUrl:false,persistSession:true,autoRefreshToken:false,storage:{getItem:k=>flow.storage[k]??null,setItem:()=>{},removeItem:()=>{}}}});
  const {data,error}=await auth.auth.exchangeCodeForSession(code);
  if(error||typeof data?.session?.access_token!=='string'||!data.session.access_token||typeof data.session.refresh_token!=='string'||!data.session.refresh_token)return fail();
  const verified=await auth.auth.getUser(data.session.access_token);
  const user=verified?.data?.user;
  if(verified.error||typeof user?.id!=='string'||!user.id||!user.email_confirmed_at||user.id!==data.user?.id)return fail();
  await ensureUser(user);
  const response=redirect(source+(destinations.has(flow.next)?flow.next:'/workspace'));
  response.headers.append('set-cookie',sessionCookie({access_token:data.session.access_token,refresh_token:data.session.refresh_token,csrf:crypto.randomUUID()}));
  return response;
 }catch{return fail()}
}
