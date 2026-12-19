import base from '../../apps/web/playwright.worker-public.config';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export default {...base,testDir:path.join(root,'apps/web/components/decision-lab/test'),testMatch:['exposure-workbench.spec.ts','exposure-lifecycle.spec.ts'],grep:/actual worker|unknown composition|node renaming|distinct source|without crypto|cancel and edits|exposure dark 305px|sole graph worker/,workers:1,retries:0,outputDir:path.join(root,'test-results/exposure-worker'),reporter:[['list'],['json',{outputFile:path.join(root,'test-results/exposure-worker-results.json')}]]};
