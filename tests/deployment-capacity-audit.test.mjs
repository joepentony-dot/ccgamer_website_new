import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
test("audit counts only identical legacy assets and does not mutate staging",()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"ccg-capacity-"));
 try{
 const files={"arcade/lost-sizzler/index.html":"redirect","arcade/lost-sizzler/a.bin":"same","arcade/c64-dungeon-carnage/a.bin":"same","arcade/lost-sizzler/b.bin":"abcd","arcade/c64-dungeon-carnage/b.bin":"efgh","arcade/lost-sizzler/c.bin":"orphan","index.html":"<a href='/arcade/lost-sizzler/a.bin'>old</a>"};
 for(const [name,body] of Object.entries(files)){const p=path.join(root,name);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,body);}
 const report=JSON.parse(execFileSync(process.execPath,["scripts/audit-deployment-capacity.mjs",root],{encoding:"utf8"}));
 assert.equal(report.duplicateBytes,4);
 assert.equal(report.fileCount,7);
 assert.deepEqual(report.duplicates,[{path:"arcade/lost-sizzler/a.bin",bytes:4}]);
 assert.ok(report.references.includes("index.html"));
 for(const [name,body] of Object.entries(files))assert.equal(fs.readFileSync(path.join(root,name),"utf8"),body);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
