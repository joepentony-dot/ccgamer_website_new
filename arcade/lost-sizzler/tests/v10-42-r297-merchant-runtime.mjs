import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js"])vm.runInContext(read(n),box);
const PGR=box.window.CCGProgression,C=box.window.CCG_CONFIG,source=read("game-core.js");
const start=source.indexOf('let r297ShopTab="buy"'),end=source.indexOf("function itemInfoDetails(",start);
assert.ok(start>=0&&end>start);
const run={floor:2,gold:50},p1={inventory:[],inventorySlots:5,inventoryCapacityVersion:2,magicSacks:0,mana:10,maxMana:100,armor:0},host={revision:0};
const shop={active:true,title:"TRADER",sold:{}},document={body:{dataset:{}}},S={sfx(){}},UI={},window={};
// Include the same lesson guards called by the actual merchant. A campaign
// shop must not inherit restrictions from a previous tutorial fixture.
const guardStart=source.indexOf("function r492TrainingHudMode("),guardEnd=source.indexOf("function sync(){",guardStart);
const practiceStart=source.indexOf("function r494MerchantPractice("),practiceEnd=source.indexOf("function trainingObjective(",practiceStart);
assert.ok(guardStart>=0&&guardEnd>guardStart&&practiceStart>=0&&practiceEnd>practiceStart);
const code=source.slice(guardStart,guardEnd)+source.slice(practiceStart,practiceEnd)+source.slice(start,end);
const api=new Function("PGR","C","run","p1","host","activeShop","document","S","UI","window","showToast","sync", "let score=12345,mode='shop';"+code+";return {buyShopItem,r297MerchantUsesGold,r297MerchantGoldPrice,getScore:()=>score}")(PGR,C,run,p1,host,shop,document,S,UI,window,()=>{},()=>{});
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++};
ok(api.r297MerchantUsesGold(),"normal merchant Gold");
host.trainingFixture={id:"merchant-basics",shopId:"desk",merchantStage:0};
host.worldRef={r413Training:true};shop.id="desk";
Object.assign(run,{tutorialSandbox:true,trainingChamber:"merchant-basics"});
ok(api.buyShopItem("potion")===false&&run.gold===50&&p1.inventory.length===0,"lesson requires the sale first");
run.tutorialSandbox=false;
ok(host.trainingFixture.merchantStage===0,"a rejected purchase grants no lesson credit");
ok(api.buyShopItem("potion")===true&&run.gold===48&&api.getScore()===12345,"Gold potion purchase");
ok(api.buyShopItem("teleport")===true&&run.gold===45&&PGR.inventoryKindCount(p1,"teleport")===1,"Gold price ladder");
ok(api.buyShopItem("magicSack")===true&&p1.magicSacks===1&&run.gold===35,"Magic Sack purchase");
ok(api.r297MerchantGoldPrice(shop)===4,"sack does not increase supply ladder");
let q=PGR.merchantQuote(p1,0,1);ok(PGR.merchantSell(run,p1,q)?.gold===36&&api.getScore()===12345,"sell and leave Score");
ok(!PGR.merchantSell(run,p1,q),"duplicate sale");
const gold=run.gold;ok(api.buyShopItem("invalid")===false&&run.gold===gold,"unknown item no charge");
p1.mana=p1.maxMana;ok(api.buyShopItem("ammo")===false&&run.gold===gold,"full ammo no charge");
p1.magicSacks=3;ok(api.buyShopItem("magicSack")===false&&run.gold===gold,"sack cap");
run.floor=7;p1.inventory.push({kind:"torch",qty:1});q=PGR.merchantQuote(p1,p1.inventory.length-1,1);ok(PGR.merchantSell(run,p1,q)===null,"protect floor 7 reserve");
document.body.dataset.tutorialActive="true";ok(api.r297MerchantUsesGold(),"tutorial uses Gold");
delete document.body.dataset.tutorialActive;document.body.dataset.specialMode="horde-survivor";ok(api.r297MerchantUsesGold(),"special mode uses Gold");
console.log("R297 merchant runtime purchases PASS",checks);

 // Exercise the actual R1 late wrapper with campaign, Essence and legacy owners.
const late=read("v10-42-r1-stability.js");
const lateStart=late.indexOf("  function legacyScoreShop("),lateEnd=late.indexOf("  function chestLootName(",lateStart);
assert.ok(lateStart>=0&&lateEnd>lateStart);
const lateFactory=new Function("campaign","shop","safeNumber",`
  const activeShop=shop,diagnostics={shopCounterRepairs:0};let renders=0,calls=0,opens=0;
  const r297MerchantUsesGold=()=>campaign;
  let shopScorePrice=()=>0,openShop=()=>{opens++;return true},renderShop=()=>{renders++};
  let buyShopItem=id=>{calls++;if(id==="invalid")return false;if(campaign&&!shop.v142Alchemist&&id!=="magicSack")shop.goldPurchases=(shop.goldPurchases||0)+1;return true};
  ${late.slice(lateStart,lateEnd)}
  return {openShop,buyShopItem,shopScorePrice,getState:()=>({renders,calls,opens,repairs:diagnostics.shopCounterRepairs})};
`);
for(const [campaign,alchemist] of [[true,false],[true,true],[false,false]]){
  const shop={v142Alchemist:alchemist},lateApi=lateFactory(campaign,shop,v=>Number.isFinite(Number(v))?Number(v):0);
  lateApi.openShop(shop,{});
  for(let i=0;i<5;i++)assert.equal(lateApi.buyShopItem(alchemist?"banishment":"ammo"),true);
  assert.equal(lateApi.buyShopItem("invalid"),false);
  assert.equal(shop.scorePurchases,campaign?undefined:5);
  assert.equal(shop.__v142ScorePurchases,campaign?undefined:5);
  assert.equal(shop.goldPurchases,campaign&&!alchemist?5:undefined);
  assert.deepEqual(lateApi.getState(),{renders:campaign?0:5,calls:6,opens:1,repairs:campaign?0:5});
  assert.equal(lateApi.shopScorePrice(shop),campaign?1000:32000);
}
console.log("R297 R1 late shop wrapper: campaign Gold, Essence and legacy Score contracts passed");
