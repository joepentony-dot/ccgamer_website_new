/* Discovered by the established top-level Dungeon Node qualification loop. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=path.dirname(fileURLToPath(import.meta.url)),dir=path.join(root,'controller-runtime');
const run=(args)=>{const result=spawnSync(process.execPath,args,{stdio:'inherit'});assert.equal(result.error,undefined,result.error?.message);assert.equal(result.status,0,`R220 controller check failed: ${args.join(' ')}`);};
const modules=fs.readdirSync(dir).filter(name=>name.endsWith('.test.mjs')).sort();
assert.ok(modules.length>=13,'all R220 controller component suites are present');
run(['--test',...modules.map(name=>path.join(dir,name))]);
run([path.join(dir,'build-controller-classic.mjs'),'--check']);
run([path.join(dir,'test-controller-classic.mjs')]);
run([path.join(dir,'test-r220-r49-source.mjs')]);
console.log('PASS R220 owning component suites, generated bundle and committed R49 source');
