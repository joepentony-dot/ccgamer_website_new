import test from "node:test";
import assert from "node:assert/strict";
import {createAchievementQueue,normaliseAchievementNotice} from "../resources/js/achievement-notification-queue.mjs";
const award=(key,source="member")=>({source,key,title:key});
function fixture(){const shown=[],timers=new Map();let next=0,hidden=0;const queue=createAchievementQueue({show:x=>shown.push(x.key),hide:()=>hidden++,schedule:fn=>{timers.set(++next,fn);return next;},cancel:id=>timers.delete(id)});return {queue,shown,timers,hidden:()=>hidden};}
test("invalid payloads rejected",()=>{assert.equal(normaliseAchievementNotice(award("bad key")),null);assert.equal(normaliseAchievementNotice({...award("OK"),rarity:"unknown"}),null);});
test("queue sequences awards and suppresses duplicate source keys",()=>{const f=fixture();assert.equal(f.queue.enqueue(award("ONE")),true);assert.equal(f.queue.enqueue(award("ONE")),false);f.queue.enqueue(award("TWO"));assert.deepEqual(f.shown,["ONE"]);f.queue.dismiss();assert.deepEqual(f.shown,["ONE","TWO"]);});
test("same key from independent source is distinct",()=>{const f=fixture();f.queue.enqueue(award("ONE"));assert.equal(f.queue.enqueue(award("ONE","arena")),true);});
test("reset clears pending awards and deduplication",()=>{const f=fixture();f.queue.enqueue(award("ONE"));f.queue.enqueue(award("TWO"));f.queue.reset();assert.deepEqual(f.shown,["ONE"]);assert.equal(f.timers.size,0);assert.equal(f.queue.enqueue(award("ONE")),true);});
test("dispose clears timer and rejects further awards",()=>{const f=fixture();f.queue.enqueue(award("ONE"));f.queue.dispose();assert.equal(f.timers.size,0);assert.equal(f.queue.enqueue(award("TWO")),false);});
