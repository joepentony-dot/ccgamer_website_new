import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const here=path.dirname(fileURLToPath(import.meta.url));
const gameDir=path.resolve(here,"..");
const read=name=>fs.readFileSync(path.join(gameDir,name),"utf8");

const elf=read("js/v10-14-gilded-elf.js");
const loader=read("js/asset-overrides.js");

assert.match(loader,/v10-14-gilded-elf\.js\?v=\$\{CCG_GILDED_ELF_REV\}/,"Gilded Elf enhancement is cache-busted and loaded");
assert.match(elf,/const SPAWN_CHANCE=\.08;/,"Gilded Elf retains the agreed rare 8% per-floor spawn chance");
assert.match(elf,/const LIFETIME_MS=30000;/,"Gilded Elf escapes after 30 seconds");
assert.match(elf,/const PASSIVE_DROP_MS=3000;/,"Gilded Elf drops gold every three seconds while alive");
assert.match(elf,/const HIT_DROP_COOLDOWN_MS=250;/,"Gilded Elf hit rewards retain anti-multi-projectile spam protection");
assert.match(elf,/const MOVE_MS=450;/,"Gilded Elf grid movement must be exactly twenty percent faster than the former 540ms cadence");
assert.match(elf,/hp:10,maxHp:10,armor:5,maxArmor:5/,"Gilded Elf retains 10 HP and 5 armour");
assert.match(elf,/dropGold\(elf,1,"passive"\)/,"passive flee-time gold drops remain enabled");
assert.match(elf,/dropGold\(elf,1,"hit"\)/,"successful hits continue to release 10 gold");
assert.match(elf,/dropGold\(elf,10,"jackpot"\)/,"defeating the elf still releases the 100-gold jackpot as ten 10-gold coins");
assert.match(elf,/gildedResolved="escaped"/,"timeout resolves as an escape rather than a kill");
assert.match(elf,/currentTwoScreenTiles\(\)/,"elf roaming remains tethered to approximately two screens");
assert.match(elf,/dustAt\(ox,oy,q\.dx,q\.dy,false\)/,"elf movement continues to leave a dust trail");
assert.match(elf,/if\(enemy\?\.gildedElf\)\{gildedHit\(enemy,power,attacker\);return\}/,"Gilded Elf damage remains isolated from ordinary enemy death/reward handling");
assert.match(elf,/if\(item\?\.gildedElfCoin\)/,"Gilded Elf gold pickups continue to feed the score system");
assert.match(elf,/if\(enemy\?\.gildedElf\)return drawGildedElf\(enemy\)/,"Gilded Elf keeps its dedicated visual and countdown renderer");

console.log("V10.14 Gilded Elf regression checks passed");

// Exercise the installed runtime, including the local campaign with no net binding.
import vm from "node:vm";
function fixture(options={}){
  const player={id:"p1",x:3,y:4,health:8},warnings=[];
  const host={enemies:[],items:[],revision:0,floorElapsed:9000,...options.host};
  const world={map:Array.from({length:12},()=>Array(12).fill(0)),rooms:[{id:0,x:0,y:0,w:10,h:10}],...options.world};
  const ctx={window:{},host,world,mode:"playing",playMode:"solo",run:{seed:"ELF-0",floor:1,...options.run},
    startWorld(){},update(){},damageEnemy(){},allPlayers:()=>[player],canvas:{width:640},C:{tile:32},
    performance:{now:()=>1000},p1:player,console:{warn:(...args)=>warnings.push(args)},
    W:{walkable:()=>true,roomAt:()=>0},SYS:{lootForbiddenCells:()=>new Set(["4,4"])},
    r434PlaceGuaranteedLoot(origin,collector,item){assert.equal(collector,player);host.items.push(item);return true}
  };
  if(options.remote){ctx.playMode="online";ctx.net={isHost:false}}
  vm.runInNewContext(elf,ctx);
  ctx.startWorld("ELF-0-F1",false,false,Boolean(options.restore));
  ctx.update(16);
  assert.deepEqual(warnings,[]);
  return {ctx,host,warnings};
}
for(const options of [{restore:true},{remote:true},{run:{daily:true}},{run:{tutorialSandbox:true}},
  {host:{trainingFixture:{}}},{world:{r413Training:true}},{host:{sigilLockdown:true}},
  {host:{arenas:[{triggered:true,cleared:false}]}}]){
  assert.equal(fixture(options).host.enemies.length,0);
}
{
  const {ctx,host,warnings}=fixture();
  assert.equal(host.enemies.length,1);
  const enemy=host.enemies[0];
  assert.ok(enemy.gildedElf);
  assert.notEqual(enemy.x+","+enemy.y,"4,4");
  ctx.mode="paused";ctx.update(3100);
  assert.equal(host.items.length,0);
  ctx.mode="playing";ctx.update(3000);
  assert.equal(host.items.length,1);
  ctx.damageEnemy(enemy,1);ctx.damageEnemy(enemy,30);
  assert.equal(host.items.length,12,"one trail, one accepted hit and ten jackpot coins");
  assert.equal(new Set(host.items.map(i=>i.id)).size,12);
  assert.equal(enemy.gildedResolved,"caught");
  ctx.update(5000);
  assert.equal(host.enemies.length,1);
  assert.deepEqual(warnings,[]);
}
console.log("Local Gilded Elf, protected encounters, training exclusion and reward cadence PASS");
