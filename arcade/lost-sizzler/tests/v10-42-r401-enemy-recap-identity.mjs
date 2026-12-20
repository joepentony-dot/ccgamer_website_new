import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=name=>readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const local=read("game-local-runtime.js"),render=read("game-render.js");
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const run={floor:5,enemyDefeats:[]},host={stalker:{}};
const owner=new Function("run","host","C","OVERRIDES","window",cut(local,"function isDeathStalkerEnemy(","function bridgeThiefRecoveryCells(")+"return {identity:enemyDefeatIdentity,record:recordEnemyDefeat}")(run,host,{stalker:{name:"Count Loadula"},logoFallback:""},{},{CCGDungeonEnemyIdentity:{label:e=>"Ordinary "+e.kind}});
const actor={id:"p1",name:"Hero"};
const cases=[
 [{kind:"guardian",guardian:true,championName:"Champion",r114GrotesqueBoss:true,r114BossFloor:5,r114BossName:"The Maw"},"boss:5","The Maw"],
 [{kind:"guardian",championName:"Champion",r114GrotesqueBoss:true,r114BossFloor:10,r114BossName:"Furnace"},"boss:10","Furnace"],
 [{kind:"guardian",r114GrotesqueBoss:true,r114BossFloor:15,r114BossName:"Blood Archivist"},"boss:15","Blood Archivist"],
 [{kind:"knight",r299Role:"shield"},"specialist:knight:shield","Shield Knight"],
 [{kind:"scout",r299Role:"alarm"},"specialist:scout:alarm","Alarm Scout"],
 [{kind:"ranger",r299Role:"skirmisher"},"specialist:ranger:skirmisher","Skirmisher"],
 [{kind:"ghost",r299Role:"wraith"},"specialist:ghost:wraith","Wraith"],
 [{kind:"hexMage"},"specialist:hexMage:base","Hex Mage"],
 [{kind:"berserker"},"specialist:berserker:base","Berserker"],
 [{kind:"bombardier"},"specialist:bombardier:base","Bombardier"],
 [{kind:"knight"},"kind:knight","Ordinary knight"],
 [{kind:"knight",r299Role:"shield",follower:{name:"Named ally"}},"named:Named ally","Named ally"],
 [{kind:"knight",r299Role:"shield",championName:"Elite"},"champion:Elite","Elite"]
];
for(const [enemy,key,name] of cases){const identity=owner.identity(enemy);assert.equal(identity.key,key);assert.equal(identity.name,name);owner.record(enemy,actor)}
run.floor=6;owner.record(cases[3][0],actor);
assert.equal(run.enemyDefeats.length,cases.length);
const shield=run.enemyDefeats.find(e=>e.key==="specialist:knight:shield");assert.equal(shield.count,2);assert.deepEqual(shield.floors,[{floor:5,count:1},{floor:6,count:1}]);assert.equal(shield.killers[0].count,2);
assert.equal(run.enemyDefeats.reduce((sum,e)=>sum+e.count,0),cases.length+1);
const calls=[],bossCell={},enemyCell={};
const preview=new Function("r380BossCanvas","r322EnemyPalettes","r329EnemyArtKind","punyEnemyDirectionRow","r322EnemyCanvas",cut(render,"function enemyCreditPreviewEntity(","function drawCountLoadulaCreditSprite(")+cut(render,"function r399CreditCombatCell(","function r399CreditBackdrop(")+"return {preview:enemyCreditPreviewEntity,cell:r399CreditCombatCell}")((...v)=>{calls.push(v);return bossCell},{shieldKnight:[]},e=>e.r299Role==="shield"&&e.r302ShieldCharges>0?"shieldKnight":e.kind,()=>0,(...v)=>{calls.push(v);return enemyCell});
for(const floor of [5,10,15]){const row=run.enemyDefeats.find(e=>e.key==="boss:"+floor),entity=preview.preview(row);assert.equal(entity.r114BossFloor,floor);assert.equal(preview.cell(entity),bossCell);assert.deepEqual(calls.at(-1),[floor,"idle",0,0])}
assert.equal(preview.cell(preview.preview(shield)),enemyCell);assert.deepEqual(calls.at(-1),["shieldKnight",0,"idle",0]);
assert.equal(preview.cell(preview.preview({key:"kind:knight",kind:"knight"})),null);
assert.equal(preview.cell(preview.preview({key:"named:friend",kind:"knight",named:true,role:"shield"})),null);
console.log("R401 boss and specialist defeat identities, ledger totals and current sprite routes PASS");
