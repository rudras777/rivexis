import {Decimal,normalizeState,transition,createStateEvidence,type StateRequest} from '../index.mjs';
const input:StateRequest={schemaVersion:'1',modelId:'manual-state',modelVersion:'0.1.0',baseCurrency:'USD',dataMode:'MANUAL_HYPOTHETICAL',currentState:{schemaVersion:'1',baseCurrency:'USD',asOf:'2026-12-06T00:00:00Z',cash:'100',assets:[],liabilities:[]}};
const state=normalizeState(input.currentState);
const cash:Decimal=transition(state,{kind:'borrow',liabilityId:'loan',amount:'1',fee:'0'}).state.cash;
void cash;
void createStateEvidence(input,{generatedAt:'2026-12-06T00:00:00Z'});
// @ts-expect-error Unvalidated live mode cannot satisfy a manual request contract.
const invalid:StateRequest={...input,dataMode:'VERIFIED_OBSERVATION'};
void invalid;
// @ts-expect-error Actions cannot accept trading or wallet-signing operations.
transition(state,{kind:'sign',fee:'0'});
