export type CookieDecision={version:string;decidedAt:number;expiresAt:number;externalMedia:boolean};
export const CONSENT_KEY:string;
export const CONSENT_VERSION:string;
export const CONSENT_DAYS:number;
export const CONSENT_TTL:number;
export function makeConsent(optional:{externalMedia:boolean},now?:number):CookieDecision;
export function readConsent(raw:unknown,now?:number):CookieDecision|null;
