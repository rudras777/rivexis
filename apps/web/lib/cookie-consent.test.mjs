import test from 'node:test';
import assert from 'node:assert/strict';
import {CONSENT_TTL,CONSENT_DAYS,makeConsent,readConsent} from './cookie-consent.mjs';
const now=1800000000000;
test('180 days; explicit opt-in only, no identity; exact expiry',()=>{
 assert.equal(CONSENT_DAYS,180);assert.equal(CONSENT_TTL,15552000000);
 const accepted=makeConsent({externalMedia:true},now);assert.equal(readConsent(JSON.stringify(accepted),now).externalMedia,true);
 assert.equal(readConsent(JSON.stringify(accepted),accepted.expiresAt),null);
 assert.equal(readConsent(JSON.stringify(accepted),accepted.expiresAt-1).externalMedia,true);
 assert.equal(makeConsent({},now).externalMedia,false);
 assert.deepEqual(Object.keys(accepted).sort(),['decidedAt','expiresAt','externalMedia','version']);
});
test('old versions, future clocks, malformed, altered or extended decisions fail closed',()=>{
 const valid=makeConsent({externalMedia:false},now);
 for(const value of [null,'','{', 'null','[]','x'.repeat(1025),JSON.stringify({...valid,version:'old'}),JSON.stringify({...valid,externalMedia:1}),JSON.stringify({...valid,expiresAt:now+CONSENT_TTL+1}),JSON.stringify({...valid,decidedAt:now+1}),JSON.stringify({...valid,decidedAt:null})])assert.equal(readConsent(value,now),null);
 assert.equal(readConsent(JSON.stringify(valid),now).externalMedia,false);
});
