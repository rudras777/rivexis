import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('private SDK types compile and reject live-mode/signing contracts',()=>{
 const root=fileURLToPath(new URL('../../../',import.meta.url));
 const compiler=fileURLToPath(new URL('../../../node_modules/typescript/bin/tsc',import.meta.url));
 const result=spawnSync(process.execPath,[compiler,'--noEmit','--strict','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--skipLibCheck','packages/decision-lab/test/types.test.mts'],{cwd:root,encoding:'utf8',windowsHide:true,timeout:30000});
 assert.equal(result.status,0,`${result.stdout}\n${result.stderr}`);
});
