import {defineConfig,devices} from '@playwright/test';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {returningVisitorConsent} from '../../apps/web/e2e/consent-state';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
// Dedicated fixture server: no production base URL or credentials are accepted.
export default defineConfig({
 testDir:path.join(root,'apps/web/components/decision-lab/test'),
 testMatch:'*.spec.ts',timeout:30_000,fullyParallel:true,workers:2,retries:0,
 forbidOnly:Boolean(process.env.CI),failOnFlakyTests:true,
 outputDir:path.join(root,'test-results/decision-lab'),
 reporter:[['list'],['json',{outputFile:path.join(root,'test-results/decision-lab-results.json')}]],
 use:{baseURL:'http://127.0.0.1:3106',storageState:returningVisitorConsent('http://127.0.0.1:3106'),trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'chromium',use:{...devices['Desktop Chrome']}},{name:'firefox',use:{...devices['Desktop Firefox']}},{name:'webkit',use:{...devices['Desktop Safari']}}],
 webServer:{command:'npm run start -- --port 3106',cwd:path.join(root,'apps/web'),url:'http://127.0.0.1:3106',reuseExistingServer:false,timeout:120_000,env:{RIVEXIS_E2E_BLOCK_EXTERNAL_UPSTREAM:'1'}},
});
