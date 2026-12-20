import base from '../../apps/web/playwright.worker-public.config';
import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export default {...base,testDir:path.join(root,'apps/web/components/decision-lab/test'),testMatch:['allocation-curve.spec.ts'],grep:/optional blank floor|actual curve worker|curve edits|curve sources|unknown trade costs|without hashing|maximum curve report|cancel and edit|curve hydration|curve dark 305px/,workers:1,retries:0,outputDir:path.join(root,'test-results/curve-worker'),reporter:[['list'],['json',{outputFile:path.join(root,'test-results/curve-worker-results.json')}]]};
