import test from "node:test";
import assert from "node:assert/strict";
import {createSecretLogoStorage} from "../resources/js/secret-logo-discovery-storage.mjs";
function memory(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};}
test("visits and discovery survive new controller",()=>{const s=memory();const a=createSecretLogoStorage(s);assert.equal(a.recordVisit().visits,1);assert.equal(a.recordAppearance(100).lastShownAt,100);assert.equal(a.recordDiscovery().discovered,true);const b=createSecretLogoStorage(s);assert.equal(b.recordVisit().visits,2);assert.equal(b.read().discovered,true);assert.equal(b.recordAppearance(200),null);});
test("invalid stored data fails closed",()=>{const a=createSecretLogoStorage({getItem:()=>"{",setItem(){throw Error("must not write");}});assert.equal(a.read(),null);assert.equal(a.recordVisit(),null);});
test("unavailable storage fails closed",()=>{const a=createSecretLogoStorage({getItem(){throw Error("blocked");}});assert.equal(a.recordDiscovery(),null);});
test("failed write does not report discovery",()=>{const a=createSecretLogoStorage({getItem:()=>null,setItem(){throw Error("quota");}});assert.equal(a.recordDiscovery(),null);});
test("appearance timestamps cannot move backwards",()=>{const a=createSecretLogoStorage(memory());a.recordAppearance(100);assert.equal(a.recordAppearance(99),null);assert.equal(a.read().lastShownAt,100);});
