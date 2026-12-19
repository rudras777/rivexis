import base from '../../apps/web/playwright.compatibility.config';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export default {...base,testDir:path.join(root,'apps/web/e2e'),testMatch:'cookie-consent.spec.ts',grep:/without JavaScript public content/,workers:1,retries:0,outputDir:path.join(root,'test-results/firefox-nojs'),reporter:[['list'],['json',{outputFile:path.join(root,'test-results/firefox-nojs-results.json')}]],use:{...base.use,baseURL:'http://127.0.0.1:3000'},webServer:{command:'npm run start',cwd:path.join(root,'apps/web'),url:'http://127.0.0.1:3000',reuseExistingServer:false,timeout:120000,env:{RIVEXIS_E2E_BLOCK_EXTERNAL_UPSTREAM:'1'}}};
