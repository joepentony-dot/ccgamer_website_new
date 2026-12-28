// Art-only preview check. Never route the image to the production cabinet URL.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {documentHeaders,observeCsp,requireNoCspViolations} from './desktop-artwork-browser-csp.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CCG_BROWSER_MODULE);
const dir=process.env.CCG_FACE_OFF_HOLD_DIR;
assert.ok(dir);
const report=JSON.parse(fs.readFileSync(path.join(dir,'artwork-hold-report.json')));
assert.equal(report.status,'artwork-review-only-unbound');
assert.equal(report.productionApproved,false);
assert.equal(report.mediaBindingApproved,false);
assert.equal(report.desktopOnly,true);
assert.equal(report.preview,'review/face-off/cabinet-preview.webp');
assert.equal(report.slug,'face-off');
assert.equal(report.blockedEntryId,'archive-02972');
assert.equal(Object.hasOwn(report,'mediaSHA256'),false);
assert.equal(fs.existsSync(path.join(dir,'candidate-report.json')),false);
assert.equal(fs.existsSync(path.join(dir,'images')),false);
const raw=fs.readFileSync(path.join(dir,report.preview));
assert.ok(raw.length>0&&raw.length<=1024*1024);
assert.equal(raw.length,report.bytes);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  await observeCsp(page);
  const requests=[];
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    requests.push(url.href);
    if(url.origin!=='http://127.0.0.1:8767')return route.abort();
    if(url.pathname==='/emulator/c64/')return route.fulfill({headers:documentHeaders,contentType:'text/html',body:'<!doctype html><title>Artwork hold qualification</title>'});
    if(url.pathname==='/review/face-off/cabinet-preview.webp')return route.fulfill({contentType:'image/webp',body:raw});
    return route.abort();
  });
  await page.goto('http://127.0.0.1:8767/emulator/c64/');
  const result=await page.evaluate(async ()=>{
    const response=await fetch('/review/face-off/cabinet-preview.webp');
    if(!response.ok)throw Error('Missing held art preview');
    const data=await response.arrayBuffer();
    const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
    const url=URL.createObjectURL(new Blob([data],{type:'image/webp'}));
    try{
      const img=new Image();img.src=url;await img.decode();
      const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=900;
      const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
      const pixels=ctx.getImageData(384,138,832,624).data;
      const valid=pixels.every((v,i)=>v===((i%4===3)?255:0));
      return {sha,width:img.naturalWidth,height:img.naturalHeight,valid};
    }finally{URL.revokeObjectURL(url)}
  });
  assert.deepEqual(result,{sha:report.previewSHA256,width:1600,height:900,valid:true});
  await requireNoCspViolations(page);
  assert.deepEqual(requests,['http://127.0.0.1:8767/emulator/c64/','http://127.0.0.1:8767/review/face-off/cabinet-preview.webp']);
  console.log('FaceOff! held artwork: Chromium hash, decode, black aperture, CSP and isolated path passed');
}finally{await browser.close()}
