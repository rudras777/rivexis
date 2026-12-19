import base from '../../apps/web/playwright.worker-public.config';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export default {...base,testDir:path.join(root,'apps/web/components/decision-lab/test'),testMatch:'review-workbench.spec.ts',grep:/actual worker|changed observation|without crypto|cancel and edits|late Cancel|review dark 305px/,workers:1,retries:0,outputDir:path.join(root,'test-results/review-worker'),reporter:[['list'],['json',{outputFile:path.join(root,'test-results/review-worker-results.json')}]]};
