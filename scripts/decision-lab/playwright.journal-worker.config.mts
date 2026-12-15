import base from '../../apps/web/playwright.worker-public.config';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export default {...base,testDir:path.join(root,'apps/web/components/decision-lab/test'),testMatch:'journal-workbench.spec.ts',grep:/actual worker|tampered result|cancel destroys|late Cancel|journal dark 305px/,workers:1,retries:0,outputDir:path.join(root,'test-results/journal-worker'),reporter:[['list'],['json',{outputFile:path.join(root,'test-results/journal-worker-results.json')}]]};
