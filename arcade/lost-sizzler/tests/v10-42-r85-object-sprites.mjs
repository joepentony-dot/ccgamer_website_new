import fs from "node:fs";

const root=new URL("../",import.meta.url);
const overrides=fs.readFileSync(new URL("js/asset-overrides.js",root),"utf8");
const render=fs.readFileSync(new URL("js/game-render.js",root),"utf8");

function assert(condition,message){if(!condition)throw new Error(message)}

const assets=[
  "pickup-ammo.svg","pickup-gold.svg","pickup-armour.svg","pickup-firearm-upgrade.svg",
  "pickup-health.svg","pickup-xp.svg","prop-crate.svg","prop-barrel.svg","prop-bookcase.svg","prop-console.svg"
];
for(const name of assets){
  const url=new URL(`assets/pixel/visual-overhaul/r85/${name}`,root);
  assert(fs.existsSync(url),`Missing R85 authored sprite: ${name}`);
  const svg=fs.readFileSync(url,"utf8");
  assert(svg.includes('shape-rendering="crispEdges"'),`R85 sprite must preserve pixel edges: ${name}`);
}

for(const [kind,file] of Object.entries({
  health:"pickup-health.svg",ammo:"pickup-ammo.svg",potion:"pickup-health.svg",
  credits:"pickup-gold.svg",xpOrb:"pickup-xp.svg",armour:"pickup-armour.svg",weapon:"pickup-firearm-upgrade.svg"
})){
  assert(overrides.includes(`${kind}:"assets/pixel/visual-overhaul/r85/${file}"`),`Pickup override missing for ${kind}`);
}


// R134 improves the semantically incorrect R85 ammo-as-mana icon only.
// All original R85 assets remain bundled; the replacement must be a
// separately licensed, fingerprint-pinned, 32x32 commercial-free sprite.
const manaPath="assets/pixel/user-r134/indie-vova-mana.png";
const manaRecord=JSON.parse(fs.readFileSync(new URL("assets/asset-manifest.json",root),"utf8")).images?.visualOverhaul?.r134FreeCommercial;
assert(manaRecord?.creator==="Indie_Vova (Vladimir Ivanov)","Mana icon must identify the free-commercial creator");
assert(manaRecord?.activeManaPickup===manaPath&&manaRecord?.license?.includes("not CC0"),"Mana override must retain commercial free-edition licence");
assert(overrides.includes(`mana:"${manaPath}"`),"Mana must have only the approved non-ammunition R134 art");
const manaBytes=fs.readFileSync(new URL(manaPath,root));
assert(manaBytes.readUInt32BE(16)===32&&manaBytes.readUInt32BE(20)===32,"Mana icon must remain a 32x32 pixel sprite");
assert(manaRecord.activePNGSHA256==="2e41a3939fcb5e1a6a560962b8875be85c023fb418f44345302494ac5f8f741e","Mana icon must preserve original audited fingerprint");

// R455 retires computer furniture from active rendering. Keep legacy asset
// provenance, but render old save types as medieval furniture without
// mutating the original record or reintroducing computer artwork.
for(const key of ["propCrate","propBarrel","propBookcase","propPillar"]){
  assert(render.includes(`${key}:make(selected("${key}"`),`Renderer asset missing: ${key}`);
}
assert(!render.includes('propConsole:make(')&&overrides.includes("propConsole:null"),"retired computer-console artwork must not be loaded");
const ownerStart=render.indexOf("function r455RpgFurnitureType("),ownerEnd=render.indexOf("function drawFurniture()",ownerStart);
const normalizeStart=render.indexOf("    const type=r455RpgFurnitureType(original.type)",ownerEnd);
const normalizeEnd=render.indexOf("\n",normalizeStart);
const artStart=render.indexOf("    const propArt=",ownerEnd),artEnd=render.indexOf(";",artStart)+1;
assert(ownerStart>=0&&ownerEnd>ownerStart&&normalizeStart>ownerEnd&&normalizeEnd>normalizeStart&&artStart>normalizeEnd&&artEnd>artStart,"actual legacy mapping and furniture art owner must exist");
const sprites={propCrate:{id:"crate"},propBarrel:{id:"barrel"},propBookcase:{id:"bookcase"},propPillar:{id:"pillar"}};
const resolve=new Function("original","lostSizzlerPixelAssets",render.slice(ownerStart,ownerEnd)+render.slice(normalizeStart,normalizeEnd)+"\n"+render.slice(artStart,artEnd)+"\nreturn {d,propArt};");
for(const [raw,expected,art] of [
  ["crate","crate","crate"],["barrel","barrel","barrel"],["bookcase","bookcase","bookcase"],
  ["shelf","shelf","bookcase"],["pillar","pillar","pillar"],["readingDesk","readingDesk",null],
  ["terminal","readingDesk",null],["console","bookcase","bookcase"],["oven","barrel","barrel"],
  ["reactor","obelisk",null],["coil","pedestal",null],["speaker","bookcase","bookcase"],
  ["driveBench","bench",null],["tapeStack","shelf","bookcase"],["slotRack","rack",null]
]){
  const original=Object.freeze({type:raw,id:"legacy-1",x:4,y:5,hp:3,blocking:true});
  const {d,propArt}=resolve(original,sprites);
  assert(d.type===expected,`${raw}: must render as ${expected}`);
  assert(propArt===(art?sprites["prop"+art[0].toUpperCase()+art.slice(1)]:null),`${raw}: correct retained asset or native medieval fallback`);
  assert(original.type===raw&&d.id===original.id&&d.x===original.x&&d.y===original.y&&d.hp===original.hp&&d.blocking===original.blocking,`${raw}: presentation must preserve saved physical ownership`);
}

console.log("R85 authored object/pickup sprite contracts passed.");
