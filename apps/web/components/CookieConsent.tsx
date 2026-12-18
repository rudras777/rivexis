"use client";
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import {CONSENT_KEY,makeConsent,readConsent} from '@/lib/cookie-consent.mjs';
import styles from './cookie-consent.module.css';

type Decision={version:string;decidedAt:number;expiresAt:number;externalMedia:boolean};
const ConsentContext=createContext({externalMedia:false,openSettings:()=>{}});
export function useCookieConsent(){return useContext(ConsentContext)}
export function CookiePreferences(){const {openSettings}=useCookieConsent();return <button type="button" className={styles.preferenceLink} onClick={openSettings}>Cookie Preferences</button>}
export function CookieConsent({children}:{children:ReactNode}){
 const path=usePathname();
 const policy=path==='/privacy'||path==='/cookies'||path==='/security';
 const [decision,setDecision]=useState<Decision|null>(null),[ready,setReady]=useState(false),[editing,setEditing]=useState(false),[managing,setManaging]=useState(false),[externalMedia,setExternalMedia]=useState(false),[notice,setNotice]=useState('');
 const memory=useRef<Decision|null>(null),volatile=useRef(false),dialog=useRef<HTMLDivElement>(null),lastFocus=useRef<HTMLElement|null>(null);
 const [promptReady,setPromptReady]=useState(false);
 const needsConsent=ready&&!decision&&!policy;
 const open=editing||(needsConsent&&promptReady);
 useEffect(()=>{setPromptReady(false);if(!needsConsent)return;const id=setTimeout(()=>setPromptReady(true),3000);return()=>clearTimeout(id)},[needsConsent]);
 const refresh=useCallback(()=>{
  let next:Decision|null=null;
  try{next=readConsent(volatile.current?JSON.stringify(memory.current):localStorage.getItem(CONSENT_KEY))}catch{next=readConsent(JSON.stringify(memory.current))}
  memory.current=next;setDecision(next);setReady(true);
 },[]);
 useEffect(()=>{
  refresh();const sync=(event:StorageEvent)=>{if(event.key===CONSENT_KEY||event.key===null){volatile.current=false;refresh()}};
  const visibility=()=>{if(!document.hidden)refresh()};
  window.addEventListener('storage',sync);window.addEventListener('pageshow',refresh);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',visibility);
  return()=>{window.removeEventListener('storage',sync);window.removeEventListener('pageshow',refresh);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',visibility)};
 },[refresh]);
 useEffect(()=>{if(!decision)return;const id=setTimeout(refresh,Math.max(0,Math.min(2147483647,decision.expiresAt-Date.now())));return()=>clearTimeout(id)},[decision,refresh]);
 useEffect(()=>{
  if(!open||!ready)return;
  lastFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const prior=document.body.style.overflow;document.body.style.overflow='hidden';dialog.current?.focus();
  return()=>{document.body.style.overflow=prior;if(lastFocus.current?.isConnected)lastFocus.current.focus()};
 },[open,ready]);
 const openSettings=()=>{setExternalMedia(decision?.externalMedia===true);setManaging(true);setEditing(true)};
 function save(media:boolean){
  const next=makeConsent({externalMedia:media});memory.current=next;
  try{localStorage.setItem(CONSENT_KEY,JSON.stringify(next));volatile.current=false;setNotice('Cookie preferences saved.')}catch{volatile.current=true;setNotice('Preferences apply to this visit. Your browser could not save them.')}
  setDecision(next);setEditing(false);setManaging(false);
 }
 return <ConsentContext.Provider value={{externalMedia:ready&&decision?.externalMedia===true,openSettings}}>
  <div inert={open} aria-hidden={open?true:undefined} className={open?styles.blurred:undefined} data-consent-platform="" data-consent-ready={ready}>{children}{path!=='/'&&<footer className={styles.footer} aria-label="Privacy preferences"><a href="/privacy">Privacy Policy</a><a href="/cookies">Cookie Policy</a><CookiePreferences/></footer>}</div>
  <span aria-live="polite" className={styles.srOnly}>{notice}</span>
  {open&&<div className={styles.overlay}>
   <div ref={dialog} className={styles.dialog} data-ready={ready} role="dialog" aria-modal="true" aria-labelledby="cookie-title" aria-describedby="cookie-description" tabIndex={-1} onKeyDown={event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation()}
    if(event.key==='Tab'){
     const controls=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled)')??[]);
     const first=controls[0],last=controls.at(-1);
     if(event.shiftKey&&(document.activeElement===first||document.activeElement===dialog.current)){event.preventDefault();last?.focus()}
     else if(!event.shiftKey&&(document.activeElement===last||document.activeElement===dialog.current)){event.preventDefault();first?.focus()}
    }
   }}>
    <h2 id="cookie-title">Your privacy. Your choice.</h2>
    <p id="cookie-description">Rivexis uses essential technologies to maintain platform security and functionality. Choose how we may use optional cookies.</p>
    {managing&&<div className={styles.preferences}>
     <div><strong>Strictly necessary</strong><span>Always enabled</span><p>Security, sign-in, service operation and your saved preferences.</p></div>
     <label><span><strong>External media</strong><small>Allow the optional TradingView exchange chart. Its provider may use cookies and receive your IP address.</small></span><input type="checkbox" checked={externalMedia} onChange={e=>setExternalMedia(e.target.checked)}/></label>
     <p>Rivexis does not currently load advertising or optional analytics scripts.</p>
    </div>}
    <div className={styles.actions}>
     <button type="button" disabled={!ready} onClick={()=>save(true)}>Accept All Cookies</button>
     <button type="button" disabled={!ready} onClick={()=>save(false)}>Reject Non-Essential Cookies</button>
     <button type="button" disabled={!ready} onClick={()=>{setExternalMedia(decision?.externalMedia===true);setManaging(true)}}>Manage Preferences</button>
     {managing&&<button type="button" disabled={!ready} onClick={()=>save(externalMedia)}>Save Preferences</button>}
    </div>
    <nav className={styles.policies} aria-label="Consent policies"><a href="/privacy">Privacy Policy</a><a href="/cookies">Cookie Policy</a></nav>
    <noscript>Enable JavaScript to save your choice. Privacy and Cookie Policies remain available.</noscript>
   </div>
  </div>}
 </ConsentContext.Provider>;
}
