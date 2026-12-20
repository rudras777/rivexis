import base from '../../apps/web/playwright.worker-public.config';
import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export default {...base,testDir:path.join(root,'apps/web/components/decision-lab/test'),testMatch:['sequence-workbench.spec.ts','sequence-lifecycle.spec.ts'],grep:/actual sequence worker|ordered failure|editing and reordering|source age and future|without crypto sequence|cancel and edits|sequence dark 305px|sole sequence worker/,workers:1,retries:0,outputDir:path.join(root,'test-results/sequence-worker'),reporter:[['list'],['json',{outputFile:path.join(root,'test-results/sequence-worker-results.json')}]]};
