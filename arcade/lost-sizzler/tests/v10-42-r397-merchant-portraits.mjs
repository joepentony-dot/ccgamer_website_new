import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const core=readFileSync(new URL("../js/game-core.js",import.meta.url),"utf8");
const css=readFileSync(new URL("../css/v10-42-r71-equipment-inventory.css",import.meta.url),"utf8");
const owner=core.match(/function r397MerchantPortraitKind\(shop\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(owner,"merchant portrait owner exists");
const kind=runInNewContext(owner+";r397MerchantPortraitKind");
for(const [shop,expected] of [[null,"supply"],[{},"supply"],[{shopType:"entrance"},"supply"],[{shopType:"hidden"},"hidden"],[{shopType:"hidden",v142Alchemist:true},"alchemist"],[{title:"Banishment Alchemist"},"alchemist"]])assert.equal(kind(shop),expected);
const render=core.slice(core.indexOf("function renderShop(){"),core.indexOf("function openShop("));
assert.ok(render.includes("UI.shopTitle.parentElement.dataset.r397Portrait=r397MerchantPortraitKind(activeShop)"),"actual shop owner refreshes role each render");
const assets=[];
for(const role of ["supply","hidden","alchemist"]){
  const match=css.match(new RegExp('data-r397-portrait="'+role+'"\\]\\{--r397-portrait:url\\("data:image/svg\\+xml,([^"]+)"\\)\\}'));
  assert.ok(match,"portrait asset for "+role);
  const art=decodeURIComponent(match[1]);
  assert.ok(art.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"'));
  assert.ok((art.match(/<path /g)||[]).length>=10,"detailed authored artwork");
  assert.ok(art.endsWith("</svg>"));
  assets.push(art);
}
assert.equal(new Set(assets).size,3,"distinct merchant artwork");
assert.ok(css.includes("pointer-events:none;")&&css.includes("padding-inline-start:42px!important"),"decorative compact mobile portrait");
console.log("R397 merchant role portrait routing and original pixel artwork PASS");
