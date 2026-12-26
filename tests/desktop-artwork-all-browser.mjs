// Decode every candidate in Chromium under the exact checked-in serving CSP.
// This checks bytes and paintable pixels, not per-game gameplay/edition approval.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {documentHeaders,observeCsp,requireNoCspViolations} from './desktop-artwork-browser-csp.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CCG_BROWSER_MODULE);
const batch=process.env.CCG_DESKTOP_BATCH_DIR;
assert.ok(batch,'Candidate directory required');
const report=JSON.parse(fs.readFileSync(path.join(batch,'candidate-report.json')));
assert.equal(report.productionApproved,false);
assert.equal(report.desktopOnly,true);
assert.equal(report.auditOnly,false);
assert.deepEqual(report.size,[1600,900]);
assert.deepEqual(report.aperture,[384,138,1216,762]);
const rows=report.entries.filter(r=>r.status==='candidate-not-approved');
const immersiveCount=process.env.CCG_EXPECTED_IMMERSIVE_COUNT;
if(immersiveCount!==undefined){
  const expected=Number(immersiveCount);
  assert.equal(report.design,'immersive-arcade-bezel-v1');
  assert.equal(report.scopeCount,449);
  const compact=report.purpose==='compact-serving-copy-review-only';
  if(compact){
    assert.equal(expected,448);
    assert.equal(report.entryCount,448);
    assert.equal(report.ownerVisualApproval,false);
    assert.equal(report.sourceDesignsApproved,true);
    assert.deepEqual(report.excluded,['face-off']);
    assert.ok(rows.every(r=>r.approved===false&&r.runtimeApproved===false));
    assert.ok(rows.every(r=>r.bytes<=report.perArtworkLimit));
    assert.equal(rows.reduce((sum,r)=>sum+r.bytes,0),report.compactBytes);
    assert.ok(report.compactBytes<=29_500_000);
  }else{
    assert.ok(Number.isInteger(expected)&&expected>0&&expected<=446);
  }
  assert.equal(rows.length,expected,'Pinned immersive render scope changed');
  assert.deepEqual(report.failures,[]);
}else{
  assert.equal(rows.length,449,'Reconcile changed linked-title baseline before qualification');
}
assert.equal(new Set(rows.map(r=>r.slug)).size,rows.length);
assert.equal(new Set(rows.map(r=>r.candidateSHA256)).size,rows.length);
const assets=new Map();
for(const row of rows){
  assert.match(row.slug,/^[a-z0-9][a-z0-9-]{0,100}$/);
  assert.match(row.candidateSHA256,/^[a-f0-9]{64}$/);
  assert.ok(Number.isSafeInteger(row.bytes)&&row.bytes>0&&row.bytes<=1024*1024);
  assert.equal(row.candidate,`images/${row.slug}/overlay.webp`);
  const file=path.join(batch,row.candidate);
  assert.ok(fs.lstatSync(file).isFile());
  assets.set(`/resources/images/emulator-cabinets/${row.slug}/overlay.webp`,file);
}
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,
  args:['--no-sandbox','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  page.setDefaultTimeout(120000);
  await observeCsp(page);
  const requests=new Map();
  const unexpected=[];
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin!=='http://127.0.0.1:8767'){unexpected.push(u.href);return route.abort();}
    if(u.pathname==='/emulator/c64/')return route.fulfill({headers:documentHeaders,contentType:'text/html',body:'<!doctype html><title>Candidate browser qualification</title>'});
    if(assets.has(u.pathname)){
      requests.set(u.pathname,(requests.get(u.pathname)??0)+1);
      return route.fulfill({contentType:'image/webp',body:fs.readFileSync(assets.get(u.pathname)),headers:{'cross-origin-resource-policy':'same-origin'}});
    }
    unexpected.push(u.href);return route.abort();
  });
  await page.goto('http://127.0.0.1:8767/emulator/c64/');
  // Bounded batches avoid retaining hundreds of decoded full-resolution images.
  let passed=0;
  for(let start=0;start<rows.length;start+=24){
    const subset=rows.slice(start,start+24).map(({slug,bytes,candidateSHA256})=>({slug,bytes,candidateSHA256}));
    const qualified=await page.evaluate(async rows=>{
      const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=900;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const result=[];
      for(const row of rows){
        const check=(ok,why)=>{if(!ok)throw Error(row.slug+': '+why);};
        const response=await fetch('/resources/images/emulator-cabinets/'+row.slug+'/overlay.webp',{cache:'no-cache',credentials:'same-origin'});
        check(response.ok,'image delivery');
        const raw=await response.arrayBuffer();
        check(raw.byteLength===row.bytes,'byte count');
        const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('');
        check(sha===row.candidateSHA256,'browser SHA-256');
        const url=URL.createObjectURL(new Blob([raw],{type:'image/webp'}));
        try{
          const img=new Image();img.src=url;await img.decode();
          check(img.naturalWidth===1600&&img.naturalHeight===900,'decoded dimensions');
          ctx.clearRect(0,0,1600,900);ctx.drawImage(img,0,0);
          const aperture=ctx.getImageData(384,138,832,624).data;
          for(let i=0;i<aperture.length;i+=4){
            if(aperture[i]!==0||aperture[i+1]!==0||aperture[i+2]!==0||aperture[i+3]!==255)throw Error(row.slug+': non-opaque-black aperture pixel '+(i/4));
          }
          result.push(row.slug);
        }finally{URL.revokeObjectURL(url);}
      }
      return result;
    },subset);
    assert.deepEqual(qualified,subset.map(r=>r.slug));
    passed+=qualified.length;
    console.log('Chromium verified',passed,'/',rows.length,'candidates');
  }
  await requireNoCspViolations(page);
  assert.deepEqual(unexpected,[]);
  assert.equal(requests.size,rows.length);
  assert.ok([...requests.values()].every(n=>n===1));
  console.log('All '+rows.length+' actual WebPs passed browser SHA-256, decode, opaque black aperture and CSP; one request each.');
}finally{await browser.close();}
