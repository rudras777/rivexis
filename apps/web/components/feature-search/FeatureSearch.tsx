'use client';

import Link from 'next/link';
import {useEffect,useRef,useState,type KeyboardEvent as ReactKeyboardEvent} from 'react';
import {usePathname} from 'next/navigation';
import {authHref} from '@/lib/auth-destination';
import {usePublicSession} from '../AuthActions';
import {searchFeatures} from './feature-index.mjs';
import styles from './feature-search.module.css';

export function PublicFeatureSearch(){
  const session=usePublicSession();
  return <FeatureSearch verified={!!session.data?.authenticated&&session.data.email_verified}/>;
}

export function FeatureSearch({verified=false}:{verified?:boolean}){
  const path=usePathname(),dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null),trigger=useRef<HTMLButtonElement>(null);
  const [ready,setReady]=useState(false),[query,setQuery]=useState(''),[open,setOpen]=useState(false);
  const results=searchFeatures(query);
  const close=()=>{dialog.current?.close();setOpen(false);setQuery('')};
  const show=()=>{
    if(trigger.current?.closest('[inert]')||document.querySelector('dialog[open],[role="dialog"]'))return;
    setQuery('');dialog.current?.showModal();input.current?.focus();setOpen(true);
  };
  useEffect(()=>{setReady(true)},[]);
  useEffect(()=>{close()},[path]);
  useEffect(()=>{
    const shortcut=(event:KeyboardEvent)=>{
      if((event.ctrlKey||event.metaKey)&&!event.altKey&&event.key.toLowerCase()==='k'&&!event.repeat){
        if(event.target instanceof HTMLElement&&event.target.closest('input,textarea,select,[contenteditable="true"]'))return;
        if(trigger.current?.closest('[inert]')||document.querySelector('dialog[open],[role="dialog"]'))return;
        event.preventDefault();show();
      }
    };
    document.addEventListener('keydown',shortcut);return()=>document.removeEventListener('keydown',shortcut);
  },[]);
  useEffect(()=>{
    if(!open)return;
    const platform=trigger.current?.closest('[data-consent-platform]');
    // The first-visit consent timer can fire while search is open. Give it priority.
    const observer=new MutationObserver(()=>{if(platform?.hasAttribute('inert'))close()});
    if(platform){if(platform.hasAttribute('inert'))close();observer.observe(platform,{attributes:true,attributeFilter:['inert']})}
    return()=>observer.disconnect();
  },[open]);
  function move(event:ReactKeyboardEvent){
    if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
    const links=Array.from(dialog.current?.querySelectorAll<HTMLAnchorElement>('a')??[]);if(!links.length)return;
    const current=links.indexOf(document.activeElement as HTMLAnchorElement);
    event.preventDefault();
    const index=event.key==='Home'?0:event.key==='End'?links.length-1:event.key==='ArrowDown'?(current+1)%links.length:current<=0?links.length-1:current-1;
    links[index]?.focus();
  }
  return <>
    <button ref={trigger} type="button" className={styles.trigger} aria-label="Search features" aria-haspopup="dialog" aria-expanded={open} disabled={!ready} onClick={show} title="Search features (Ctrl+K)"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg></button>
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="feature-search-title" onClose={()=>{setOpen(false);setQuery('');if(!trigger.current?.closest('[inert]'))trigger.current?.focus()}} onClick={event=>{if(event.target===event.currentTarget)close()}}>
      <h2 id="feature-search-title" className={styles.srOnly}>Search features</h2>
      <div className={styles.searchRow}><input ref={input} className={styles.input} type="search" aria-label="Search features" placeholder="Search features" maxLength={96} value={query} onChange={event=>setQuery(event.target.value)} onKeyDown={event=>{
        if(event.key==='ArrowDown'||event.key==='ArrowUp')move(event);
        if(event.key==='Enter'){event.preventDefault();dialog.current?.querySelector<HTMLAnchorElement>('a')?.click()}
      }}/><button type="button" className={styles.close} aria-label="Close search" onClick={close}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>
      <nav aria-label="Feature results" onKeyDown={move}><ul className={styles.results}>{results.map(feature=><li key={feature.href}><Link prefetch={false} href={feature.protectedRoute&&!verified?authHref('/login',feature.href):feature.href} onClick={close}>{feature.name}</Link></li>)}</ul></nav>
      {!results.length&&<p className={styles.empty} role="status">No features found.</p>}
    </dialog>
  </>;
}
