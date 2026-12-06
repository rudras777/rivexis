"use client";

import {useEffect,useState} from "react";
import {api} from "@/lib/api";

export function GoogleSignIn({destination}:{destination:string}){
 const [enabled,setEnabled]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{
  let current=true;
  void api<{enabled:boolean}>("/api/v1/auth/google/status").then(result=>{if(current)setEnabled(result.enabled===true)}).catch(()=>{});
  return ()=>{current=false};
 },[]);
 if(!enabled)return null;
 async function start(){
  setBusy(true);setError("");
  try{
   const result=await api<{url:string}>("/api/v1/auth/google/start",{method:"POST",body:JSON.stringify({next:destination})});
   const target=new URL(result.url);
   if(target.origin!=="https://ivszvufdonfgwjpfgwii.supabase.co"||target.pathname!=="/auth/v1/authorize"||target.searchParams.get("provider")!=="google")throw new Error("Invalid sign-in destination");
   window.location.assign(target.href);
  }catch{setError("Google sign-in is unavailable. Try again or use email login.");setBusy(false)}
 }
 return <div className="form"><button type="button" className="button secondary" disabled={busy} onClick={start}>{busy?"Connecting…":"Continue with Google"}</button><a className="authNote" href="/security#google-signin-privacy">Google sign-in privacy</a>{error&&<div className="error" role="alert">{error}</div>}</div>;
}
