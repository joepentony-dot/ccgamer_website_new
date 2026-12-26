// Read-only audit of an already staged Pages tree. No deletion or rewriting.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
const root=path.resolve(process.argv[2]||"_site");
const legacy="arcade/lost-sizzler/",canonical="arcade/c64-dungeon-carnage/";
function* walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())yield* walk(p);else if(e.isFile())yield p;}}
const files=[...walk(root)];
const relative=p=>path.relative(root,p).split(path.sep).join("/");
const digest=p=>crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const duplicates=[],references=[];
let totalBytes=0;
for(const file of files){
 const rel=relative(file),size=fs.statSync(file).size;totalBytes+=size;
 if(rel.startsWith(legacy)&&rel!==legacy+"index.html"){
  const peer=path.join(root,canonical+rel.slice(legacy.length));
  if(fs.existsSync(peer)&&fs.statSync(peer).isFile()&&fs.statSync(peer).size===size&&digest(file)===digest(peer))duplicates.push({path:rel,bytes:size});
 }
 if(/\.(html|js|mjs|cjs|css|json|webmanifest|xml|txt|svg)$/i.test(rel)){
  const source=fs.readFileSync(file,"utf8");
  if(source.includes("arcade/lost-sizzler")||source.includes("arcade\\/lost-sizzler"))references.push(rel);
 }
}
console.log(JSON.stringify({root,totalBytes,fileCount:files.length,duplicateBytes:duplicates.reduce((n,x)=>n+x.bytes,0),duplicates,references,warning:"Literal references only; dynamic URLs and external consumers require separate review. Duplicate bytes are not authorised deletions."},null,2));
