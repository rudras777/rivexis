import {CONSENT_KEY,makeConsent} from '../lib/cookie-consent.mjs';
// Legacy regression fixtures model a returning visitor's explicit acceptance.
// Fresh-visitor consent tests override this with empty browser state.
export function returningVisitorConsent(baseURL:string){return {cookies:[],origins:[{origin:new URL(baseURL).origin,localStorage:[{name:CONSENT_KEY,value:JSON.stringify(makeConsent({externalMedia:true}))}]}]}}
