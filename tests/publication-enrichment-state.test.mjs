import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {selectPublicationTargets, buildPendingEntries, readPendingReport, writePendingReport, REPORT_PATH, missingCanonical} from '../scripts/publication-enrichment-state.mjs';
const stalag = {slug:'stalag-1', system:'C64'};
const other = {slug:'booty', system:'C64'};
const amiga = {slug:'amiga-test', system:'AMIGA'};
function fixture(t) { const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ccg-publish-')); t.after(()=>fs.rmSync(dir,{recursive:true,force:true})); return dir; }
function page(root,g) { const d=path.join(root,'games',g.slug);fs.mkdirSync(d,{recursive:true});fs.writeFileSync(path.join(d,'index.html'),'fixture'); }
const assess = () => ({issues:[]});
test('stranded intake remains eligible after unrelated main commit', t=>{const root=fixture(t);page(root,other);assert.deepEqual(selectPublicationTargets([stalag,other],[],[],new Set(),root),[stalag]);});
test('pending survives published page and a later unrelated commit',t=>{const root=fixture(t);page(root,stalag);page(root,other);writePendingReport([{key:'c64:stalag-1',reasons:['magazine unresolved']}],root);assert.deepEqual(selectPublicationTargets([stalag,other],[],readPendingReport(root),new Set(),root),[stalag]);});
test('new game, missing canonical, pending and changed selections deduplicate',t=>{const root=fixture(t);assert.deepEqual(selectPublicationTargets([stalag],[stalag],[{key:'c64:stalag-1'}],new Set(['stalag-1']),root),[stalag]);});
test('403/429 and UTA outage preserve honest retry reasons',()=>{const pending=buildPendingEntries([stalag,amiga],assess,{lemonUnavailable:true,utaUnavailable:true,hasReview:()=>false});assert.equal(pending.length,2);assert.equal(pending.find(x=>x.key==='c64:stalag-1').reasons.length,2);assert.equal(pending.find(x=>x.key==='amiga:amiga-test').reasons.length,1);});
test('existing verified review is not erased when Lemon is unavailable',()=>{assert.deepEqual(buildPendingEntries([stalag],assess,{lemonUnavailable:true,hasReview:()=>true}),[]);});
test('unverified UTA candidates remain pending, not published as matches',()=>{assert.deepEqual(buildPendingEntries([stalag],()=>({issues:['UTA candidates require verification']})),[{key:'c64:stalag-1',reasons:['UTA candidates require verification']}]);});
test('resolved pending state clears deterministically; no repeated file churn',t=>{const root=fixture(t);writePendingReport([{key:'c64:stalag-1',reasons:['retry']}],root);writePendingReport(buildPendingEntries([stalag],assess),root);assert.deepEqual(readPendingReport(root),[]);const f=path.join(root,REPORT_PATH);const before=fs.readFileSync(f,'utf8');writePendingReport([],root);assert.equal(fs.readFileSync(f,'utf8'),before);});
test('bad catalogue identity, duplicates, malformed report fail closed',t=>{const root=fixture(t);assert.throws(()=>missingCanonical({slug:'../escape'},root));assert.throws(()=>selectPublicationTargets([stalag,stalag],[],[],new Set(),root),/Duplicate/);writePendingReport([],root);fs.writeFileSync(path.join(root,REPORT_PATH),'{bad json');assert.throws(()=>readPendingReport(root));assert.throws(()=>buildPendingEntries([stalag],()=>null));});
test('removed games do not persist as ghost queue entries',t=>{const root=fixture(t);page(root,other);assert.deepEqual(selectPublicationTargets([other],[],[{key:'c64:stalag-1'}],new Set(),root),[]);});
