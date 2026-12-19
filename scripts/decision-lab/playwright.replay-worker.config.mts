import base from '../../apps/web/playwright.worker-public.config';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export default {...base,testDir:path.join(root,'apps/web/components/decision-lab/test'),testMatch:['replay-workbench.spec.ts','replay-lifecycle.spec.ts'],grep:/actual worker|intraday chart boundaries|CSV import keeps|selected window|source age remains|path table exposes|without crypto|cancel and edits|replay dark 305px|sole replay worker/,workers:1,retries:0,outputDir:path.join(root,'test-results/replay-worker'),reporter:[['list'],['json',{outputFile:path.join(root,'test-results/replay-worker-results.json')}]]};
