import test from "node:test";
import assert from "node:assert/strict";
import {mobileArenaSummary} from "../js/ccg-c64/artwork/mobile-bezel-scores.mjs";
const rows=[1,2,3,4].map(rank=>({rank,name:"Player "+rank,score:500-rank}));
test("projects only top three and explicit personal values",()=>{
 const result=mobileArenaSummary({status:"ranked",rows},{personal:{best:0,rank:12}});
 assert.deepEqual(result.rows,rows.slice(0,3));
 assert.equal(result.best,0);assert.equal(result.rank,12);
});
test("never infers personal rank or best from public rows",()=>{
 const result=mobileArenaSummary({status:"ranked",rows});
 assert.equal(result.best,null);assert.equal(result.rank,null);
});
test("private board suppresses rows and personal values",()=>{
 assert.deepEqual(mobileArenaSummary({status:"ranked",rows},{privateBoard:true,personal:{best:99,rank:1}}),
 {rows:[],best:null,rank:null,status:"private"});
});
test("invalid values fail closed",()=>{
 const result=mobileArenaSummary({status:"ranked",rows:[{rank:2,name:"A",score:10}]},{personal:{best:-1,rank:0}});
 assert.deepEqual(result,{rows:[],best:null,rank:null,status:"unavailable"});
});
test("empty and unavailable boards remain distinct",()=>{
 assert.equal(mobileArenaSummary({status:"empty",rows:[]}).status,"empty");
 assert.equal(mobileArenaSummary(null).status,"unavailable");
});
