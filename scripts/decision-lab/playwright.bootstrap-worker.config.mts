import base from '../../apps/web/playwright.worker-public.config';
import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export default {...base,testDir:path.join(root,'apps/web/components/decision-lab/test'),testMatch:['bootstrap-workbench.spec.ts','bootstrap-lifecycle.spec.ts'],grep:/actual bootstrap worker|calibration CSV imports|source age|too-small|gains|without secure sampling|cancel and edits|bootstrap dark 305px|sole bootstrap worker|maximum bootstrap report/,workers:1,retries:0,outputDir:path.join(root,'test-results/bootstrap-worker'),reporter:[['list'],['json',{outputFile:path.join(root,'test-results/bootstrap-worker-results.json')}]]};
