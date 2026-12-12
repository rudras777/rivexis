// Necessary preference storage only. Never store identity, auth or financial data.
export const CONSENT_KEY='rivexis_cookie_consent';
// Bump on material changes to purposes/providers; expired/old decisions fail closed.
export const CONSENT_VERSION='2026-12-07.1';
export const CONSENT_DAYS=180;
export const CONSENT_TTL=CONSENT_DAYS*24*60*60*1000;
export function makeConsent(optional,now=Date.now()){
 return {version:CONSENT_VERSION,decidedAt:now,expiresAt:now+CONSENT_TTL,externalMedia:optional.externalMedia===true};
}
export function readConsent(raw,now=Date.now()){
 try{
  if(typeof raw!=='string'||raw.length>1024)return null;
  const value=JSON.parse(raw);
  if(value?.version!==CONSENT_VERSION||typeof value.externalMedia!=='boolean'||!Number.isSafeInteger(value.decidedAt)||!Number.isSafeInteger(value.expiresAt)||value.decidedAt>now||value.decidedAt<0||value.expiresAt!==value.decidedAt+CONSENT_TTL||value.expiresAt<=now)return null;
  return value;
 }catch{return null}
}
