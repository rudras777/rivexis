import base from '../../apps/web/playwright.worker-public.config';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export default {...base,testDir:path.join(root,'apps/web/components/decision-lab/test'),testMatch:['allocation-workbench.spec.ts','allocation-lifecycle.spec.ts'],grep:/actual worker|costs and current holdings|unknown trade cost|symmetric PSD|large valid return|without crypto|cancel and edits|allocation dark 305px|sole allocation worker/,workers:1,retries:0,outputDir:path.join(root,'test-results/allocation-worker'),reporter:[['list'],['json',{outputFile:path.join(root,'test-results/allocation-worker-results.json')}]]};
