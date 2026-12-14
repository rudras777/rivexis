import base from '../../apps/web/playwright.worker-public.config';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export default {...base,testDir:path.join(root,'apps/web/components/decision-lab/test'),testMatch:'portfolio-workbench.spec.ts',grep:/real worker reconciles|weighted supplied returns|actual downloaded evidence|portfolio dark 320px layout/,workers:1,retries:0,outputDir:path.join(root,'test-results/portfolio-worker'),reporter:[['list'],['json',{outputFile:path.join(root,'test-results/portfolio-worker-results.json')}]]};
