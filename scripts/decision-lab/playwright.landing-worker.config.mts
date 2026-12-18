import base from '../../apps/web/playwright.worker-public.config';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export default {...base,testDir:path.join(root,'apps/web/e2e'),testMatch:['landing-decision.spec.ts','feature-search.spec.ts'],grep:/frontier and sensitivity|footer preference reopening|responsive landing|public search uses local results|signed-in search points directly/,workers:1,retries:0,outputDir:path.join(root,'test-results/landing-worker'),reporter:[['list'],['json',{outputFile:path.join(root,'test-results/landing-worker-results.json')}]]};
