import base from '../../apps/web/playwright.worker-public.config';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export default {...base,testDir:path.join(root,'apps/web/components/decision-lab/test'),testMatch:['extended-workbench.spec.ts','extended-clearance.spec.ts'],grep:/actual worker|actual downloaded evidence|LP net profit|orderbook consumes|pool uses token|dark 320px layout|fixed Cookie Settings/,workers:1,retries:0,outputDir:path.join(root,'test-results/extended-worker'),reporter:[['list'],['json',{outputFile:path.join(root,'test-results/extended-worker-results.json')}]]};
