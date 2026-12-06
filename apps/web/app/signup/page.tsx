"use client";

import {useDeFi} from "@/components/DeFiContext";
import {useQueryClient} from "@tanstack/react-query";
import {useEffect,useState} from "react";
import {useForm} from "react-hook-form";
import {authHref,intendedDestination} from "@/lib/auth-destination";
import {useRouter} from "next/navigation";
import {usePublicSession} from "@/components/AuthActions";
import {AuthFrame} from "@/components/AuthFrame";
import {GoogleSignIn} from "@/components/GoogleSignIn";
import {api,setCsrfToken} from "@/lib/api";
import {authErrorMessage} from "@/lib/auth";
import {writeDeviceHint} from "@/lib/browser-storage.mjs";

type Form={email:string;password:string;role:string};
type SignupResponse={csrf_token?:string;verification_required?:boolean;email_status?:string};

export default function Signup(){
  const {register,handleSubmit,formState:{isSubmitting,isReady}}=useForm<Form>({defaultValues:{role:"Individual"}});
  const [error,setError]=useState("");
  const [showPassword,setShowPassword]=useState(false);
  const router=useRouter();
  const queryClient=useQueryClient();const risk=useDeFi();
  const session=usePublicSession();
  const [destination,setDestination]=useState("/workspace");
  useEffect(()=>setDestination(intendedDestination()),[]);
  useEffect(()=>{if(session.data?.authenticated&&session.data.email_verified)router.replace(intendedDestination())},[session.data,router]);

  async function submit(v:Form){
    try{
      setError("");
      const r=await api<SignupResponse>("/api/v1/auth/web/signup",{
        method:"POST",
        body:JSON.stringify(v),
      });
      const destination=intendedDestination();writeDeviceHint('session',"rivexis_pending_destination",destination);
      if(r.verification_required){
        writeDeviceHint('session',"rivexis_pending_verification_email",v.email);
        router.replace(authHref("/verify-email",destination,{sent:r.email_status==="accepted"?"1":"0"}));
        return;
      }
      if(!r.csrf_token)throw new Error("Missing authenticated signup session");
      setCsrfToken(r.csrf_token);
      risk.reset();
      await queryClient.cancelQueries({queryKey:["account-settings"]});queryClient.removeQueries({queryKey:["account-settings"]});
      await queryClient.invalidateQueries({queryKey:["public-session"]});
      router.replace(authHref("/onboarding",destination));
    }catch(e){
      setError(authErrorMessage(e,"signup"));
    }
  }

  return <AuthFrame mode="signup">
      <h1>Create an account</h1>
      <p>Save your risk comparisons and retain your decision evidence.</p>
      <GoogleSignIn destination={destination}/>
      <form className="form" method="post" aria-busy={!isReady||isSubmitting} onSubmit={handleSubmit(submit)}>
        <label className="field">Email<input type="email" autoComplete="email" required {...register("email")} disabled={!isReady}/></label>
        <div className="passwordField"><label className="field">Password<input type={showPassword?"text":"password"} autoComplete="new-password" required minLength={8} {...register("password")} disabled={!isReady}/></label><button className="passwordReveal" type="button" disabled={!isReady} aria-label={showPassword?"Hide password":"Show password"} aria-pressed={showPassword} onClick={()=>setShowPassword(!showPassword)}>{showPassword?"Hide":"Show"}</button></div>
        <input type="hidden" value="Individual" {...register("role")}/>
        {error&&<div className="error" role="alert">{error}</div>}
        <button className="button" type="submit" disabled={!isReady||isSubmitting}>{isSubmitting?"Creating account…":"Continue"}</button>
      </form>
      <div className="authFooter"><p>Already have an account? <a href={authHref("/login",destination)}>Log in</a></p><p className="authVerify">New accounts require email verification.</p><a className="authVerify" href="/forgot-password">Reset your password</a></div>
  </AuthFrame>;
}
