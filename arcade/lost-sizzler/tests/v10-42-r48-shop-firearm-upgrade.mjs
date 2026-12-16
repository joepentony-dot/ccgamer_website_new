import assert from "node:assert/strict";
import fs from "node:fs";

const root=new URL("../",import.meta.url);
const src=fs.readFileSync(new URL("js/v10-42-r48-shop-firearm-upgrade.js",root),"utf8");
const bootstrap=fs.readFileSync(new URL("js/v10-42-bootstrap.js",root),"utf8");
const html=fs.readFileSync(new URL("index.html",root),"utf8");
const version=JSON.parse(fs.readFileSync(new URL("version.json",root),"utf8"));

assert.match(version.build,/^V10\.42 r\d+$/,"feature contract requires the current V10.42 release family");
assert.match(version.cacheToken,/^\d{8}r\d+$/,"feature contract requires a valid current release cache token");
assert.match(src,/BASE_UPGRADE_PRICE=2500/);
assert.match(src,/UPGRADE_PRICE_STEP=1250/);
assert.match(src,/GOLD_SCORE_COIN_VALUE=125/);
assert.match(src,/tier>=cap/);
assert.match(src,/String\(id\)==="weapon"/);
assert.match(src,/evolution\.stageWeapon\(offer\.nextTier\)/);
assert.match(src,/shop\.weaponUpgradePurchases/);
assert.doesNotMatch(src,/generateWeapon\(/);
assert.doesNotMatch(src,/S\.sfx\(["']pickup["']\)/);
assert.match(src,/if\(useGold\)run\.gold=beforeGold-cost;else score=beforeScore-cost/);
const testPurchase=new Function("source",`
  let score=10000,run={floor:3,gold:20},p1={weaponEvolutionTier:1},activeShop={id:"merchant"},host={revision:0};
  let gold=true,fail="",window={CCGLostSizzlerV142R47FirearmEvolution:{deriveTier:p=>p.weaponEvolutionTier,capForFloor:()=>4,stageWeapon:t=>{if(fail==="stage")throw Error("stage");return t}}};
  const document={body:{dataset:{}},querySelector:()=>null},addEventListener=()=>{},queueMicrotask=()=>{};
  const PGR={merchantGoldBalance:r=>r.gold},r297MerchantUsesGold=()=>gold,r297NormalMerchant=()=>true,r297MerchantGoldPrice=()=>5;
  const equipWeapon=(p,t)=>{if(fail==="equip")throw Error("equip");if(fail!=="no-tier")p.weaponEvolutionTier=t},showToast=()=>{};
  eval(source);
  return {buy:window.CCGLostSizzlerV142R48ShopFirearmUpgrade.purchaseUpgrade,state:()=>[score,run.gold,p1.weaponEvolutionTier,activeShop.weaponUpgradePurchases||0],configure:(g,f)=>{gold=g;fail=f}}
`);
for(const gold of [true,false]){
  const initial=[10000,20,1,0];
  for(const failure of ["stage","equip","no-tier"]){
    const fixture=testPurchase(src);fixture.configure(gold,failure);
    if(failure==="no-tier")assert.equal(fixture.buy(),false);else assert.throws(fixture.buy);
    assert.deepEqual(fixture.state(),initial,"failed upgrade refunds selected currency");
  }
  const fixture=testPurchase(src);fixture.configure(gold,"");assert.equal(fixture.buy(),true);
  assert.deepEqual(fixture.state(),gold?[10000,15,2,1]:[6250,20,2,1],"only selected currency pays for one tier");
}
assert.doesNotMatch(src,/scorePurchases\s*=/);
assert.match(src,/DESCEND TO UPGRADE/);
assert.match(html,/Firearm Upgrade/);
assert.doesNotMatch(html,/Weapon Cache/);
const evolution=bootstrap.indexOf('v10-42-r47-firearm-evolution.js');
const shop=bootstrap.indexOf('v10-42-r48-shop-firearm-upgrade.js');
assert.ok(evolution>=0&&shop>evolution);
console.log("Dungeon Carnage R54 retained shop firearm upgrade contract passed.");
