import {createClient} from "npm:@supabase/supabase-js@2.117.3";
import {googleAuth,googleSigningSecret} from "./google-auth.mjs";

// Pinned SDK integration with a synthetic transport. No live network/identity.
Deno.test("pinned SDK persists PKCE verifier through signed cookie and exchanges once",async()=>{
 const origin="https://rivexis.rvea.info",provider="https://fixture.supabase.co";
 let exchanges=0,reads=0,ensures=0;
 const user={id:"fixture-owner",email:"fixture@example.invalid",email_confirmed_at:"2026-12-06T00:00:00Z",aud:"authenticated",role:"authenticated",app_metadata:{provider:"google"},user_metadata:{},created_at:"2026-12-06T00:00:00Z"};
 const check=(condition:boolean)=>{if(!condition)throw new Error("SDK PKCE contract failed")};
 const transport:typeof fetch=async(input,init)=>{
  const url=new URL(String(input));check(url.origin===provider);
  if(url.pathname==="/auth/v1/token"){
   exchanges++;check(url.searchParams.get("grant_type")==="pkce");
   if(exchanges>1)return Response.json({error:"invalid_grant",error_code:"flow_state_not_found",msg:"fixture code already used"},{status:400});
   const body=JSON.parse(String(init?.body));check(body.auth_code==="fixture-code");check(typeof body.code_verifier==="string"&&body.code_verifier.length>=43);
   return Response.json({access_token:"fixture-access",refresh_token:"fixture-refresh",token_type:"bearer",expires_in:3600,user});
  }
  check(url.pathname==="/auth/v1/user");reads++;return Response.json(user);
 };
 const secret=await googleSigningSecret({serviceKey:"fixture-only-server-root-not-a-live-key-0123456789",anonKey:"fixture-public",supabaseUrl:provider});
 check(secret.length===43);
 const dependencies={enabled:true,secret,origins:new Set([origin]),supabaseUrl:provider,anonKey:"fixture-public",
  createClient:(url:string,key:string,options:Parameters<typeof createClient>[2])=>createClient(url,key,{...options,global:{fetch:transport}}),
  ensureUser:async()=>{ensures++},sessionCookie:()=>"rvx_session=fixture; Path=/; HttpOnly; Secure; SameSite=Lax"};
 const start=await googleAuth(new Request(origin+"/api/v1/auth/google/start",{method:"POST",headers:{origin,"x-rivexis-forwarded-origin":origin},body:JSON.stringify({next:"/workspace/reports"})}),"/api/v1/auth/google/start",dependencies);
 check(start.status===200);
 const body=await start.json(),authorize=new URL(body.url);
 check(authorize.searchParams.has("code_challenge"));check(authorize.searchParams.get("code_challenge_method")==="s256");
 const callback=new URL(authorize.searchParams.get("redirect_to")!);callback.searchParams.set("code","fixture-code");
 const response=await googleAuth(new Request(callback,{headers:{"x-rivexis-forwarded-origin":origin,cookie:start.headers.get("set-cookie")!.split(";")[0]}}),"/api/v1/auth/google/callback",dependencies);
 check(response.status===303&&response.headers.get("location")===origin+"/workspace/reports");
 check(exchanges===1&&reads===1&&ensures===1);check(response.headers.getSetCookie().length===2);
 const replay=await googleAuth(new Request(callback,{headers:{"x-rivexis-forwarded-origin":origin,cookie:start.headers.get("set-cookie")!.split(";")[0]}}),"/api/v1/auth/google/callback",dependencies);
 check(replay.headers.get("location")===origin+"/login?google=failed");check(replay.headers.getSetCookie().length===1);
 check(exchanges===2&&reads===1&&ensures===1);
});
