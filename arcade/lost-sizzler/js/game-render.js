const lostSizzlerPixelAssets=(()=>{
  const cache=String(document.querySelector('meta[name="ccg-lost-sizzler-cache"]')?.content||"latest").trim();
  const visualOverrides=window.CCG_ASSET_OVERRIDES?.images?.visuals||{};
  const selected=(key,fallback="")=>String(visualOverrides[key]||fallback||"").trim();
  const make=path=>{
    if(!path||typeof Image!=="function")return null;
    const image=new Image();image.decoding="async";
    try{image.fetchPriority="high"}catch(_){}
    const packageRoot=window.CCGDungeonCarnageItchPackage===true?"":"/arcade/lost-sizzler/";
    image.src=`${packageRoot}${path}?v=${encodeURIComponent(cache)}`;
    return image
  };
  let deepFloorAtlas=null,landmarkAtlas=null,deepMasonryAtlas=null,deepFurnitureAtlas=null;
  return{
    // Keep established V10.34/V10.35 requests explicit so existing release
    // contracts and preload/cache ownership remain authoritative fallbacks.
    explorer:make("assets/pixel/explorer-sheet-v10-34.png"),
    chests:make("assets/pixel/chest-sheet-v10-34.png"),
    playerReplacement:make(selected("playerSheet")),
    enemyWarrior:make(selected("enemyWarriorSheet","assets/pixel/visual-overhaul/shade-puny-enemies/warrior-red.png")),
    enemySoldier:make(selected("enemySoldierSheet","assets/pixel/visual-overhaul/shade-puny-enemies/soldier-red.png")),
    enemyArcher:make(selected("enemyArcherSheet","assets/pixel/visual-overhaul/shade-puny-enemies/archer-green.png")),
    enemyMage:make(selected("enemyMageSheet","assets/pixel/visual-overhaul/shade-puny-enemies/mage-red.png")),
    enemyOrcGrunt:make("assets/pixel/visual-overhaul/shade-puny-enemies/orc-grunt.png"),
    enemyOrcPeon:make("assets/pixel/visual-overhaul/shade-puny-enemies/orc-peon-red.png"),
    enemyCreatureAtlas:make("assets/pixel/enemy-atlas-horde-v10-35.png"),
    npcArtistR286:make("assets/pixel/visual-overhaul/0x72/npc-original-v1.7.png"),
    chestReplacement:make(selected("chestSheet")),
    chestFrames:[
      make(selected("chestFrame0","assets/pixel/visual-overhaul/0x72/chest-full-f0.png")),
      make(selected("chestFrame1","assets/pixel/visual-overhaul/0x72/chest-full-f1.png")),
      make(selected("chestFrame2","assets/pixel/visual-overhaul/0x72/chest-full-f2.png"))
    ],
    spikeTrapFrames:[
      make(selected("spikeTrapFrame0","assets/pixel/visual-overhaul/0x72/spikes-f0.png")),
      make(selected("spikeTrapFrame1","assets/pixel/visual-overhaul/0x72/spikes-f1.png")),
      make(selected("spikeTrapFrame2","assets/pixel/visual-overhaul/0x72/spikes-f2.png")),
      make(selected("spikeTrapFrame3","assets/pixel/visual-overhaul/0x72/spikes-f3.png"))
    ],
    fireplaceFrames:[
      make(selected("fireplaceFrame0")),
      make(selected("fireplaceFrame1")),
      make(selected("fireplaceFrame2")),
      make(selected("fireplaceFrame3")),
      make(selected("fireplaceFrame4"))
    ],
    torchSconceFrames:[
      make(selected("torchSconceFrame0")),
      make(selected("torchSconceFrame1")),
      make(selected("torchSconceFrame2")),
      make(selected("torchSconceFrame3"))
    ],
    creditCoinFrames:[
      make(selected("creditCoinFrame0")),
      make(selected("creditCoinFrame1")),
      make(selected("creditCoinFrame2")),
      make(selected("creditCoinFrame3"))
    ],
    enemyAtlasA:make("assets/pixel/enemy-atlas-standard-a-v10-35.png"),
    enemyAtlasB:make("assets/pixel/enemy-atlas-standard-b-v10-35.png"),
    environmentAtlas:make("assets/pixel/environment-atlas-v10-35.png"),
    enemyAtlasAReplacement:make(selected("enemyAtlasA")),
    enemyAtlasBReplacement:make(selected("enemyAtlasB")),
    environmentAtlasReplacement:make(selected("environmentAtlas")),
    switches:make(selected("switchSheet","assets/pixel/visual-overhaul/0x72/lever-left.png")),
    secretSwitches:make(selected("switchSecretSheet","assets/pixel/visual-overhaul/0x72/lever-right.png")),
    switchButtonUp:make(selected("switchButtonUp","assets/pixel/visual-overhaul/0x72/button-blue-up.png")),
    switchButtonDown:make(selected("switchButtonDown","assets/pixel/visual-overhaul/0x72/button-blue-down.png")),
    sigils:make(selected("sigilSheet","assets/pixel/visual-overhaul/cc0-portal/portal-sheet.png")),
    environmentTiles:make(selected("environmentTileset")),
    carpetR245:make("assets/pixel/visual-overhaul/dawnlike/carpet-r245.png"),
    masonryR246:make("assets/pixel/visual-overhaul/dawnlike/masonry-r246.png"),
    fixturesR269:make("assets/pixel/visual-overhaul/dawnlike/fixtures-r269.png"),
    sceneryR286:Object.fromEntries(["pot","ornate-pot","shards-a","shards-b","closed-barrel","broken-barrel"].map(name=>[name,make(`assets/pixel/visual-overhaul/dawnlike/scenery-r286/${name}.png`)])),
    monumentsR241:make("assets/pixel/visual-overhaul/pixel-boy/statues-r241.png"),
    chestEmptyFrames:[0,1,2].map(i=>make(`assets/pixel/visual-overhaul/0x72/chest-empty-f${i}.png`)),
    boulderR242:make("assets/pixel/visual-overhaul/pixel-boy/boulder-r242.png"),
    hazardsR248:make("assets/pixel/visual-overhaul/dawnlike/hazards-r248.png"),
    hazardCrossbowR286:make("assets/pixel/visual-overhaul/dawnlike/hardware-r286/crossbow.png"),
    hazardSpikesR286:make("assets/pixel/visual-overhaul/dawnlike/hardware-r286/spikes.png"),
    emberBedsR286:[0,1].map(i=>make(`assets/pixel/visual-overhaul/dawnlike/hardware-r286/ember-bed-${i}.png`)),
    premiumThresholdFurniture:make("assets/pixel/visual-overhaul/r204/threshold-furniture.svg"),
    premiumThresholdMasonry:make("assets/pixel/visual-overhaul/r202/threshold-masonry.svg"),
    premiumBiomeFloorsR205:make("assets/pixel/visual-overhaul/r205/ironforge-keep-vault-catacomb-floors.svg"),
    get premiumBiomeFloorsR207(){return deepFloorAtlas||(deepFloorAtlas=make("assets/pixel/visual-overhaul/r207/deep-campaign-floors.svg"))},
    get premiumLandmarksR208(){return landmarkAtlas||(landmarkAtlas=make("assets/pixel/visual-overhaul/r208/dungeon-landmarks.svg"))},
    get premiumBiomeMasonryR209(){return deepMasonryAtlas||(deepMasonryAtlas=make("assets/pixel/visual-overhaul/r209/campaign-masonry.svg"))},
    get premiumBiomeFurnitureR210(){return deepFurnitureAtlas||(deepFurnitureAtlas=make("assets/pixel/visual-overhaul/r210/campaign-furniture.svg"))},
    premiumThresholdFlagstones:make("assets/pixel/visual-overhaul/r201/threshold-flagstones.svg"),
    floorTiles:[
      make(selected("floorTile1","assets/pixel/visual-overhaul/0x72/floor-1.png")),
      make(selected("floorTile2","assets/pixel/visual-overhaul/0x72/floor-2.png")),
      make(selected("floorTile3","assets/pixel/visual-overhaul/0x72/floor-3.png")),
      make(selected("floorTile4","assets/pixel/visual-overhaul/0x72/floor-4.png")),
      make(selected("floorTile5","assets/pixel/visual-overhaul/0x72/floor-5.png")),
      make(selected("floorTile6","assets/pixel/visual-overhaul/0x72/floor-6.png")),
      make(selected("floorTile7","assets/pixel/visual-overhaul/0x72/floor-7.png")),
      make(selected("floorTile8","assets/pixel/visual-overhaul/0x72/floor-8.png"))
    ],
    wallTiles:{
      mid:make(selected("wallTileMid","assets/pixel/visual-overhaul/0x72/wall-mid.png")),
      hole1:make(selected("wallTileHole1","assets/pixel/visual-overhaul/0x72/wall-hole-1.png")),
      hole2:make(selected("wallTileHole2","assets/pixel/visual-overhaul/0x72/wall-hole-2.png"))
    },
    doorLeafClosed:make(selected("doorLeafClosed","assets/pixel/visual-overhaul/0x72/door-leaf-closed.png")),
    doorLeafOpen:make(selected("doorLeafOpen","assets/pixel/visual-overhaul/0x72/door-leaf-open.png")),
    doorFrameLeft:make(selected("doorFrameLeft","assets/pixel/visual-overhaul/0x72/door-frame-left.png")),
    doorFrameRight:make(selected("doorFrameRight","assets/pixel/visual-overhaul/0x72/door-frame-right.png")),
    doorFrameTop:make(selected("doorFrameTop","assets/pixel/visual-overhaul/0x72/door-frame-top.png")),
    bladeHazard:make(selected("bladeHazard","assets/pixel/visual-overhaul/0x72/blade-saw.png")),
    hazardHole:make(selected("hazardHole","assets/pixel/visual-overhaul/0x72/hole.png")),
    propCrate:make(selected("propCrate","assets/pixel/visual-overhaul/r85/prop-crate.svg")),
    propBarrel:make(selected("propBarrel","assets/pixel/visual-overhaul/r85/prop-barrel.svg")),
    propBookcase:make(selected("propBookcase","assets/pixel/visual-overhaul/r85/prop-bookcase.svg")),
    propPillar:make(selected("propPillar"))
  }
})();
const chestRenderDiagnostics=window.__CCG_CHEST_RENDER_DIAGNOSTICS__=window.__CCG_CHEST_RENDER_DIAGNOSTICS__||{assetFrames:0,richFallbackFrames:0,lastMode:"",lastAt:0};
const doorRenderDiagnostics=window.__CCG_DOOR_RENDER_DIAGNOSTICS__=window.__CCG_DOOR_RENDER_DIAGNOSTICS__||{assetFrames:0,fallbackFrames:0,lastMode:"",lastOrientation:"",lastState:"",lastAt:0};
const switchRenderDiagnostics=window.__CCG_SWITCH_RENDER_DIAGNOSTICS__=window.__CCG_SWITCH_RENDER_DIAGNOSTICS__||{assetFrames:0,fallbackFrames:0,lastMode:"",lastState:"",lastSecret:false,lastAt:0};
const dungeonRenderPerformance=window.__CCG_DUNGEON_RENDER_PERFORMANCE__=window.__CCG_DUNGEON_RENDER_PERFORMANCE__||{
  quality:"rich",avgFrameMs:16.7,lastFrameAt:0,frames:0,severeFrames:0,recoveryFrames:0,
  fastTileFrames:0,reducedFxFrames:0,richFrames:0,qualityChanges:0,lastQualityChangeAt:0
};
function sampleDungeonRenderPerformance(timestamp){
  const tick=Number(timestamp)||performance.now();
  if(dungeonRenderPerformance.lastFrameAt>0){
    const delta=Math.max(1,Math.min(250,tick-dungeonRenderPerformance.lastFrameAt));
    dungeonRenderPerformance.avgFrameMs=dungeonRenderPerformance.frames>1
      ? dungeonRenderPerformance.avgFrameMs*.90+delta*.10
      : delta;
    const avg=dungeonRenderPerformance.avgFrameMs,current=dungeonRenderPerformance.quality;
    let next=current;
    if(avg>=42){
      dungeonRenderPerformance.severeFrames++;
      dungeonRenderPerformance.recoveryFrames=0;
      if(dungeonRenderPerformance.severeFrames>=3)next="severe";
    }else if(avg>=26){
      dungeonRenderPerformance.severeFrames=0;
      dungeonRenderPerformance.recoveryFrames=0;
      if(current==="rich")next="reduced";
    }else{
      dungeonRenderPerformance.severeFrames=0;
      dungeonRenderPerformance.recoveryFrames++;
      if(current==="severe"&&avg<24&&dungeonRenderPerformance.recoveryFrames>=90)next="reduced";
      else if(current==="reduced"&&avg<19&&dungeonRenderPerformance.recoveryFrames>=240)next="rich";
    }
    if(next!==current){
      dungeonRenderPerformance.quality=next;
      dungeonRenderPerformance.qualityChanges++;
      dungeonRenderPerformance.lastQualityChangeAt=tick;
      dungeonRenderPerformance.recoveryFrames=0;
      try{document.body.dataset.dungeonRenderQuality=next}catch(_){}
    }
  }
  dungeonRenderPerformance.lastFrameAt=tick;
  dungeonRenderPerformance.frames++;
  return dungeonRenderPerformance.quality
}
function dungeonRenderQuality(){return dungeonRenderPerformance.quality||"rich"}
function dungeonRenderSevere(){return dungeonRenderQuality()==="severe"}
function dungeonRenderRichFx(){return dungeonRenderQuality()==="rich"}
// Respect the OS reduced-motion preference independently of graphics quality.
// Keep the MediaQueryList live: changing accessibility settings needs no reload.
const dungeonMotionQuery=typeof window.matchMedia==="function"?window.matchMedia("(prefers-reduced-motion: reduce)"):null;
function dungeonReducedMotion(){return dungeonMotionQuery?.matches===true}
window.CCGLostSizzlerV142R70RenderPerformance={
  sampleFrame:sampleDungeonRenderPerformance,
  quality:dungeonRenderQuality,
  reducedMotion:dungeonReducedMotion,
  get state(){return dungeonRenderPerformance}
};
function cameraClampFor(targetX,targetY,v){
  return{
    x:Math.max(0,Math.min(C.worldWidth*C.tile-v.w,targetX*C.tile+C.tile/2-v.w/2)),
    y:Math.max(0,Math.min(C.worldHeight*C.tile-v.h,targetY*C.tile+C.tile/2-v.h/2))
  }
}
function memoryPuzzleOverviewTarget(mem,p,v){
  const points=[...(mem?.tiles||[]),mem?.activator].filter(Boolean);if(!points.length)return{x:p.rx,y:p.ry,followPlayer:true};
  const minX=Math.min(...points.map(q=>q.x)),maxX=Math.max(...points.map(q=>q.x)),minY=Math.min(...points.map(q=>q.y)),maxY=Math.max(...points.map(q=>q.y)),overview={x:(minX+maxX)/2,y:(minY+maxY)/2};
  const framed=cameraClampFor(overview.x,overview.y,v),screenX=Number(p.rx)*C.tile+C.tile/2-framed.x,screenY=Number(p.ry)*C.tile+C.tile/2-framed.y;
  // The training rune sits ten tiles from pad 1. Following the player
  // at the rune pans the first two flashes off narrow canvases. Reserve
  // a full tile around the player while the entire board fits on screen.
  if(mem.id==="training-memory-puzzle"&&
     screenX>=C.tile&&screenX<=v.w-C.tile&&screenY>=C.tile&&screenY<=v.h-C.tile&&
     minX*C.tile>=framed.x&&(maxX+1)*C.tile<=framed.x+v.w&&
     minY*C.tile>=framed.y&&(maxY+1)*C.tile<=framed.y+v.h){
    return {...overview,followPlayer:false};
  }
  const marginX=Math.min(v.w*.22,C.tile*4),marginY=Math.min(v.h*.22,C.tile*3.5),visible=screenX>=marginX&&screenX<=v.w-marginX&&screenY>=marginY&&screenY<=v.h-marginY;
  return visible?{...overview,followPlayer:false}:{x:p.rx,y:p.ry,followPlayer:true}
}
function camFor(p,v){
  let c=cameras.get(p.id)||{x:0,y:0},targetX=p.rx,targetY=p.ry;const roomId=W.roomAt(world,p.x,p.y),room=world.rooms?.[roomId],mem=host.memoryPuzzle;
  if(mem&&!mem.solved&&roomId===mem.roomId){const target=memoryPuzzleOverviewTarget(mem,p,v);targetX=target.x;targetY=target.y}
  else if(document.fullscreenElement&&room){const roomPixelW=(room.w+2)*C.tile,roomPixelH=(room.h+2)*C.tile;if(roomPixelW<=v.w&&roomPixelH<=v.h){targetX=room.x+room.w/2;targetY=room.y+room.h/2}}
  const next=cameraClampFor(targetX,targetY,v);c.x=next.x;c.y=next.y;cameras.set(p.id,c);return c
}
function ws(x,y){return{x:view.x+x*C.tile-cam.x+renderShake.x,y:view.y+y*C.tile-cam.y+renderShake.y}}
function tileInRenderView(x,y,pad=2){
  const margin=Math.max(0,Number(pad)||0)*C.tile,sx=Number(x||0)*C.tile-cam.x,sy=Number(y||0)*C.tile-cam.y;
  return sx>=-margin&&sy>=-margin&&sx<=view.w+margin&&sy<=view.h+margin
}
function tileHash(x,y,salt=0){let h=Math.imul(x+17,73856093)^Math.imul(y+31,19349663)^Math.imul(salt+7,83492791);h^=h>>>13;h=Math.imul(h,1274126177);return(h^(h>>>16))>>>0}
// Floor 1 pilot: exposed stone faces belong to presentation, never geometry.
// Factor all edge combinations and three seeds into one atlas per material.
// The 22 canonical materials fit regardless of viewport or camera position.
const dungeonStoneReliefCache=new Map();
const DUNGEON_STONE_ATLAS_LIMIT=32,DUNGEON_STONE_PIXEL_BUDGET=4*1024*1024;
const DUNGEON_STONE_EDGE_MASKS=Object.freeze([4,1,8,2]);
let dungeonStoneReliefWorld=null,dungeonStoneReliefTile=0,dungeonStoneReliefBytes=0,dungeonStoneReliefUnavailable=false;
function retireDungeonStoneReliefWorld(){
  if(world!==dungeonStoneReliefWorld||C.tile!==dungeonStoneReliefTile){
    for(const atlas of dungeonStoneReliefCache.values()){atlas.width=0;atlas.height=0}
    dungeonStoneReliefCache.clear();dungeonStoneReliefWorld=world;dungeonStoneReliefTile=C.tile;
    dungeonStoneReliefBytes=0;dungeonStoneReliefUnavailable=false;
  }
}
// Later campaign rooms share the established bounded stone-face raster.
function r286ReliefRoom(x,y){
  if(world.map?.[y]?.[x]!==1||typeof W.roomAt!=="function")return null;
  let owner=-1,room=null;
  for(const [dx,dy] of [[0,1],[0,-1],[-1,0],[1,0]]){
    const xx=x+dx,yy=y+dy;if(world.map?.[yy]?.[xx]!==0)continue;
    const id=W.roomAt(world,xx,yy),candidate=world.rooms?.[id];
    if(!candidate||candidate.sanctuary||candidate.traderRoom||candidate.sigilRoom||candidate.voidRoom||candidate.grandHall)return null;
    if(room&&owner!==id)return null;
    owner=id;room=candidate;
  }
  return room;
}
function drawDungeonStoneRelief(s,x,y,h){
  retireDungeonStoneReliefWorld();
  const floor=Number(run?.floor||1);
  if(!Number.isInteger(floor)||floor<1||floor>15)return false;
  // On later floors, only exposed masonry owned by one ordinary room
  // receives the original architectural relief. Shared walls, corridors
  // and authored special chambers retain their existing material.
  if(floor>1&&!r286ReliefRoom(x,y))return false;
  const north=world.map[y-1]?.[x]===0,east=world.map[y]?.[x+1]===0,
    south=world.map[y+1]?.[x]===0,west=world.map[y]?.[x-1]===0,
    mask=(north?1:0)|(east?2:0)|(south?4:0)|(west?8:0);
  if(!mask)return false;
  // Borrow the adjoining room's material instead of the wall's corridor default.
  const th=W.themeAt(world,x+(south?0:west?-1:east?1:0),y+(south?1:west||east?0:-1)),
    tile=C.tile,key=`${tile}:${th.wall}:${th.hi}`;
  let stone=dungeonStoneReliefCache.get(key);
  if(!stone){
    // Admit bounded world resources without evicting this frame's working set.
    // Future/custom palettes beyond the budget retain authored wall fallback;
    // they must not allocate and evict atlases again on every frame.
    const bytes=tile*tile*4*3*4;
    if(dungeonStoneReliefUnavailable||dungeonStoneReliefCache.size>=DUNGEON_STONE_ATLAS_LIMIT||
      dungeonStoneReliefBytes+bytes>DUNGEON_STONE_PIXEL_BUDGET)return false;
    try{
      stone=document.createElement("canvas");stone.width=tile*4;stone.height=tile*3;
      const g=stone.getContext("2d");if(!g){dungeonStoneReliefUnavailable=true;return false}
      g.imageSmoothingEnabled=false;
      let variant=0;
      // R203: deeper south faces, slimmer side reveals and stepped shoulders.
      // Every detail is baked into the existing bounded edge atlas.
      const depth=Math.max(8,Math.round(tile*.38)),cheek=Math.max(5,Math.round(tile*.19)),
        face=(fx,fy,fw,fh,vertical=false)=>{
          const rect=(x,y,w,h,colour)=>{if(w>0&&h>0){g.fillStyle=colour;g.fillRect(fx+x,fy+y,w,h)}};
          rect(0,0,fw,fh,"#211e24");
          rect(1,1,fw-2,fh-2,"#51494c");
          g.globalAlpha=.30;rect(1,1,fw-2,fh-2,th.wall);g.globalAlpha=1;
          rect(1,1,fw-2,1,"rgba(211,194,171,.38)");
          rect(2,2,fw-4,1,"rgba(177,158,140,.23)");
          rect(1,fh-3,fw-2,2,"rgba(13,10,16,.70)");
          rect(1,fh-1,fw-2,1,"#17141b");
          if(vertical){
            rect(1,3,1,fh-6,"rgba(183,165,146,.30)");
            rect(fw-2,3,1,fh-6,"rgba(10,8,13,.54)");
            for(let joint=7+variant;joint<fh-3;joint+=10){
              rect(1,joint,fw-2,1,"#29232a");
              rect(2,joint+1,fw-3,1,"rgba(190,170,151,.19)");
            }
          }else{
            const seam=Math.max(4,Math.floor(fh*.54));
            rect(1,seam,fw-2,1,"#282329");
            rect(2,seam+1,fw-4,1,"rgba(192,174,155,.25)");
            rect(1,seam+2,fw-2,fh-seam-5,"rgba(13,10,17,.16)");
            for(let joint=7+variant*3;joint<fw-3;joint+=14){
              rect(joint,3,1,seam-3,"#30292e");
              rect(joint+1,3,1,seam-3,"rgba(182,165,149,.18)");
              if(joint+6<fw-3){
                rect(joint+6,seam+2,1,fh-seam-5,"#272228");
                rect(joint+7,seam+2,1,fh-seam-5,"rgba(164,147,132,.17)");
              }
            }
          }
          rect(1,2,1,2,"#81736a");rect(fw-3,2,2,1,"#302a30");
          rect(2+variant,2,2,1,"rgba(221,203,178,.35)");
          if(fw>=12)rect(fw-7-variant,fh-5,2,1,"rgba(17,14,21,.43)");
        };
      // Rasterise in local tile coordinates so mortar/chips remain identical.
      for(variant=0;variant<3;variant++)for(let edge=0;edge<4;edge++){
        g.save();g.translate(edge*tile,variant*tile);
        if(edge===0)face(0,tile-depth,tile,depth);
        else if(edge===1)face(0,1,tile,cheek);
        else if(edge===2)face(1,2,cheek,tile-4,true);
        else face(tile-cheek-1,2,cheek,tile-4,true);
        g.restore();
      }
      dungeonStoneReliefCache.set(key,stone);
      dungeonStoneReliefBytes+=bytes;
      dungeonRenderPerformance.stoneReliefRasterBuilds=(dungeonRenderPerformance.stoneReliefRasterBuilds||0)+1;
    }catch(_){dungeonStoneReliefUnavailable=true;return false}
  }
  // Preserve original south/north/west/east compositing and tile clipping.
  const dx=Math.round(s.x),dy=Math.round(s.y);
  for(let edge=0;edge<4;edge++)
    if(mask&DUNGEON_STONE_EDGE_MASKS[edge])ctx.drawImage(stone,edge*tile,(h%3)*tile,tile,tile,dx,dy,tile,tile);
  return true
}
const FLOOR_TILE_PALETTES=Object.freeze({
  1:Object.freeze({id:"threshold-stone",name:"THRESHOLD STONE",floor:"rgba(105,99,94,.085)",wall:"rgba(88,84,82,.105)",accent:"#a8a39c"}),
  2:Object.freeze({id:"drive-steel",name:"IRONFORGE STEEL",floor:"rgba(48,78,96,.11)",wall:"rgba(37,63,82,.14)",accent:"#72d7ff"}),
  3:Object.freeze({id:"iron-keep",name:"IRON KEEP",floor:"rgba(92,65,49,.12)",wall:"rgba(72,48,39,.15)",accent:"#d6a46c"}),
  4:Object.freeze({id:"budget-amber",name:"FORGOTTEN VAULTS",floor:"rgba(128,86,34,.12)",wall:"rgba(94,61,24,.15)",accent:"#ffd85a"}),
  5:Object.freeze({id:"cartridge-green",name:"SHATTERED CATACOMBS",floor:"rgba(44,101,78,.13)",wall:"rgba(29,72,57,.16)",accent:"#72ff9b"}),
  6:Object.freeze({id:"tape-violet",name:"SHROUDED LABYRINTH",floor:"rgba(85,67,108,.13)",wall:"rgba(62,48,82,.16)",accent:"#d7b8ff"}),
  7:Object.freeze({id:"crypt-moss",name:"MOSS CRYPT",floor:"rgba(66,99,57,.15)",wall:"rgba(49,79,43,.18)",accent:"#99c27d"}),
  8:Object.freeze({id:"demo-magenta",name:"SHADOW UNDERCROFT",floor:"rgba(105,42,120,.14)",wall:"rgba(76,28,94,.17)",accent:"#ff5bae"}),
  9:Object.freeze({id:"modem-cyan",name:"WHISPERING WARRENS",floor:"rgba(35,94,108,.14)",wall:"rgba(25,68,82,.17)",accent:"#6cecff"}),
  10:Object.freeze({id:"sid-red",name:"INFERNAL FURNACE",floor:"rgba(122,48,57,.15)",wall:"rgba(91,34,42,.18)",accent:"#ff6868"}),
  11:Object.freeze({id:"ember-orange",name:"EMBER DEPTHS",floor:"rgba(139,70,32,.17)",wall:"rgba(116,49,28,.19)",accent:"#ff7848"}),
  12:Object.freeze({id:"foundry-copper",name:"ASHEN FOUNDRY",floor:"rgba(125,61,32,.17)",wall:"rgba(91,42,25,.20)",accent:"#ff9950"}),
  13:Object.freeze({id:"score-gold",name:"CRYPT OF LOST SOULS",floor:"rgba(112,91,30,.17)",wall:"rgba(78,64,22,.20)",accent:"#ffd85a"}),
  14:Object.freeze({id:"crt-green",name:"MIRROR MAZE",floor:"rgba(42,101,79,.18)",wall:"rgba(28,73,57,.21)",accent:"#72ff9b"}),
  15:Object.freeze({id:"blood-citadel",name:"BLOOD CITADEL",floor:"rgba(145,29,48,.22)",wall:"rgba(112,18,36,.25)",accent:"#ff4b57"})
});
function currentFloorTilePalette(){
  const max=Math.max(1,Number(C.maxFloors)||15),floor=Math.max(1,Math.min(max,Number(run?.floor)||1));
  return FLOOR_TILE_PALETTES[floor]||FLOOR_TILE_PALETTES[Math.min(15,floor)]||FLOOR_TILE_PALETTES[1]
}
// Presentation only: keep floor identity in gameplay/UI, but subdue coloured
// overlays on stone so the artwork, rather than neon colour, defines the room.
// R287: stronger muted mineral tints for floors 2/4 retain distinct slate
// and sandstone identities on their shared licensed base art, in one existing pass.
const r286DungeonTints=Object.freeze([
  null,null,["rgba(43,86,124,.24)","rgba(64,70,72,.11)","#939b9a"],
  ["rgba(92,65,49,.10)","rgba(72,48,39,.12)","#b49a77"],
  ["rgba(151,111,59,.24)","rgba(78,64,43,.11)","#b9a47b"],
  ["rgba(69,83,66,.10)","rgba(48,61,45,.12)","#889c79"],
  ["rgba(83,75,91,.09)","rgba(56,50,67,.11)","#9e91aa"],
  ["rgba(66,99,57,.11)","rgba(49,79,43,.13)","#99ad82"],
  ["rgba(87,66,81,.09)","rgba(62,47,58,.11)","#aa8597"],
  ["rgba(68,86,91,.09)","rgba(45,60,65,.11)","#89a0a1"],
  ["rgba(108,65,58,.10)","rgba(81,44,42,.12)","#b78c7e"],
  ["rgba(124,80,54,.11)","rgba(89,53,35,.13)","#be946f"],
  ["rgba(109,76,49,.11)","rgba(77,50,33,.13)","#bd986d"],
  ["rgba(112,94,60,.10)","rgba(78,65,43,.12)","#c2af81"],
  ["rgba(62,84,72,.10)","rgba(44,64,54,.12)","#88a092"],
  ["rgba(105,51,49,.12)","rgba(81,35,36,.14)","#b37873"]
]);
function r286DungeonTint(floor){return r286DungeonTints[Math.max(1,Math.min(15,Math.floor(Number(floor)||1)))]||null}
function applyFloorTilePalette(s,wall){
  const palette=currentFloorTilePalette(),tint=r286DungeonTint(run?.floor);ctx.save();ctx.fillStyle=tint?tint[wall?1:0]:wall?palette.wall:palette.floor;ctx.fillRect(s.x,s.y,C.tile,C.tile);ctx.restore()
}
function drawCorridorDetail(s,x,y,h,th){
  const max=Math.max(1,Number(C.maxFloors)||15),floor=Math.max(1,Math.min(max,Number(run?.floor)||1)),palette=currentFloorTilePalette(),open=(dx,dy)=>world.map[y+dy]?.[x+dx]===0,horizontal=open(-1,0)&&open(1,0),vertical=open(0,-1)&&open(0,1),cx=s.x+C.tile/2,cy=s.y+C.tile/2,accent=r286DungeonTint(floor)?.[2]||palette.accent||th.accent||P.cyan;
  ctx.save();ctx.lineWidth=1;ctx.lineCap="square";
  if(floor===1){
    ctx.fillStyle="rgba(37,55,61,.22)";if(horizontal)ctx.fillRect(s.x+3,cy-4,C.tile-6,8);else if(vertical)ctx.fillRect(cx-4,s.y+3,8,C.tile-6);
    ctx.strokeStyle="rgba(121,164,171,.28)";if(horizontal){ctx.beginPath();ctx.moveTo(s.x+3,cy);ctx.lineTo(s.x+C.tile-3,cy);ctx.stroke()}else if(vertical){ctx.beginPath();ctx.moveTo(cx,s.y+3);ctx.lineTo(cx,s.y+C.tile-3);ctx.stroke()}
    if(h%7===0){ctx.fillStyle="rgba(103,151,166,.18)";ctx.beginPath();ctx.ellipse(cx+((h>>>5)%9)-4,cy+((h>>>9)%7)-3,8,3,.2,0,Math.PI*2);ctx.fill()}
  }else{
    // Later passages retain the artist floor texture beneath worn masonry
    // edges. Use the actual open neighbours, never an invented wall or path.
    const t=C.tile,lip=Math.max(2,Math.round(t*.10)),inset=Math.max(1,Math.round(t*.025));
    const north=!open(0,-1),south=!open(0,1),west=!open(-1,0),east=!open(1,0);
    const edge=(x,y,w,h,vertical,far)=>{
      ctx.fillStyle="rgba(9,8,12,.30)";ctx.fillRect(x,y,w,h);
      ctx.fillStyle="rgba(166,149,127,.19)";
      if(vertical)ctx.fillRect(x+(far?0:w-inset),y,inset,h);
      else ctx.fillRect(x,y+(far?0:h-inset),w,inset);
      ctx.fillStyle="rgba(16,13,17,.26)";
      if(vertical)ctx.fillRect(x,y+Math.round(t*.48),w,inset);
      else ctx.fillRect(x+Math.round(t*.48),y,inset,h);
    };
    if(north)edge(s.x,s.y,t,lip,false,false);
    if(south)edge(s.x,s.y+t-lip,t,lip,false,true);
    if(west)edge(s.x,s.y,lip,t,true,false);
    if(east)edge(s.x+t-lip,s.y,lip,t,true,true);
    // Sparse worn inlays preserve the campaign theme without continuous neon
    // rails or large red crosses. Every mark is contained in its own tile.
    const k=h>>>0;
    if(floor===max&&k%17===0){
      const r=Math.max(2,Math.round(t*.08));
      ctx.fillStyle="rgba(91,31,38,.35)";ctx.fillRect(cx-r,cy-r,r*2,r*2);
    }
    if(k%17===0){
      const side=Math.round(t*.19),length=Math.round(t*.30);
      ctx.fillStyle="rgba(17,14,18,.45)";
      if(horizontal&&!vertical){ctx.fillRect(cx-length/2,cy-side/2,length,side);ctx.fillStyle=accent+"26";ctx.fillRect(cx-length/2+inset,cy-side/2+inset,length-inset*2,inset)}
      else if(vertical&&!horizontal){ctx.fillRect(cx-side/2,cy-length/2,side,length);ctx.fillStyle=accent+"26";ctx.fillRect(cx-side/2+inset,cy-length/2+inset,inset,length-inset*2)}
    }
  }
  const exits=[open(-1,0),open(1,0),open(0,-1),open(0,1)].filter(Boolean).length;
  if(exits>=3&&h%3===0&&floor===1){ctx.strokeStyle=accent+"70";ctx.lineWidth=2;ctx.strokeRect(s.x+6,s.y+6,C.tile-12,C.tile-12);ctx.fillStyle=accent+"45";ctx.fillRect(cx-3,cy-3,6,6)}
  else if(exits>=3&&floor>1&&(h>>>0)%19===0){
    const r=Math.max(2,Math.round(C.tile*.12));
    ctx.fillStyle="rgba(22,18,19,.36)";ctx.fillRect(cx-r,cy-r,r*2,r*2);
    ctx.fillStyle=accent+"24";ctx.fillRect(cx-r+1,cy-r+1,r*2-2,1);
  }
  ctx.restore()
}
// R128: zero-allocation floor-specific surface wear in the existing rich tile pass.
// Deliberately decorative only: no new collision, light, world or save owner.
function drawCampaignSurfaceWear(s,h,wall,room,theme){
  const floor=Number(run?.floor)||1,k=h>>>0;
  if(!Number.isInteger(floor)||floor<2||floor>15)return;
  if(room&&(room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall))return;
  // R455: sparse weathered masonry and incised runes, not computer panels.
  // Wall inscriptions and floor scratches remain flat and non-interactive.
  if([2,3,5,6,8,9,10,12,13,14].includes(floor)){
    if(k%(wall?7:13)!==0)return;
    const x=s.x+(k%7),y=s.y+(wall?10:26);
    const palette=floor===10||floor===12?"rgba(155,105,66,.46)":floor===9||floor===14?"rgba(99,145,122,.42)":"rgba(155,142,112,.46)";
    ctx.save();ctx.strokeStyle="rgba(12,10,14,.48)";ctx.lineWidth=3;
    const trace=()=>{
      ctx.beginPath();
      if(wall){
        if(k%3===0){ctx.moveTo(x+12,y+1);ctx.lineTo(x+12,y+18);ctx.moveTo(x+12,y+8);ctx.lineTo(x+21,y+2);ctx.moveTo(x+12,y+11);ctx.lineTo(x+20,y+17)}
        else if(k%3===1){ctx.moveTo(x+8,y+16);ctx.lineTo(x+16,y+2);ctx.lineTo(x+24,y+16);ctx.moveTo(x+12,y+11);ctx.lineTo(x+20,y+11)}
        else {ctx.moveTo(x+9,y+5);ctx.lineTo(x+21,y+5);ctx.lineTo(x+13,y+17);ctx.lineTo(x+25,y+17)}
      }else{
        ctx.moveTo(x+4,y+2);ctx.lineTo(x+12,y+5);ctx.lineTo(x+17,y+1);ctx.lineTo(x+25,y+5);
      }
      ctx.stroke();
    };
    trace();ctx.translate(0,-1);ctx.strokeStyle=palette;ctx.lineWidth=1;trace();ctx.restore();
    return;
  }
  // R129: late-floor inscriptions and burn damage belong to the campaign floor,
  // not to a generated room theme. No animation or Canvas/image allocation.
  if(floor===11){
    const core=theme==="EMBER_DUNGEON"||theme==="SID_REACTOR";
    if(wall){
      if(k%(core?4:9)!==0)return;
      // Coal-black stratum bands, fractured slag and buried orange embers.
      ctx.fillStyle="rgba(13,9,14,.64)";ctx.fillRect(s.x+5,s.y+11,32,22);
      ctx.fillStyle="rgba(92,57,44,.62)";ctx.fillRect(s.x+7,s.y+13,27,3);ctx.fillRect(s.x+8,s.y+29,26,2);
      ctx.fillStyle="rgba(29,17,21,.80)";ctx.fillRect(s.x+14,s.y+17,3,10);ctx.fillRect(s.x+17,s.y+23,12,3);
      ctx.fillStyle="rgba(157,62,31,.70)";ctx.fillRect(s.x+15,s.y+18,2,6);ctx.fillRect(s.x+19,s.y+23,7,2);
      ctx.fillStyle="rgba(251,134,48,.78)";ctx.fillRect(s.x+15,s.y+20,2,2);ctx.fillRect(s.x+24,s.y+23,3,2);
      ctx.fillStyle="rgba(237,191,91,.58)";ctx.fillRect(s.x+25,s.y+24,2,1);
    }else{
      if(k%(core?5:11)!==0)return;
      // Two uneven charred fault lines with ember inclusions, under actors.
      ctx.fillStyle="rgba(11,8,16,.52)";ctx.fillRect(s.x+7,s.y+12,12,3);ctx.fillRect(s.x+17,s.y+15,3,10);ctx.fillRect(s.x+19,s.y+23,16,3);
      ctx.fillStyle="rgba(143,48,31,.73)";ctx.fillRect(s.x+9,s.y+13,9,2);ctx.fillRect(s.x+18,s.y+17,2,7);ctx.fillRect(s.x+21,s.y+24,11,2);
      ctx.fillStyle="rgba(255,123,47,.73)";ctx.fillRect(s.x+13,s.y+13,3,2);ctx.fillRect(s.x+18,s.y+20,2,3);ctx.fillRect(s.x+27,s.y+24,3,2);
      ctx.fillStyle="rgba(251,201,94,.43)";ctx.fillRect(s.x+18,s.y+21,1,2);
    }
    return;
  }
  if(floor===15){
    const core=theme==="BLOOD_CITADEL"||theme==="IRON_KEEP";
    if(wall){
      if(k%(core?4:9)!==0)return;
      // Inset iron-and-crimson heraldic relief, with a worn crenelated crown.
      ctx.fillStyle="rgba(11,7,17,.70)";ctx.fillRect(s.x+7,s.y+8,28,27);
      ctx.fillStyle="rgba(98,32,49,.78)";ctx.fillRect(s.x+8,s.y+9,26,3);ctx.fillRect(s.x+8,s.y+31,26,2);
      ctx.fillStyle="rgba(42,22,32,.87)";ctx.fillRect(s.x+11,s.y+14,20,15);
      ctx.fillStyle="rgba(137,46,61,.75)";ctx.fillRect(s.x+18,s.y+15,6,3);ctx.fillRect(s.x+19,s.y+18,4,8);ctx.fillRect(s.x+16,s.y+21,10,2);
      ctx.fillStyle="rgba(207,85,92,.72)";ctx.fillRect(s.x+20,s.y+16,2,8);ctx.fillRect(s.x+17,s.y+21,8,2);
      ctx.fillStyle="rgba(135,104,92,.68)";ctx.fillRect(s.x+9,s.y+11,2,2);ctx.fillRect(s.x+31,s.y+11,2,2);ctx.fillRect(s.x+9,s.y+30,2,2);ctx.fillRect(s.x+31,s.y+30,2,2);
    }else{
      if(k%(core?5:11)!==0)return;
      // Damaged iron floor sigil, a geometric floor mark not a trap marker.
      ctx.fillStyle="rgba(13,7,17,.48)";ctx.fillRect(s.x+8,s.y+8,26,26);
      ctx.fillStyle="rgba(103,34,50,.60)";ctx.fillRect(s.x+10,s.y+10,22,2);ctx.fillRect(s.x+10,s.y+31,22,2);ctx.fillRect(s.x+10,s.y+12,2,19);ctx.fillRect(s.x+30,s.y+12,2,19);
      ctx.fillStyle="rgba(47,20,29,.71)";ctx.fillRect(s.x+16,s.y+16,10,10);
      ctx.fillStyle="rgba(171,57,66,.68)";ctx.fillRect(s.x+19,s.y+15,4,13);ctx.fillRect(s.x+15,s.y+19,12,4);
      ctx.fillStyle="rgba(223,98,97,.40)";ctx.fillRect(s.x+20,s.y+17,2,8);
    }
    return;
  }
  // The campaign floor identity is not the same as each generated room theme.
  // Draw sparse patina across the floor; treasury/crypt rooms receive more.
  const core=floor===4?(theme==="BUDGET_BIN"||theme==="TREASURE_VAULT"):theme==="MOSS_CRYPT";
  if(floor===4){
    if(wall){
      if(k%(core?5:11)!==0)return;
      // Brass-bound vault inspection plates, inset below chipped masonry.
      ctx.fillStyle="rgba(9,6,3,.56)";ctx.fillRect(s.x+7,s.y+10,28,20);
      ctx.fillStyle="rgba(162,103,39,.66)";ctx.fillRect(s.x+8,s.y+11,26,3);ctx.fillRect(s.x+8,s.y+26,26,2);
      ctx.fillStyle="rgba(214,164,76,.48)";ctx.fillRect(s.x+9,s.y+14,2,12);ctx.fillRect(s.x+31,s.y+14,2,12);
      ctx.fillStyle="rgba(40,25,14,.70)";ctx.fillRect(s.x+13,s.y+15,16,10);
      ctx.fillStyle="rgba(235,190,93,.78)";ctx.fillRect(s.x+11,s.y+12,2,2);ctx.fillRect(s.x+29,s.y+12,2,2);ctx.fillRect(s.x+11,s.y+25,2,2);ctx.fillRect(s.x+29,s.y+25,2,2);
      ctx.fillStyle="rgba(154,96,40,.62)";ctx.fillRect(s.x+17,s.y+17,8,2);
    }else{
      if(k%(core?7:17)!==0)return;
      // Partly buried treasury threshold, always under actors and pickups.
      ctx.fillStyle="rgba(15,9,4,.34)";ctx.fillRect(s.x+7,s.y+25,27,7);
      ctx.fillStyle="rgba(150,94,36,.56)";ctx.fillRect(s.x+8,s.y+25,25,2);
      ctx.fillStyle="rgba(238,186,82,.44)";ctx.fillRect(s.x+11,s.y+26,2,3);ctx.fillRect(s.x+29,s.y+26,2,3);
      ctx.fillStyle="rgba(61,38,20,.45)";ctx.fillRect(s.x+14,s.y+30,14,2);
    }
    return;
  }
  if(wall){
    if(k%(core?5:11)!==0)return;
    // Lichen follows the lower mortar seam rather than coating entire blocks.
    ctx.fillStyle="rgba(12,25,19,.62)";ctx.fillRect(s.x+5,s.y+28,32,6);
    ctx.fillStyle="rgba(55,103,61,.72)";ctx.fillRect(s.x+7,s.y+28,15,2);ctx.fillRect(s.x+23,s.y+31,11,2);
    ctx.fillStyle="rgba(140,164,89,.58)";ctx.fillRect(s.x+10,s.y+27,4,2);ctx.fillRect(s.x+27,s.y+30,4,2);
    ctx.fillStyle="rgba(25,63,42,.66)";ctx.fillRect(s.x+16,s.y+33,10,2);
  }else{
    if(k%(core?7:17)!==0)return;
    // Damp flagstone seam and sparse moss, below gameplay warning layers.
    ctx.fillStyle="rgba(6,19,23,.35)";ctx.fillRect(s.x+4,s.y+29,32,5);
    ctx.fillStyle="rgba(47,97,68,.53)";ctx.fillRect(s.x+6,s.y+29,13,2);ctx.fillRect(s.x+23,s.y+31,10,2);
    ctx.fillStyle="rgba(153,168,99,.43)";ctx.fillRect(s.x+9,s.y+28,4,2);ctx.fillRect(s.x+28,s.y+30,3,2);
  }
}
const R246_STONE_MATERIALS=Object.freeze({IRON_KEEP:[3,1],MOSS_CRYPT:[0,3],EMBER_DUNGEON:[1,2],BLOOD_CITADEL:[1,0],SPIDER_NEST:[2,3]});
function r246StoneMaterial(room){
  if(!room||room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall)return null;
  return Object.prototype.hasOwnProperty.call(R246_STONE_MATERIALS,room.theme)?R246_STONE_MATERIALS[room.theme]:null;
}
// A generated room's exterior wall is normally outside its room rectangle.
 // Attribute only solid walls bordering walkable cells of ONE eligible room.
 // Shared, corridor-facing and protected-room boundaries retain the old art.
function r285WallMaterialRoom(x,y,room){
  if(room)return room;
  if(world.map?.[y]?.[x]!==1)return null;
  let owner=null;
  for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
    const nx=x+dx,ny=y+dy;if(world.map?.[ny]?.[nx]!==0)continue;
    const id=W.roomAt(world,nx,ny),adjacent=world.rooms[id];
    if(!adjacent||!r246StoneMaterial(adjacent)||(owner&&owner!==adjacent))return null;
    owner=adjacent;
  }
  return owner;
}
// R286 visual review: reuse original 0x72 RPG stone tiles in the three overly busy
// cobblestone biomes. Stable world-cell hash, no additional per-tile draws.
function r286QuietStoneIndex(theme,h){
  if(!["MOSS_CRYPT","EMBER_DUNGEON","BLOOD_CITADEL"].includes(theme)||!Number.isFinite(h))return -1;
  const k=h>>>0,rare=k%19;
  if(rare===0)return 1+((k>>>8)%3); // sparse cracks / wear
  if(rare===1)return 5+((k>>>8)%3);
  return (k>>>5)%5===0?4:0;
}
function drawR246Stone(s,room,wall,h){
  const material=r246StoneMaterial(room);if(!material)return false;
  const x=Math.round(s.x),y=Math.round(s.y),w=Math.round(s.x+C.tile)-x,height=Math.round(s.y+C.tile)-y;
  if(w<=0||height<=0)return false;
  const alpha=ctx.globalAlpha,smooth=ctx.imageSmoothingEnabled;
  const index=wall?-1:r286QuietStoneIndex(room.theme,h),tiles=lostSizzlerPixelAssets.floorTiles||[];
  const quiet=index>=0?(tiles[index]?.complete&&tiles[index].naturalWidth>=16&&tiles[index].naturalHeight>=16?tiles[index]:tiles[0]):null;
  if(quiet?.complete&&quiet.naturalWidth>=16&&quiet.naturalHeight>=16){
    try{ctx.globalAlpha=alpha;ctx.imageSmoothingEnabled=false;ctx.drawImage(quiet,x,y,w,height);return true}catch(_){/* Preserve previous licensed masonry fallback. */}finally{ctx.globalAlpha=alpha;ctx.imageSmoothingEnabled=smooth}
  }
  const art=lostSizzlerPixelAssets.masonryR246;
  if(!art?.complete||art.naturalWidth!==64||art.naturalHeight!==32)return false;
  try{ctx.globalAlpha=alpha*.86;ctx.imageSmoothingEnabled=false;ctx.drawImage(art,material[wall?1:0]*16,wall?16:0,16,16,x,y,w,height);return true}
  catch(_){return false}finally{ctx.globalAlpha=alpha;ctx.imageSmoothingEnabled=smooth}
}
function r240CarpetCell(x,y,room,id){
  if(!room?.grandHall||world.map?.[y]?.[x]!==0||W.roomAt(world,x,y)!==id)return false;
  if(x<room.x||x>=room.x+room.w||y<room.y||y>=room.y+room.h)return false;
  const cx=Math.floor(room.x+room.w/2),cy=Math.floor(room.y+room.h/2);
  return room.grandHallAxis==="horizontal"?Math.abs(y-cy)<=1:Math.abs(x-cx)<=1;
}
// R292: split opposing edges of narrow carpet runs into matching artist
// tile halves instead of substituting a flat red rectangle.
function r292CarpetAxis(before,after,start,end){
  if(before&&after){
    const mid=Math.round((start+end)/2);
    return [{source:0,length:8,start,size:mid-start},{source:40,length:8,start:mid,size:end-mid}];
  }
  return [{source:before?0:after?32:16,length:16,start,size:end-start}];
}
function drawR240Carpet(s,x,y,room,id){
  if(!r240CarpetCell(x,y,room,id))return false;
  const t=C.tile,px=Math.round(s.x),py=Math.round(s.y),right=Math.round(s.x+t),bottom=Math.round(s.y+t),w=right-px,h=bottom-py;
  const n=!r240CarpetCell(x,y-1,room,id),e=!r240CarpetCell(x+1,y,room,id),ss=!r240CarpetCell(x,y+1,room,id),ww=!r240CarpetCell(x-1,y,room,id);
  // Authored nine-piece pattern: full tiles meet exactly at the shared edge.
  // Opposite exposed edges use the continuous perimeter fallback.
  const carpet=typeof lostSizzlerPixelAssets!=="undefined"?lostSizzlerPixelAssets.carpetR245:null;
  if(carpet?.complete&&carpet.naturalWidth===48&&carpet.naturalHeight===48&&w>0&&h>0){
    ctx.save();try{
      ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
      // Standard cells retain their original exact sprite. Only short runs
      // need the opposing artist edges composited from their original halves.
      if(!(n&&ss)&&!(ww&&e)){
        const sx=ww?0:e?32:16,sy=n?0:ss?32:16;
        ctx.drawImage(carpet,sx,sy,16,16,px,py,w,h);
      }else{
        const xs=r292CarpetAxis(ww,e,px,right),ys=r292CarpetAxis(n,ss,py,bottom);
        for(const xx of xs)for(const yy of ys)if(xx.size>0&&yy.size>0)ctx.drawImage(carpet,xx.source,yy.source,xx.length,yy.length,xx.start,yy.start,xx.size,yy.size);
      }
      return true;
    }catch(_){/* Retain visible perimeter on a failed draw. */}finally{ctx.restore()}
  }
  const inset=Math.max(1,Math.round(t*.065)),band=Math.max(2,Math.round(t*.12));
  const l=px+(ww?inset:0),top=py+(n?inset:0),rr=right-(e?inset:0),b=bottom-(ss?inset:0);
  const bw=rr-l,bh=b-top;if(bw<=0||bh<=0)return false;
  ctx.save();try{
    ctx.shadowBlur=0;
    ctx.fillStyle="#491322";ctx.fillRect(l,top,bw,bh);
    ctx.fillStyle="#76182d";ctx.fillRect(l+(ww?1:0),top+(n?1:0),bw-(ww?1:0)-(e?1:0),bh-(n?1:0)-(ss?1:0));
    // Decode fallback retains a restrained woven weave, world-aligned so
    // neighbouring cells share the same pitch without conspicuous seams.
    const weave=Math.max(2,Math.round(t*.09)),originX=px-x*t,originY=py-y*t;
    ctx.save();try{
      ctx.beginPath();ctx.rect(l,top,bw,bh);ctx.clip();
      ctx.fillStyle="rgba(48,8,19,.14)";
      for(let k=Math.ceil((l-originX)/weave);originX+k*weave<rr;k++)ctx.fillRect(Math.round(originX+k*weave),top,1,bh);
      ctx.fillStyle="rgba(231,132,112,.085)";
      for(let k=Math.ceil((top-originY)/weave);originY+k*weave<b;k++)ctx.fillRect(l,Math.round(originY+k*weave),bw,1);
    }finally{ctx.restore()}
    ctx.fillStyle="#a77a39";
    if(n)ctx.fillRect(l,top,bw,band);if(ss)ctx.fillRect(l,b-band,bw,band);
    if(ww)ctx.fillRect(l,top,band,bh);if(e)ctx.fillRect(rr-band,top,band,bh);
    ctx.fillStyle="#d2ab62";
    if(n)ctx.fillRect(l,top+1,bw,1);if(ss)ctx.fillRect(l,b-2,bw,1);
    if(ww)ctx.fillRect(l+1,top,1,bh);if(e)ctx.fillRect(rr-2,top,1,bh);
    return true;
  }finally{ctx.restore()}
}
// R269 artist-created webs and decorative lighting, adapted to R285.
function r269FixtureReady(art=lostSizzlerPixelAssets.fixturesR269){return !!(art?.complete&&art.naturalWidth===128&&art.naturalHeight===16)}
function r269WebColumn(h,wall,edgeMask){
  h=h>>>0;
  if(wall)return h%3===0?0:1+(h>>>5)%4;
  if(!edgeMask||h%5!==0)return -1;
  if(edgeMask&1)return (edgeMask&4)?2:1;
  if(edgeMask&2)return (edgeMask&4)?4:3;
  return edgeMask&4?((h&8)?4:2):((h&8)?3:1);
}
function r269WebEdges(map,x,y){return (map[y-1]?.[x]===1?1:0)|(map[y+1]?.[x]===1?2:0)|(map[y]?.[x+1]===1?4:0)|(map[y]?.[x-1]===1?8:0)}
function r269DrawWeb(s,h,wall,edgeMask,art=lostSizzlerPixelAssets.fixturesR269){
  if(!r269FixtureReady(art))return false;
  const col=r269WebColumn(h,wall,edgeMask);if(col<0)return true;
  const tile=C.tile,size=wall?tile:Math.max(1,Math.round(tile*.76));
  const dx=wall?0:(col===2||col===4?tile-size:0),dy=wall?0:(col>=3?tile-size:0);
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;
    const x=Math.round(s.x+dx),y=Math.round(s.y+dy),alpha=ctx.globalAlpha;
    ctx.beginPath();ctx.rect(s.x,s.y,tile,tile);ctx.clip();
    // A muted offset copy of the actual artist silk gives depth on the wall.
    // Floor strands stay translucent so walkable tiles remain legible.
    if(wall&&tile>=32){
      ctx.save();try{
        ctx.globalAlpha=alpha*.18;ctx.filter="brightness(0.42)";
        ctx.drawImage(art,col*16,0,16,16,x+1,y+1,size,size);
      }finally{ctx.restore()}
    }
    ctx.globalAlpha=alpha*(wall?(col===0?.60:.68):.37);
    ctx.drawImage(art,col*16,0,16,16,x,y,size,size);return true;
  }catch(_){return false}finally{ctx.restore()}
}
function r269LightColumn(h,now,animate,lantern){return lantern?7:5+(animate?(Math.floor(Math.max(0,Number(now)||0)/240)+(h>>>0))%2:(h>>>0)%2)}
function r291FlamePulse(now,seed,animate,kind="torch"){
  if(!animate)return 1;
  const t=Number.isFinite(now)?Math.max(0,now):0,phase=((seed>>>0)%997)/997*Math.PI*2;
  const slow=Math.sin(t/380+phase),middle=Math.sin(t/147+phase*1.73),fast=Math.sin(t/87+phase*2.19);
  const amplitude=kind==="lantern"?.40:kind==="hearth"?1.12:1;
  return 1+amplitude*(.043*slow+.023*middle+.009*fast);
}
function r291WallEmber(now,seed,index,tile){
  const t=Number.isFinite(now)?Math.max(0,now):0,phase=((seed>>>0)%113)/113,life=1030+index*137;
  const p=((t+index*311+phase*life)%life)/life;
  return {x:tile*(Math.sin(p*4+index+phase*3)*(.045+p*.09)+(index-1)*.058),y:tile*(.04-p*.43),alpha:Math.sin(p*Math.PI)*(.34-index*.055),size:Math.max(1,Math.round(tile*.039))};
}
function r290FixtureGlow(cx,cy,t,phase,animate,strength,sharedPulse=null){
  if(typeof ctx.createRadialGradient!=="function")return;
  const flicker=Number.isFinite(sharedPulse)&&sharedPulse!==null?sharedPulse:animate?.88+.12*Math.sin(phase):1;
  ctx.save();try{
    const radius=t*.48,gradient=ctx.createRadialGradient(cx,cy,0,cx,cy,radius);
    if(!gradient?.addColorStop)return;
    gradient.addColorStop(0,"rgba(255,216,142,.35)");
    gradient.addColorStop(.38,"rgba(235,140,54,.21)");
    gradient.addColorStop(.74,"rgba(184,73,31,.06)");
    gradient.addColorStop(1,"rgba(184,73,31,0)");
    ctx.globalAlpha*=strength*flicker;ctx.shadowBlur=0;ctx.fillStyle=gradient;
    ctx.fillRect(cx-radius,cy-radius,radius*2,radius*2);
  }catch(_){}finally{ctx.restore()}
}
function r290DrawHearth(q,h,now,animate,rich,frames,lightSeed=h){
  if(frames?.length!==5||!frames.every(i=>i?.complete&&i.naturalWidth>0&&i.naturalHeight>0))return false;
  const t=C.tile,seed=(h>>>0)%5,still=!animate||!rich;
  const frame=frames[still?seed:(Math.floor(Math.max(0,now)/115)+seed)%5];
  const cx=q.x+t*.5,cy=q.y+t*.54,unit=Math.max(1,Math.round(t*.034));
  ctx.save();try{
    ctx.beginPath();ctx.rect(q.x,q.y,t,t);ctx.clip();
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    ctx.fillStyle="rgba(12,8,10,.39)";ctx.beginPath();ctx.ellipse(cx,q.y+t*.91,t*.43,t*.075,0,0,Math.PI*2);ctx.fill();
    ctx.drawImage(frame,Math.round(q.x),Math.round(q.y),t,t);
    if(rich)r290FixtureGlow(cx,cy,t,now/125+seed,!still,.65,r291FlamePulse(now,lightSeed,!still,"hearth"));
    if(!still){
      for(let n=0;n<4;n++){
        const progress=((Math.max(0,now)+n*273+seed*57)%1092)/1092;
        const x=cx+(n-1.5)*t*.095+Math.sin(progress*4+n)*t*.037;
        const y=q.y+t*(.72-progress*.34);
        ctx.save();try{
          ctx.globalAlpha*=Math.sin(progress*Math.PI)*.75;
          ctx.fillStyle=n%2?"#f9cf88":"#d77839";ctx.fillRect(Math.round(x),Math.round(y),unit,unit);
        }finally{ctx.restore()}
      }
    }
    return true;
  }catch(_){return false}finally{ctx.restore()}
}
function r269DrawDecorLight(s,h,now,animate,rich,lantern,wall=false,art=lostSizzlerPixelAssets.fixturesR269){
  if(!r269FixtureReady(art))return false;
  const col=r269LightColumn(h,now,animate,lantern),tile=C.tile,size=Math.max(1,Math.round(tile*(lantern?(wall?.72:.66):wall?.83:.90))),x=Math.round(s.x+(tile-size)/2),y=Math.round(s.y+(wall?-.04:.02)*tile);
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    // Retain the original frame/silhouette, add a warm glass/candle core.
    ctx.drawImage(art,col*16,0,16,16,x,y,size,size);
    const pulse=r291FlamePulse(now,h,animate,lantern?"lantern":"torch");
    if(lantern){
      // Animate the enclosed flame, not the metal frame or its whole tile.
      const unit=Math.max(1,Math.round(size*.06)),cx=Math.round(x+size*.5),cy=Math.round(y+size*.49),lift=animate?Math.round(Math.sin(Math.max(0,now)/137+(h>>>0)%13)):0;
      ctx.save();try{ctx.globalAlpha*=.72*pulse;ctx.fillStyle="#dc8e43";ctx.fillRect(cx-unit,cy-unit+lift,unit*2,unit*2);ctx.fillStyle="#ffe3a0";ctx.fillRect(cx,cy-unit+lift,unit,unit)}finally{ctx.restore()}
    }
    if(rich)r290FixtureGlow(s.x+tile*.5,y+size*(lantern?.49:.30),tile,now/240+(h>>>0)%7,animate,lantern?.44:.43,pulse);
    return true;
  }catch(_){return false}finally{ctx.restore()}
}
// R286 visual review: original RPG stone replaces dense repeating technology panels.
// Keep occasional original themed inlays, not a patterned board across the room.
function r286QuietTechFloorIndex(floor,h,room){
  if((floor!==2&&floor!==4&&floor!==10&&floor!==14)||room&&(room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall))return -1;
  const k=h>>>0;
  if(k%23===0)return -1; // retain sparse original biome inlays in the rich path
  if(k%19===0)return 1+((k>>>8)%3);
  if(k%19===1)return 5+((k>>>8)%3);
  return (k>>>5)%5===0?4:0;
}
function r286DrawQuietTechFloor(s,h,room){
  const index=r286QuietTechFloorIndex(Number(run?.floor||1),h,room);
  if(index<0)return false;
  const tiles=lostSizzlerPixelAssets.floorTiles||[],ready=a=>a?.complete&&a.naturalWidth>=16&&a.naturalHeight>=16;
  const art=ready(tiles[index])?tiles[index]:tiles[0];
  if(!ready(art))return false;
  const x=Math.round(s.x),y=Math.round(s.y),w=Math.round(s.x+C.tile)-x,height=Math.round(s.y+C.tile)-y;
  if(w<=0||height<=0)return false;
  const alpha=ctx.globalAlpha,smooth=ctx.imageSmoothingEnabled;
  try{ctx.imageSmoothingEnabled=false;ctx.drawImage(art,x,y,w,height);return true}catch(_){return false}finally{ctx.globalAlpha=alpha;ctx.imageSmoothingEnabled=smooth}
}
// R323: original opaque regional masonry, cached once per floor and cell.
// No changes to collision, world generation or authored protected chambers.
const r323RegionalStone=Object.freeze({
  2:{style:"slate",rgb:[79,87,91],accent:[106,111,106]},
  3:{style:"ashlar",rgb:[91,78,66],accent:[119,99,78]},
  4:{style:"sandstone",rgb:[112,97,73],accent:[136,117,83]},
  5:{style:"brick",rgb:[78,88,77],accent:[103,112,86]},
  6:{style:"slate",rgb:[81,75,91],accent:[103,94,112]},
  7:{style:"moss",rgb:[79,86,67],accent:[100,119,72]},
  8:{style:"ashlar",rgb:[91,77,86],accent:[115,98,105]},
  9:{style:"slate",rgb:[72,87,89],accent:[97,111,112]},
  10:{style:"iron",rgb:[77,70,68],accent:[126,96,78]},
  11:{style:"basalt",rgb:[83,66,57],accent:[118,84,59]},
  12:{style:"iron",rgb:[93,76,63],accent:[136,105,72]},
  13:{style:"sandstone",rgb:[100,91,69],accent:[142,121,77]},
  14:{style:"brick",rgb:[73,83,76],accent:[99,112,93]},
  15:{style:"basalt",rgb:[82,61,61],accent:[118,78,73]}
});
function r323StoneEligible(room){
  return Boolean(room&&!room.sanctuary&&!room.traderRoom&&!room.sigilRoom&&!room.voidRoom&&!room.grandHall&&!room.dedicatedHazard&&!room.bossRoom);
}
function r323WallOwner(w,x,y,room,roomAt){
  if(room)return r323StoneEligible(room)?room:null;
  if(w.map?.[y]?.[x]!==1)return null;
  let owner=null;
  for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
    const nx=x+dx,ny=y+dy;if(w.map?.[ny]?.[nx]!==0)continue;
    const q=w.rooms?.[roomAt(w,nx,ny)];
    if(!r323StoneEligible(q)||(owner&&owner!==q))return null;
    owner=q;
  }
  return owner;
}
function r323RegionalCell(floor,wall,variant){
  const spec=r323RegionalStone[floor];if(!spec)return null;
  const size=32,data=new Uint8ClampedArray(size*size*4),v=Math.max(0,Math.min(4,Math.floor(Number(variant)||0)));
  let seed=(Math.imul(floor+1,0x9e3779b1)^Math.imul(v+2,0x85ebca6b)^(wall?0x52da:0))>>>0;
  const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296};
  const shade=(base,d)=>base.map(c=>Math.max(16,Math.min(170,Math.round(c+d))));
  const put=(x,y,c)=>{if(x<0||x>=size||y<0||y>=size)return;const i=(y*size+x)*4;data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2];data[i+3]=255};
  const rect=(x,y,w,h,c)=>{for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)put(xx,yy,c)};
  const base=shade(spec.rgb,wall?-9:0),mortar=shade(base,-29);
  rect(0,0,size,size,mortar);
  // Course geometry is fixed across variants; only surface grain changes.
  const slab=(x,y,w,h,offset=0)=>{
    const tone=shade(base,offset+Math.floor(rand()*9)-4);
    for(let yy=y+1;yy<y+h;yy++)for(let xx=x+1;xx<x+w;xx++){
      const grain=Math.floor(rand()*9)-4,edge=yy===y+1||xx===x+1?9:yy===y+h-1||xx===x+w-1?-9:0;
      put(xx,yy,shade(tone,grain+edge));
    }
    for(let k=0;k<Math.max(1,Math.floor(w*h/150));k++){
      const xx=x+2+Math.floor(rand()*Math.max(1,w-4)),yy=y+2+Math.floor(rand()*Math.max(1,h-4));
      put(xx,yy,shade(tone,-12));put(xx+1,yy,shade(tone,6));
    }
  };
  if(wall){
    const courses=spec.style==="basalt"||spec.style==="ashlar"?2:4,hh=32/courses;
    for(let row=0;row<courses;row++){
      const bw=spec.style==="iron"?32:16,offset=row%2?bw/2:0;
      for(let x=-offset;x<32;x+=bw)slab(x,row*hh,bw,hh,((row+x)&2)?-2:2);
    }
    if(spec.style==="iron"){
      rect(1,2,30,2,shade(base,8));rect(1,29,30,2,shade(base,-15));
      for(const x of [3,27])for(const y of [4,26]){rect(x,y,2,2,shade(spec.accent,-13));put(x,y,shade(spec.accent,8))}
    }
    if(v===4&&spec.style!=="iron"){rect(10,8,12,15,shade(base,-24));rect(11,9,10,13,shade(base,-37));rect(10,23,12,2,shade(base,12))}
  }else if(spec.style==="slate"){
    slab(0,0,32,16,1);slab(0,16,16,16,-3);slab(16,16,16,16,2);
  }else if(spec.style==="brick"){
    for(let y=0;y<32;y+=8)for(let x=-(y/8%2)*8;x<32;x+=16)slab(x,y,16,8);
  }else if(spec.style==="sandstone"){
    for(let y=0;y<32;y+=16)for(let x=0;x<32;x+=16)slab(x,y,16,16,(x+y)%32?-3:3);
  }else if(spec.style==="basalt"){
    slab(0,0,16,16,-3);slab(16,0,16,16,1);slab(0,16,32,16,2);
  }else if(spec.style==="iron"){
    slab(0,0,32,32);rect(3,3,26,1,shade(base,10));rect(3,28,26,1,shade(base,-12));
    for(const x of [4,26])for(const y of [4,26]){rect(x,y,2,2,shade(spec.accent,-10));put(x,y,shade(spec.accent,8))}
  }else{
    slab(0,0,32,32);
    if(spec.style==="moss")for(let k=0;k<5;k++){const x=2+Math.floor(rand()*27),y=2+Math.floor(rand()*27);if(x<5||y<5||x>26||y>26){rect(x,y,2,2,shade(spec.accent,-15));put(x,y,shade(spec.accent,-4))}}
  }
  if(!wall&&v===4&&spec.style!=="iron"){
    const x=7+Math.floor(rand()*8);for(let y=5;y<14;y++){const xx=x+Math.floor((y-5)/3)+(y%3===0?1:0);put(xx,y,shade(base,-20));put(xx+1,y,shade(base,5))}
  }
  return {width:size,height:size,data};
}
let r323StoneAtlasFloor=0;const r323StoneAtlas=new Map();
function r323RegionalCanvas(floor,wall,v){
  if(r323StoneAtlasFloor!==floor){for(const image of r323StoneAtlas.values()){image.width=0;image.height=0}r323StoneAtlas.clear();r323StoneAtlasFloor=floor}
  const key=(wall?5:0)+v;if(r323StoneAtlas.has(key))return r323StoneAtlas.get(key);
  const cell=r323RegionalCell(floor,wall,v);if(!cell||typeof document==="undefined")return null;
  try{
    const canvas=document.createElement("canvas");canvas.width=canvas.height=32;
    const g=canvas.getContext("2d");if(!g)return null;
    const img=g.createImageData(32,32);img.data.set(cell.data);g.putImageData(img,0,0);r323StoneAtlas.set(key,canvas);return canvas;
  }catch(_){return null}
}
function r323DrawRegionalStone(s,h,room,wall){
  const floor=Number(run?.floor||1);if(!r323StoneEligible(room)||!r323RegionalStone[floor])return false;
  const k=h>>>0,v=k%23===0?4:(k>>>5)%4,art=r323RegionalCanvas(floor,wall,v);if(!art)return false;
  const x=Math.round(s.x),y=Math.round(s.y),w=Math.round(s.x+C.tile)-x,height=Math.round(s.y+C.tile)-y;
  if(w<=0||height<=0)return false;
  ctx.save();try{ctx.imageSmoothingEnabled=false;ctx.drawImage(art,x,y,w,height);return true}catch(_){return false}finally{ctx.restore()}
}
// R324: original architectural relief confined to existing solid wall cells.
// No extra furniture, collision objects, hidden-door cues or gameplay state.
function r324ArchitecturalKind(w,x,y,room,roomAt,doorAt){
  const owner=r323WallOwner(w,x,y,room,roomAt);
  if(!owner||owner.optional||owner.memoryPuzzleRoom||owner.sequenceTorchRoom||owner.weightBridgeRoom||owner.bossArena||owner.arenaRoom)return "";
  // Only the inward-facing north wall of a regular room. Shared walls and
  // boundaries of special rooms are rejected by the same material owner.
  if(w.map?.[y]?.[x]!==1||w.map?.[y+1]?.[x]!==0||roomAt(w,x,y+1)!==owner.id)return "";
  if(w.map?.[y-1]?.[x]===0||w.map?.[y]?.[x-1]===0||w.map?.[y]?.[x+1]===0)return "";
  if(doorAt(x,y))return "";
  const width=Number(owner.w),offset=x-owner.x;
  if(width<6||offset<1||offset>=width-1)return "";
  // Deliberately no checks for nearby hidden doors: ornament rhythm does
  // not disclose a hidden passage by leaving a distinctive gap around it.
  if(offset===1||offset===width-2)return "pilaster";
  if(offset===Math.floor(width/2)&&width>=8)return "niche";
  return "";
}
function r324SecretWallOwner(w,d,roomAt){
  if(!d||d.type!=="secret"||d.open||d.opening)return null;
  const horizontal=d.orientation==="horizontal",axis=horizontal?[[1,0],[-1,0]]:[[0,1],[0,-1]];
  const owners=[];
  for(const [dx,dy] of axis){
    const x=d.x+dx,y=d.y+dy;
    if(w.map?.[y]?.[x]!==1)continue;
    const id=roomAt(w,x,y),room=w.rooms?.[id],owner=r323WallOwner(w,x,y,room,roomAt);
    if(owner)owners.push(owner);
  }
  // Both ends of the wall run must use regional masonry. If the seam is
  // mixed/protected, retain the pre-existing secret-wall fallback.
  return owners.length===2?owners[0]:null;
}
function r324ArchitectureCell(floor,kind){
  const spec=r323RegionalStone[floor];if(!spec||!["frame","pilaster","niche"].includes(kind))return null;
  const size=32,data=new Uint8ClampedArray(size*size*4),shade=(base,d)=>base.map(c=>Math.max(16,Math.min(170,c+d)));
  const put=(x,y,c)=>{if(x<0||x>=size||y<0||y>=size)return;const i=(y*size+x)*4;data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2];data[i+3]=255};
  const rect=(x,y,w,h,c)=>{for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)put(xx,yy,c)};
  const base=spec.rgb,dark=shade(base,-29),deep=shade(base,-42),light=shade(base,17),mid=shade(base,1),accent=shade(spec.accent,2);
  const block=(x,y,w,h)=>{rect(x,y,w,h,dark);rect(x+1,y+1,w-2,h-2,mid);rect(x+1,y+1,w-2,1,light);rect(x+1,y+2,1,h-3,light);rect(x+2,y+h-2,w-3,1,shade(base,-12))};
  if(kind==="frame"){
    // Frame paint stays strictly within jamb/lintel footprint. Leave the
    // opening transparent for the authoritative animated door leaf.
    for(const x of [0,27])for(let y=6;y<32;y+=7)block(x,y,5,Math.min(7,32-y));
    rect(0,0,32,6,dark);
    for(let x=0;x<32;x+=8)block(x,0,8,6);
    rect(13,1,6,5,accent);rect(14,1,4,1,light);rect(14,5,4,1,dark);
    if(spec.style==="iron")for(const x of [2,29])for(const y of [8,19,27]){rect(x-1,y,2,2,accent);put(x-1,y,light)}
  }else if(kind==="pilaster"){
    rect(9,0,14,32,deep);
    block(7,0,18,5);block(9,5,14,4);
    for(let y=9;y<26;y+=6)block(11,y,10,Math.min(6,26-y));
    rect(12,10,2,15,shade(base,8));rect(17,10,2,15,shade(base,-10));
    block(9,26,14,3);block(6,29,20,3);
  }else{
    // A recessed arched alcove with an inert carved inset, not a new
    // switch, loot container or interactable object.
    for(let y=3;y<29;y++)for(let x=4;x<28;x++){
      const top=10-Math.floor(Math.sqrt(Math.max(0,64-(x-15.5)**2)));
      if(y>=top&&y<29)put(x,y,dark);
    }
    for(let y=6;y<26;y++)for(let x=7;x<25;x++){
      const top=12-Math.floor(Math.sqrt(Math.max(0,49-(x-15.5)**2)));
      if(y>=top)put(x,y,deep);
    }
    for(let x=6;x<26;x++){const y=11-Math.floor(Math.sqrt(Math.max(0,81-(x-15.5)**2)));put(x,y,light);put(x,y+1,mid)}
    block(4,13,4,13);block(24,13,4,13);block(4,26,24,4);
    // Inset plaque with no letters, glowing symbols or interactive cue.
    rect(12,13,8,9,shade(base,-19));rect(13,14,6,1,accent);rect(14,16,4,4,shade(base,-5));
  }
  return {width:size,height:size,data};
}
let r324ArchitectureFloor=0;const r324ArchitectureCache=new Map();
function r324ArchitectureCanvas(floor,kind){
  if(r324ArchitectureFloor!==floor){for(const q of r324ArchitectureCache.values()){q.width=0;q.height=0}r324ArchitectureCache.clear();r324ArchitectureFloor=floor}
  if(r324ArchitectureCache.has(kind))return r324ArchitectureCache.get(kind);
  const cell=r324ArchitectureCell(floor,kind);if(!cell||typeof document==="undefined")return null;
  try{const canvas=document.createElement("canvas");canvas.width=canvas.height=32;const g=canvas.getContext("2d");if(!g)return null;
    const img=g.createImageData(32,32);img.data.set(cell.data);g.putImageData(img,0,0);r324ArchitectureCache.set(kind,canvas);return canvas
  }catch(_){return null}
}
function r324DrawArchitecture(s,x,y,room){
  const floor=Number(run?.floor||1);if(!r323RegionalStone[floor])return false;
  const kind=r324ArchitecturalKind(world,x,y,room,W.roomAt,(x,y)=>W.doorAt(host,x,y)),art=kind&&r324ArchitectureCanvas(floor,kind);
  if(!art)return false;
  ctx.save();try{ctx.imageSmoothingEnabled=false;ctx.drawImage(art,Math.round(s.x),Math.round(s.y),C.tile,C.tile);return true}catch(_){return false}finally{ctx.restore()}
}
function drawTilePerformance(x,y){
  const s=ws(x,y),th=W.themeAt(world,x,y),wall=world.map[y][x]!==0,roomId=W.roomAt(world,x,y),room=world.rooms[roomId],variant=room?.variant||0,h=tileHash(x,y,variant+roomId);
  if(wall){
    ctx.fillStyle="#08060b";ctx.fillRect(s.x,s.y,C.tile,C.tile);
    ctx.fillStyle=th.wall;ctx.fillRect(s.x+1,s.y+1,C.tile-2,C.tile-2);
    const wallArt=h%31===0?lostSizzlerPixelAssets.wallTiles?.hole2:h%23===0?lostSizzlerPixelAssets.wallTiles?.hole1:lostSizzlerPixelAssets.wallTiles?.mid;
    const regional=r323DrawRegionalStone(s,h,r323WallOwner(world,x,y,room,W.roomAt),true);
    if(!regional&&!(Number(run?.floor||1)!==1&&drawR246Stone(s,r285WallMaterialRoom(x,y,room),true))&&wallArt?.complete&&wallArt.naturalWidth>=16){const alpha=ctx.globalAlpha;ctx.globalAlpha=.76;ctx.drawImage(wallArt,Math.round(s.x),Math.round(s.y),C.tile,C.tile);ctx.globalAlpha=alpha}
    if(!regional)applyFloorTilePalette(s,true);
    ctx.fillStyle="rgba(255,255,255,.035)";ctx.fillRect(s.x+2,s.y+2,C.tile-4,2);
    ctx.fillStyle="rgba(0,0,0,.24)";ctx.fillRect(s.x,s.y+C.tile-4,C.tile,4);
    if(room?.theme==="SPIDER_NEST")r269DrawWeb(s,h,true,0);
    if(regional)r324DrawArchitecture(s,x,y,room);
    return
  }
  ctx.fillStyle=(x+y+variant)%2?th.floor:th.alt;ctx.fillRect(s.x,s.y,C.tile,C.tile);
  const floorSet=lostSizzlerPixelAssets.floorTiles||[],floorArt=floorSet.length?floorSet[h%floorSet.length]:null;
  const regional=r323DrawRegionalStone(s,h,room,false);
  if(!regional&&!(Number(run?.floor||1)!==1&&drawR246Stone(s,room,false,h))&&!r286DrawQuietTechFloor(s,h,room)&&floorArt?.complete&&floorArt.naturalWidth>=16){const alpha=ctx.globalAlpha;ctx.globalAlpha=.82;ctx.drawImage(floorArt,Math.round(s.x),Math.round(s.y),C.tile,C.tile);ctx.globalAlpha=alpha}
  if(!regional)applyFloorTilePalette(s,false);
  if(room){
    const tint=room.sigilRoom?"rgba(185,120,255,.08)":room.voidRoom?"rgba(22,12,34,.16)":room.traderRoom?"rgba(255,216,90,.055)":room.sanctuary?"rgba(114,255,155,.05)":room.dangerous?"rgba(255,104,104,.045)":room.verminRoom?"rgba(155,97,52,.045)":null;
    if(tint){ctx.fillStyle=tint;ctx.fillRect(s.x,s.y,C.tile,C.tile)}
    const edge=x<=room.x+1||x>=room.x+room.w-2||y<=room.y+1||y>=room.y+room.h-2;
    if(edge){ctx.fillStyle="rgba(0,0,0,.10)";ctx.fillRect(s.x,s.y,C.tile,C.tile)}
    if(room.theme==="SPIDER_NEST")r269DrawWeb(s,h,false,r269WebEdges(world.map,x,y));
    drawR240Carpet(s,x,y,room,roomId);
  }
}
// R201: original, locally authored flagstone artwork. Existing room palette,
 // corridor marks and gameplay overlays remain above this single bitmap draw.
function drawDungeonPremiumFlagstone(s,h,room){
  if(Number(run?.floor||1)!==1||room&&(room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall))return false;
  const art=lostSizzlerPixelAssets.premiumThresholdFlagstones;
  if(!art?.complete||art.naturalWidth!==168||art.naturalHeight!==42)return false;
  const alpha=ctx.globalAlpha;
  try{
    ctx.globalAlpha=.82;
    ctx.drawImage(r296ThresholdRaster(art,168),((h>>>0)%4)*42,0,42,42,Math.round(s.x),Math.round(s.y),C.tile,C.tile);
    return true
  }catch(_){return false}finally{ctx.globalAlpha=alpha}
}
// R202: masonry courses are pre-authored pixels, not extra per-frame effects.
function drawDungeonPremiumMasonry(s,h,room){
  if(Number(run?.floor||1)!==1||room&&(room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall))return false;
  const art=lostSizzlerPixelAssets.premiumThresholdMasonry;
  if(!art?.complete||art.naturalWidth!==252||art.naturalHeight!==42)return false;
  const hash=h>>>0,cell=hash%31===0?5:hash%23===0?4:hash%4;
  const alpha=ctx.globalAlpha;
  try{
    ctx.globalAlpha=.88;
    ctx.drawImage(r296ThresholdRaster(art,252),cell*42,0,42,42,Math.round(s.x),Math.round(s.y),C.tile,C.tile);
    return true
  }catch(_){return false}finally{ctx.globalAlpha=alpha}
}
// R296: rasterise the two original threshold SVG atlases once. At most
// two 42px-high canvases (70,560 RGBA bytes); no per-tile allocation.
// If a canvas cannot be created, retain the original SVG rendering path.
const r296ThresholdRasterCache=new Map();
function r296ThresholdRaster(art,width){
  if(width!==168&&width!==252)return art;
  const prior=r296ThresholdRasterCache.get(width);
  if(prior?.source===art)return prior.canvas||art;
  if(prior?.canvas){prior.canvas.width=0;prior.canvas.height=0}
  const entry={source:art,canvas:null};r296ThresholdRasterCache.set(width,entry);
  if(typeof document==="undefined")return art;
  try{
    const atlas=document.createElement("canvas");atlas.width=width;atlas.height=42;
    const g=atlas.getContext("2d");if(!g)return art;
    g.imageSmoothingEnabled=false;g.drawImage(art,0,0,width,42);entry.canvas=atlas;
  }catch(_){}
  return entry.canvas||art;
}
// R205: rasterise the immutable 168px SVG once, not on every floor tile.
// One bounded 110.25 KiB RGBA canvas; no per-world or per-frame allocation.
// If the source or canvas cannot decode, keep the existing legacy floor fallback.
let r205BiomeRasterSource=null,r205BiomeRaster=null;
function rasterDungeonBiomeFloorR205(art){
  if(r205BiomeRasterSource===art)return r205BiomeRaster;
  if(r205BiomeRaster){r205BiomeRaster.width=0;r205BiomeRaster.height=0}
  r205BiomeRasterSource=art;r205BiomeRaster=null;
  try{
    const atlas=document.createElement("canvas");atlas.width=168;atlas.height=168;
    const g=atlas.getContext("2d");if(!g)return null;
    g.imageSmoothingEnabled=false;
    g.drawImage(art,0,0,168,168);
    r205BiomeRaster=atlas;
  }catch(_){return null}
  return r205BiomeRaster
}
// Existing room and world ownership, protected chambers and severe fallback remain.
function drawDungeonBiomeFloorR205(s,h,room){
  const floor=Number(run?.floor||1);
  if(!Number.isInteger(floor)||floor<2||floor>5||room&&(room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall))return false;
  const art=lostSizzlerPixelAssets.premiumBiomeFloorsR205;
  if(!art?.complete||art.naturalWidth!==168||art.naturalHeight!==168)return false;
  const atlas=rasterDungeonBiomeFloorR205(art);if(!atlas)return false;
  const alpha=ctx.globalAlpha;
  try{
    ctx.globalAlpha=.9;
    ctx.drawImage(atlas,((h>>>0)%4)*42,(floor-2)*42,42,42,Math.round(s.x),Math.round(s.y),C.tile,C.tile);
    return true
  }catch(_){return false}finally{ctx.globalAlpha=alpha}
}
// R207: later campaign material atlas, lazy request and one bounded raster.
let r207BiomeRasterSource=null,r207BiomeRaster=null;
function rasterDungeonBiomeFloorR207(art){
  if(r207BiomeRasterSource===art)return r207BiomeRaster;
  if(r207BiomeRaster){r207BiomeRaster.width=0;r207BiomeRaster.height=0}
  r207BiomeRasterSource=art;r207BiomeRaster=null;
  try{
    const atlas=document.createElement("canvas");atlas.width=168;atlas.height=420;
    const g=atlas.getContext("2d");if(!g)return null;
    g.imageSmoothingEnabled=false;g.drawImage(art,0,0,168,420);r207BiomeRaster=atlas;
  }catch(_){return null}
  return r207BiomeRaster
}
function drawDungeonBiomeFloorR207(s,h,room){
  const floor=Number(run?.floor||1);
  if(!Number.isInteger(floor)||floor<6||floor>15||room&&(room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall))return false;
  const art=lostSizzlerPixelAssets.premiumBiomeFloorsR207;
  if(!art?.complete||art.naturalWidth!==168||art.naturalHeight!==420)return false;
  const atlas=rasterDungeonBiomeFloorR207(art);if(!atlas)return false;
  const alpha=ctx.globalAlpha;
  try{
    ctx.globalAlpha=.9;
    ctx.drawImage(atlas,((h>>>0)%4)*42,(floor-6)*42,42,42,Math.round(s.x),Math.round(s.y),C.tile,C.tile);
    return true
  }catch(_){return false}finally{ctx.globalAlpha=alpha}
}
// R209: campaign-specific wall faces, separate from collision and relief ownership.
let r209MasonryRasterSource=null,r209MasonryRaster=null;
function rasterDungeonBiomeMasonryR209(art){
  if(r209MasonryRasterSource===art)return r209MasonryRaster;
  if(r209MasonryRaster){r209MasonryRaster.width=0;r209MasonryRaster.height=0}
  r209MasonryRasterSource=art;r209MasonryRaster=null;
  try{
    const atlas=document.createElement("canvas");atlas.width=252;atlas.height=588;
    const g=atlas.getContext("2d");if(!g)return null;
    g.imageSmoothingEnabled=false;g.drawImage(art,0,0,252,588);r209MasonryRaster=atlas;
  }catch(_){return null}
  return r209MasonryRaster
}
function drawDungeonBiomeMasonryR209(s,h,room){
  const floor=Number(run?.floor||1);
  if(!Number.isInteger(floor)||floor<2||floor>15||room&&(room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall))return false;
  const art=lostSizzlerPixelAssets.premiumBiomeMasonryR209;
  if(!art?.complete||art.naturalWidth!==252||art.naturalHeight!==588)return false;
  const atlas=rasterDungeonBiomeMasonryR209(art);if(!atlas)return false;
  const hash=h>>>0,cell=hash%31===0?5:hash%23===0?4:hash%4,alpha=ctx.globalAlpha;
  try{
    ctx.globalAlpha=.88;
    ctx.drawImage(atlas,cell*42,(floor-2)*42,42,42,Math.round(s.x),Math.round(s.y),C.tile,C.tile);
    return true
  }catch(_){return false}finally{ctx.globalAlpha=alpha}
}
// Use original artist stone wear for ordinary room signatures, instead of
// a repeated luminous nine-tile stamp. Special rooms retain their own art.
function r286RoomStoneSignature(s,x,y,room,floor,tiles=lostSizzlerPixelAssets.floorTiles){
  if(!room||floor<2||room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall)return false;
  const cx=Math.floor(room.x+room.w/2),cy=Math.floor(room.y+room.h/2),dx=x-cx,dy=y-cy;
  const sig=(Number(room.signature??room.id)||0)>>>0,axis=sig%2;
  if(Math.abs(dx)+Math.abs(dy)>1)return true;
  if((dx||dy)&&(axis===0?dy!==0:dx!==0))return true;
  // The central slab and at most two adjacent worn slabs share a room seed.
  const index=dx===0&&dy===0?1+sig%3:5+((sig>>>3)%3),art=tiles?.[index];
  if(!art?.complete||art.naturalWidth<16||art.naturalHeight<16)return true;
  const left=Math.round(s.x),top=Math.round(s.y),w=Math.round(s.x+C.tile)-left,h=Math.round(s.y+C.tile)-top;
  if(w<=0||h<=0)return true;
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;ctx.globalAlpha*=dx===0&&dy===0?.40:.23;
    ctx.drawImage(art,left,top,w,h);
  }catch(_){/* An undecoded optional slab must never obscure the base floor. */}finally{ctx.restore()}
  return true;
}
function drawTile(x,y){
  const s=ws(x,y),th=W.themeAt(world,x,y),wall=world.map[y][x]!==0,roomId=W.roomAt(world,x,y),room=world.rooms[roomId],variant=room?.variant||0;
  if(wall){
    const h=tileHash(x,y,variant),course=(y+h%2)%2,theme=room?.theme||"WARP_GALLERY";ctx.fillStyle="#08060b";ctx.fillRect(s.x,s.y,C.tile,C.tile);ctx.fillStyle=th.wall;ctx.fillRect(s.x+1,s.y+1,C.tile-2,C.tile-2);
    const wallArt=h%31===0?lostSizzlerPixelAssets.wallTiles?.hole2:h%23===0?lostSizzlerPixelAssets.wallTiles?.hole1:lostSizzlerPixelAssets.wallTiles?.mid;
    const regional=r323DrawRegionalStone(s,h,r323WallOwner(world,x,y,room,W.roomAt),true);
    const artistMasonry=regional||Number(run?.floor||1)!==1&&drawR246Stone(s,r285WallMaterialRoom(x,y,room),true);
    const premiumMasonry=artistMasonry||drawDungeonPremiumMasonry(s,h,room)||drawDungeonBiomeMasonryR209(s,h,room);
    if(!premiumMasonry&&wallArt?.complete&&wallArt.naturalWidth>=16){const alpha=ctx.globalAlpha;ctx.globalAlpha=.72;ctx.drawImage(wallArt,Math.round(s.x),Math.round(s.y),C.tile,C.tile);ctx.globalAlpha=alpha}
    if(!regional)applyFloorTilePalette(s,true);
    if(!premiumMasonry){
    // Deep blockwork: inset courses, mortar, chipped corners and directional bevels.
    ctx.fillStyle="rgba(255,255,255,.075)";ctx.fillRect(s.x+2,s.y+2,C.tile-4,3);ctx.fillRect(s.x+2,s.y+5,2,C.tile-9);ctx.fillStyle="rgba(0,0,0,.34)";ctx.fillRect(s.x+C.tile-5,s.y+5,4,C.tile-6);ctx.fillRect(s.x+5,s.y+C.tile-5,C.tile-9,4);
    ctx.strokeStyle="rgba(8,5,12,.52)";ctx.lineWidth=2;for(let row=0;row<2;row++){const yy=s.y+9+row*16,offset=(row+course)%2?10:-6;ctx.beginPath();ctx.moveTo(s.x+2,yy);ctx.lineTo(s.x+C.tile-3,yy);ctx.stroke();for(let joint=offset;joint<C.tile;joint+=21){ctx.beginPath();ctx.moveTo(s.x+joint,yy);ctx.lineTo(s.x+joint,yy+15);ctx.stroke()}}
    // Individual brick staining breaks the old single-colour wall read. The
    // medieval rooms favour warm ochre, burgundy, moss and soot while the C64
    // rooms retain their neon accents underneath the masonry treatment.
    const medieval=["IRON_KEEP","MOSS_CRYPT","EMBER_DUNGEON","BLOOD_CITADEL","SPIDER_NEST"].includes(theme),brickPalette=theme==="MOSS_CRYPT"?["#7f8152","#51613f","#8b7048","#394b37"]:theme==="EMBER_DUNGEON"?["#9a4732","#723124","#b16038","#4e2722"]:theme==="BLOOD_CITADEL"?["#8f2632","#651923","#b33a45","#451219"]:theme==="IRON_KEEP"?["#8a5a3f","#6f3e35","#a6784e","#4c3430"]:theme==="SPIDER_NEST"?["#554758","#382f3e","#70626f","#29242e"]:[th.hi,th.wall,"#6c475d","#3d4f58"];
    ctx.save();ctx.globalAlpha=medieval?.28:.11;for(let row=0;row<2;row++){const yy=s.y+10+row*16,offset=(row+course)%2?-6:10;for(let joint=offset;joint<C.tile;joint+=21){ctx.fillStyle=brickPalette[(h+row+joint)%brickPalette.length];ctx.fillRect(s.x+Math.max(3,joint+2),yy+2,Math.min(17,C.tile-joint-6),11)}}ctx.restore();
    ctx.strokeStyle="rgba(255,255,255,.035)";ctx.lineWidth=1;ctx.strokeRect(s.x+5,s.y+6,C.tile-10,C.tile-11);
    if(h%5===0){ctx.fillStyle="rgba(0,0,0,.28)";ctx.fillRect(s.x+5+(h%23),s.y+7+((h>>>4)%24),3+(h%5),2);ctx.fillStyle=th.hi+"45";ctx.fillRect(s.x+6+(h%23),s.y+7+((h>>>4)%24),2,1)}
    if(h%11===0){ctx.strokeStyle="rgba(8,4,12,.68)";ctx.lineWidth=1.4;ctx.beginPath();const sx=s.x+7+(h%25),sy=s.y+5+((h>>>7)%18);ctx.moveTo(sx,sy);ctx.lineTo(sx-3,sy+7);ctx.lineTo(sx+2,sy+12);ctx.lineTo(sx-2,sy+19);ctx.stroke()}
    }
    // Theme-specific wall hardware keeps rooms materially distinct.
    if(!regional){
    if(theme==="SID_REACTOR"||theme==="1541_WORKSHOP"){ctx.fillStyle="#77818d";for(const [rx,ry] of [[6,7],[C.tile-9,7],[6,C.tile-10],[C.tile-9,C.tile-10]])ctx.fillRect(s.x+rx,s.y+ry,3,3);ctx.strokeStyle=th.accent+"70";ctx.beginPath();ctx.moveTo(s.x+8,s.y+C.tile/2);ctx.lineTo(s.x+C.tile-8,s.y+C.tile/2);ctx.stroke()}
    else if(theme==="C64_ARCHIVE"||theme==="TAPE_STORE"){ctx.fillStyle="rgba(11,8,16,.5)";ctx.fillRect(s.x+8,s.y+12,C.tile-16,14);ctx.strokeStyle=th.accent+"62";ctx.strokeRect(s.x+9,s.y+13,C.tile-18,12);ctx.fillStyle=th.accent+"75";ctx.fillRect(s.x+13,s.y+17,5,4);ctx.fillRect(s.x+C.tile-18,s.y+17,5,4)}
    else if(theme==="ZZAP_LIBRARY"){for(let bx=7;bx<C.tile-6;bx+=6){ctx.fillStyle=["#6c2f3d","#345e78","#8a6930","#4e7041"][(bx+h)%4];ctx.fillRect(s.x+bx,s.y+11,4,18-(bx%3)*2)}ctx.fillStyle="#a47736";ctx.fillRect(s.x+5,s.y+28,C.tile-10,3)}
    else if(theme==="WARP_GALLERY"||theme==="MODEM_EXCHANGE"){ctx.strokeStyle=th.accent+"72";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(s.x+7,s.y+31);ctx.lineTo(s.x+14,s.y+20);ctx.lineTo(s.x+22,s.y+25);ctx.lineTo(s.x+34,s.y+9);ctx.stroke();for(const [nx,ny] of [[7,31],[14,20],[22,25],[34,9]]){ctx.fillStyle=th.accent;ctx.fillRect(s.x+nx-1,s.y+ny-1,3,3)}}
    else if(["IRON_KEEP","MOSS_CRYPT","EMBER_DUNGEON","BLOOD_CITADEL"].includes(theme)){ctx.strokeStyle="rgba(20,12,10,.72)";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(s.x+6,s.y+8);ctx.lineTo(s.x+C.tile-6,s.y+C.tile-8);ctx.stroke();ctx.fillStyle="#332821";ctx.fillRect(s.x+5,s.y+5,5,5);ctx.fillRect(s.x+C.tile-10,s.y+C.tile-10,5,5);ctx.fillStyle=th.accent+"70";ctx.fillRect(s.x+7,s.y+7,2,2);ctx.fillRect(s.x+C.tile-9,s.y+C.tile-9,2,2)}
    else if(theme==="SPIDER_NEST"&&!r269DrawWeb(s,h,true,0)){ctx.strokeStyle="rgba(225,232,244,.34)";ctx.lineWidth=1;const cx=s.x+C.tile/2,cy=s.y+C.tile/2;for(let n=0;n<5;n++){const a=n*Math.PI/4;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a)*22,cy+Math.sin(a)*22);ctx.stroke()}ctx.beginPath();ctx.arc(cx,cy,8,0,Math.PI*2);ctx.arc(cx,cy,15,0,Math.PI*2);ctx.stroke()}
    drawCampaignSurfaceWear(s,h,true,room,theme);
    }else if(theme==="SPIDER_NEST")r269DrawWeb(s,h,true,0);
    drawDungeonStoneRelief(s,x,y,h);
    if(regional)r324DrawArchitecture(s,x,y,room);
    return;
  }
  const h=tileHash(x,y,variant+roomId),theme=room?.theme||"WARP_GALLERY";ctx.fillStyle=(x+y+variant)%2?th.floor:th.alt;ctx.fillRect(s.x,s.y,C.tile,C.tile);
  const floorSet=lostSizzlerPixelAssets.floorTiles||[],floorArt=floorSet.length?floorSet[h%floorSet.length]:null;
  // Retain the original R201 rich Floor 1 flagstone pilot; R285 replaces eligible later-floor materials.
  const regional=r323DrawRegionalStone(s,h,room,false);
  const artistStone=regional||Number(run?.floor||1)!==1&&drawR246Stone(s,room,false,h);
  const premiumBiomeFloor=artistStone||r286DrawQuietTechFloor(s,h,room)||drawDungeonBiomeFloorR205(s,h,room)||drawDungeonBiomeFloorR207(s,h,room);
  const thresholdFlagstone=drawDungeonPremiumFlagstone(s,h,room);
  if(!thresholdFlagstone&&floorArt?.complete&&floorArt.naturalWidth>=16&&!premiumBiomeFloor){const alpha=ctx.globalAlpha;ctx.globalAlpha=.78;ctx.drawImage(floorArt,Math.round(s.x),Math.round(s.y),C.tile,C.tile);ctx.globalAlpha=alpha}
  if(!regional)applyFloorTilePalette(s,false);
  // R296: both R201 and later artist atlases have seams and grain baked in.
  // Do not redraw the eight legacy bevel/grain operations per authored tile.
  if(!premiumBiomeFloor&&!thresholdFlagstone){
  ctx.fillStyle="rgba(255,255,255,.035)";ctx.fillRect(s.x+2,s.y+2,C.tile-5,2);ctx.fillRect(s.x+2,s.y+4,2,C.tile-7);ctx.fillStyle="rgba(0,0,0,.18)";ctx.fillRect(s.x,s.y+C.tile-4,C.tile,4);ctx.fillRect(s.x+C.tile-4,s.y,4,C.tile);ctx.strokeStyle="rgba(0,0,0,.22)";ctx.lineWidth=1;ctx.strokeRect(s.x+.5,s.y+.5,C.tile-1,C.tile-1);
  for(let grain=0;grain<3;grain++){const gx=4+((h>>>(grain*5))%(C.tile-9)),gy=5+((h>>>(grain*7+3))%(C.tile-10));ctx.fillStyle=grain===0?"rgba(255,255,255,.035)":"rgba(0,0,0,.07)";ctx.fillRect(s.x+gx,s.y+gy,1+(h>>grain)%3,1)}
  }
  if(roomId<0)drawCorridorDetail(s,x,y,h,th);
  if(!regional&&h%9===0){ctx.strokeStyle="rgba(7,4,10,.38)";ctx.beginPath();ctx.moveTo(s.x+5+(h%8),s.y+9);ctx.lineTo(s.x+17,s.y+18);ctx.lineTo(s.x+13+(h%11),s.y+30);ctx.stroke();ctx.strokeStyle=th.hi+"22";ctx.beginPath();ctx.moveTo(s.x+6+(h%8),s.y+9);ctx.lineTo(s.x+18,s.y+18);ctx.stroke()}
  if(!regional&&h%13===0){ctx.fillStyle="rgba(8,4,12,.16)";ctx.beginPath();ctx.ellipse(s.x+10+(h%22),s.y+9+((h>>>6)%20),6+(h%4),3+(h%3),0,0,Math.PI*2);ctx.fill()}
  if(!artistStone&&["IRON_KEEP","MOSS_CRYPT","EMBER_DUNGEON"].includes(theme)){ctx.strokeStyle="rgba(14,8,7,.44)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(s.x+3,s.y+C.tile/2);ctx.lineTo(s.x+C.tile-3,s.y+C.tile/2);ctx.moveTo(s.x+C.tile/2,s.y+3);ctx.lineTo(s.x+C.tile/2,s.y+C.tile-3);ctx.stroke();ctx.fillStyle=th.hi+"28";ctx.fillRect(s.x+4,s.y+4,C.tile/2-7,C.tile/2-7);ctx.fillRect(s.x+C.tile/2+2,s.y+C.tile/2+2,C.tile/2-6,C.tile/2-6)}
  if(theme==="SPIDER_NEST"&&!r269DrawWeb(s,h,false,r269WebEdges(world.map,x,y))){ctx.fillStyle="rgba(2,2,4,.30)";ctx.beginPath();ctx.ellipse(s.x+C.tile/2,s.y+C.tile/2,12+(h%7),5+(h%4),(h%6)*.25,0,Math.PI*2);ctx.fill();ctx.strokeStyle="rgba(225,232,244,.19)";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(s.x+2,s.y+4);ctx.quadraticCurveTo(s.x+C.tile/2,s.y+C.tile/2,s.x+C.tile-3,s.y+7);ctx.moveTo(s.x+5,s.y+C.tile-3);ctx.quadraticCurveTo(s.x+C.tile/2,s.y+C.tile/2,s.x+C.tile-4,s.y+8);ctx.stroke()}
  ctx.fillStyle=th.accent+"18";const code=(x*31+y*17+roomId*7+variant*11)%41;
  if(!regional){
  if(theme==="SID_REACTOR"&&code%5===0){ctx.strokeStyle=th.accent+"55";ctx.beginPath();ctx.moveTo(s.x+5,s.y+7);ctx.lineTo(s.x+18,s.y+7);ctx.lineTo(s.x+18,s.y+18);ctx.lineTo(s.x+34,s.y+18);ctx.stroke();ctx.fillStyle=th.accent+"88";ctx.fillRect(s.x+16,s.y+16,4,4)}
  else if(theme==="ARMOURY"&&code%6===0){ctx.strokeStyle="rgba(180,190,205,.2)";ctx.strokeRect(s.x+6,s.y+6,C.tile-12,C.tile-12);ctx.fillStyle="#8a6a35";for(const [rx,ry] of [[7,7],[C.tile-9,7],[7,C.tile-9],[C.tile-9,C.tile-9]])ctx.fillRect(s.x+rx,s.y+ry,2,2)}
  else if(theme==="WARP_GALLERY"&&code%4===0){ctx.strokeStyle=th.accent+"48";ctx.beginPath();ctx.arc(s.x+C.tile/2,s.y+C.tile/2,10+(h%5),0,Math.PI*2);ctx.stroke()}
  if(variant===0&&code%11===0)ctx.fillRect(s.x+4,s.y+C.tile/2,C.tile-8,1);
  if(variant===1&&code%9===0){ctx.strokeStyle=th.accent+"22";ctx.strokeRect(s.x+5,s.y+5,C.tile-10,C.tile-10)}
  if(variant===2&&code%7===0){ctx.fillRect(s.x+6,s.y+6,3,3);ctx.fillRect(s.x+C.tile-9,s.y+C.tile-9,3,3)}
  if(variant===3&&code%13===0){ctx.fillRect(s.x+3,s.y+3,C.tile-6,2);ctx.fillRect(s.x+3,s.y+C.tile-5,C.tile-6,2)}
  if(variant===4&&code%8===0){ctx.beginPath();ctx.arc(s.x+C.tile/2,s.y+C.tile/2,5,0,Math.PI*2);ctx.fill()}
  if(variant===5&&code%10===0){ctx.fillRect(s.x+C.tile/2-1,s.y+4,2,C.tile-8);ctx.fillRect(s.x+4,s.y+C.tile/2-1,C.tile-8,2)}
  if(variant===6&&code%12===0){ctx.fillRect(s.x+5,s.y+5,4,4);ctx.fillRect(s.x+C.tile-9,s.y+5,4,4)}
  }
  if(room){
    const tint=room.sigilRoom?"rgba(185,120,255,.105)":room.voidRoom?"rgba(22,12,34,.22)":room.traderRoom?"rgba(255,216,90,.075)":room.sanctuary?"rgba(114,255,155,.065)":room.dangerous?"rgba(255,104,104,.055)":room.verminRoom?"rgba(155,97,52,.06)":null;if(tint){ctx.fillStyle=tint;ctx.fillRect(s.x,s.y,C.tile,C.tile)}
    const edge=x<=room.x+1||x>=room.x+room.w-2||y<=room.y+1||y>=room.y+room.h-2;if(edge){ctx.fillStyle="rgba(0,0,0,.12)";ctx.fillRect(s.x,s.y,C.tile,C.tile)}
    drawR240Carpet(s,x,y,room,roomId);
  }
  // R124: stone walls cast a thin, cool, static contact shadow onto the
  // neighbouring flagstones. Decorative wear belongs underneath actors,
  // loot and fog and uses no extra assets, gradients or animation state.
  if(room){
    const northWall=world.map[y-1]?.[x]!==0,westWall=world.map[y]?.[x-1]!==0,
      southWall=world.map[y+1]?.[x]!==0,eastWall=world.map[y]?.[x+1]!==0;
    if(northWall||westWall||southWall||eastWall){
      ctx.fillStyle="rgba(5,9,14,.24)";
      if(northWall)ctx.fillRect(s.x+2,s.y+2,C.tile-4,7);
      if(westWall)ctx.fillRect(s.x+2,s.y+2,7,C.tile-4);
      if(southWall)ctx.fillRect(s.x+2,s.y+C.tile-8,C.tile-4,6);
      if(eastWall)ctx.fillRect(s.x+C.tile-8,s.y+2,6,C.tile-4);
      // Moss grows along shaded mortar in the crypt; the first floor has
      // sparse mineral stains instead. Both patterns are seeded, not animated.
      if(theme==="MOSS_CRYPT"&&h%4===0){
        const mx=westWall?4:eastWall?C.tile-12:9+(h%19),
          my=northWall?5:southWall?C.tile-10:9+((h>>>6)%20);
        ctx.fillStyle="rgba(43,99,54,.48)";ctx.fillRect(s.x+mx,s.y+my,8,3);
        ctx.fillStyle="rgba(142,162,83,.42)";ctx.fillRect(s.x+mx+2,s.y+my-1,4,2);
        ctx.fillStyle="rgba(29,71,43,.42)";ctx.fillRect(s.x+mx+5,s.y+my+3,3,2);
      }else if(Number(run?.floor)===1&&h%6===0){
        const mx=westWall?5:eastWall?C.tile-10:8+(h%19),
          my=northWall?6:southWall?C.tile-9:8+((h>>>7)%20);
        ctx.fillStyle="rgba(89,114,110,.30)";ctx.fillRect(s.x+mx,s.y+my,7,2);
        ctx.fillStyle="rgba(12,25,28,.30)";ctx.fillRect(s.x+mx+2,s.y+my+2,4,1);
      }
    }
  }
  if(!regional)drawCampaignSurfaceWear(s,h,false,room,theme);
  // Ordinary later rooms use artist stone wear, while special rooms retain their established signature.
  if(!regional&&room&&!r286RoomStoneSignature(s,x,y,room,Number(run?.floor||1))){
    const cx=Math.floor(room.x+room.w/2),cy=Math.floor(room.y+room.h/2),sig=room.signature??room.id;
    const dx=x-cx,dy=y-cy;
    if(Math.abs(dx)<=1&&Math.abs(dy)<=1){
      ctx.fillStyle=th.accent+((sig%3===0)?"26":"1c");
      if((sig+dx*7+dy*11)%2===0)ctx.fillRect(s.x+4,s.y+4,C.tile-8,C.tile-8);
      ctx.strokeStyle=th.accent+"42";ctx.lineWidth=1;
      if(sig%4===0)ctx.strokeRect(s.x+6,s.y+6,C.tile-12,C.tile-12);
      else if(sig%4===1){ctx.beginPath();ctx.moveTo(s.x+4,s.y+C.tile/2);ctx.lineTo(s.x+C.tile-4,s.y+C.tile/2);ctx.stroke()}
      else if(sig%4===2){ctx.beginPath();ctx.moveTo(s.x+C.tile/2,s.y+4);ctx.lineTo(s.x+C.tile/2,s.y+C.tile-4);ctx.stroke()}
      else{ctx.beginPath();ctx.moveTo(s.x+5,s.y+5);ctx.lineTo(s.x+C.tile-5,s.y+C.tile-5);ctx.moveTo(s.x+C.tile-5,s.y+5);ctx.lineTo(s.x+5,s.y+C.tile-5);ctx.stroke()}
    }
  }
}
function secretWallTheme(d){
  // A hidden passage must visually continue the solid masonry beside it. Prefer
  // wall cells on the same wall run; only fall back to a room theme if no solid
  // neighbour exists (an unusual generation edge case).
  const along=d.orientation==="horizontal"?[[1,0],[-1,0]]:[[0,1],[0,-1]],all=[[1,0],[-1,0],[0,1],[0,-1]];
  for(const [dx,dy] of [...along,...all]){const x=d.x+dx,y=d.y+dy;if(world.map[y]?.[x]===1)return W.themeAt(world,x,y)}
  const candidates=[];for(const [dx,dy] of all){const x=d.x+dx,y=d.y+dy;if(world.map[y]?.[x]!==0)continue;const roomId=W.roomAt(world,x,y),room=world.rooms[roomId];candidates.push({x,y,score:room&&!room.optional?0:room?1:2})}
  candidates.sort((a,b)=>a.score-b.score);const q=candidates[0];return q?W.themeAt(world,q.x,q.y):W.themes.WARP_GALLERY
}
function drawSecretWall(d,s){
  const th=secretWallTheme(d),h=tileHash(d.x,d.y,Number(d.roomId||0));
  ctx.save();ctx.imageSmoothingEnabled=false;
  ctx.fillStyle="#08060b";ctx.fillRect(s.x,s.y,C.tile,C.tile);
  ctx.fillStyle=th.wall;ctx.fillRect(s.x+1,s.y+1,C.tile-2,C.tile-2);
  const owner=r324SecretWallOwner(world,d,W.roomAt),regional=r323DrawRegionalStone(s,tileHash(d.x,d.y,-1),owner,true);
  const wallArt=lostSizzlerPixelAssets.wallTiles?.mid;
  if(!regional&&wallArt?.complete&&wallArt.naturalWidth>=16){ctx.globalAlpha=.76;ctx.drawImage(wallArt,Math.round(s.x),Math.round(s.y),C.tile,C.tile);ctx.globalAlpha=1}
  if(!regional)applyFloorTilePalette(s,true);
  if(!regional){
  // Build the same block rhythm as surrounding masonry so a hidden passage
  // cannot read as a painted square sitting in the room.
  const rows=4,brickH=Math.max(5,Math.floor((C.tile-4)/rows));
  for(let row=0;row<rows;row++){
    const y=s.y+2+row*brickH,offset=(row+h)%2?Math.floor(C.tile*.18):0;
    ctx.strokeStyle="rgba(8,5,11,.48)";ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(s.x+2,y);ctx.lineTo(s.x+C.tile-2,y);ctx.stroke();
    for(let x=s.x+5-offset;x<s.x+C.tile-3;x+=Math.max(10,Math.floor(C.tile*.42))){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,Math.min(s.y+C.tile-2,y+brickH));ctx.stroke()}
  }
  ctx.fillStyle="rgba(255,255,255,.08)";ctx.fillRect(s.x+3,s.y+3,C.tile-6,1);
  }
  // While truly hidden the wall is visually identical to ordinary masonry.
  // Once discovered but not yet open, restrained cracks give the player useful
  // feedback without turning the secret into an obvious purple door.
  if(!d.hidden||d.discovered){
    ctx.globalAlpha=.42;ctx.strokeStyle="rgba(18,11,22,.95)";ctx.lineWidth=1.2;ctx.lineCap="round";ctx.beginPath();const cx=s.x+C.tile/2,cy=s.y+C.tile/2;
    if(d.orientation==="horizontal"){ctx.moveTo(s.x+8,cy-3);ctx.lineTo(cx-7,cy);ctx.lineTo(cx-3,cy-4);ctx.moveTo(cx+2,cy+3);ctx.lineTo(cx+6,cy-1);ctx.lineTo(s.x+C.tile-8,cy+1)}
    else{ctx.moveTo(cx-3,s.y+8);ctx.lineTo(cx,cy-7);ctx.lineTo(cx-4,cy-3);ctx.moveTo(cx+3,cy+2);ctx.lineTo(cx-1,cy+6);ctx.lineTo(cx+1,s.y+C.tile-8)}
    ctx.stroke();ctx.globalAlpha=1
  }
  ctx.restore()
}
function drawDoorAsset(d,s,eased,lockedCol,now){
  const closed=lostSizzlerPixelAssets.doorLeafClosed,open=lostSizzlerPixelAssets.doorLeafOpen;
  const ready=closed?.complete&&closed.naturalWidth>=16&&closed.naturalHeight>=16&&open?.complete&&open.naturalWidth>=16&&open.naturalHeight>=16;
  if(!ready||d.type==="secret")return false;
  const horizontal=d.orientation==="horizontal",state=d.open?"open":d.opening?"opening":"closed",cx=s.x+C.tile/2,cy=s.y+C.tile/2,size=C.tile,th=secretWallTheme(d);
  ctx.save();try{ctx.imageSmoothingEnabled=false;ctx.translate(Math.round(cx),Math.round(cy));
  // Normalise every doorway to the same local orientation, then rotate the
  // complete masonry/leaf assembly for east-west walls.
  if(!horizontal)ctx.rotate(Math.PI/2);
  const half=size/2,jamb=Math.max(3,Math.round(size*.17)),lintel=Math.max(4,Math.round(size*.19)),unit=Math.max(1,Math.round(size*.038));
  ctx.beginPath();ctx.rect(-half,-half,size,size);ctx.clip();
  const inheritedAlpha=ctx.globalAlpha;
  // Deep threshold and recess: even an open door remains visibly cut through a wall.
  ctx.fillStyle="#050408";ctx.fillRect(-half+2,-half+3,size-4,size-6);
  ctx.fillStyle="rgba(0,0,0,.62)";ctx.fillRect(-half+jamb,-half+lintel,size-jamb*2,size-lintel-3);
  ctx.shadowColor=d.locked?lockedCol:"rgba(214,157,82,.38)";ctx.shadowBlur=d.locked?11:6;
  // Slide the original closed leaf behind the masonry in the existing opening
  // interval. The authored open image remains the revealed passage surface.
  // Reduced motion uses a stable halfway pose until the authoritative open flag.
  const still=dungeonReducedMotion()||!dungeonRenderRichFx();
  const travel=state==="opening"?(still?.5:Math.max(0,Math.min(1,eased))):state==="open"?1:0;
  if(state==="closed")ctx.drawImage(closed,-half,-half,size,size);
  else{
    ctx.drawImage(open,-half,-half,size,size);
    if(state==="opening"&&travel<1){
      ctx.save();try{
        ctx.beginPath();ctx.rect(-half+jamb,-half+lintel,size-jamb*2,size-lintel-unit*2);ctx.clip();
        const shift=Math.round(travel*(size-jamb));
        ctx.drawImage(closed,-half-shift,-half,size,size);
      }finally{ctx.restore()}
    }
  }
  ctx.globalAlpha=inheritedAlpha;ctx.shadowBlur=0;
  // Masonry jambs and lintel make the sprite read as architecture rather than
  // an object placed on the floor. Their palette is sampled from the adjoining wall.
  ctx.fillStyle=th.wall;ctx.fillRect(-half,-half,jamb,size);ctx.fillRect(half-jamb,-half,jamb,size);ctx.fillRect(-half,-half,size,lintel);
  ctx.fillStyle=th.hi;ctx.fillRect(-half+jamb-2,-half+2,2,size-5);ctx.fillRect(half-jamb,-half+2,2,size-5);ctx.fillRect(-half+2,-half+lintel-2,size-4,2);
  ctx.fillStyle="rgba(0,0,0,.34)";ctx.fillRect(-half+jamb,-half+lintel,3,size-lintel-3);ctx.fillRect(half-jamb-3,-half+lintel,3,size-lintel-3);
  // Existing masonry palette and tile-scaled mortar seams, with a stepped
  // lintel/keystone rather than a featureless horizontal strip.
  ctx.fillStyle="rgba(14,12,17,.44)";
  for(const y of [-half+size*.36,-half+size*.68]){
    ctx.fillRect(-half,Math.round(y),jamb,unit);ctx.fillRect(half-jamb,Math.round(y),jamb,unit);
  }
  ctx.fillStyle=th.hi;
  for(const x of [-half+jamb,half-jamb*2])ctx.fillRect(Math.round(x),-half+lintel-unit,jamb,unit);
  ctx.fillStyle="rgba(194,174,142,.40)";
  ctx.beginPath();ctx.moveTo(-size*.11,-half+unit);ctx.lineTo(size*.11,-half+unit);ctx.lineTo(size*.075,-half+lintel+unit);ctx.lineTo(-size*.075,-half+lintel+unit);ctx.closePath();ctx.fill();
  // Stepped threshold and worn hinge plates give the existing moving
  // artist door an architectural frame without changing its travel.
  const trackWidth=size-jamb*2;
  ctx.fillStyle="rgba(0,0,0,.30)";ctx.fillRect(-half+jamb,half-unit*5,trackWidth,unit);
  ctx.fillStyle="rgba(155,139,116,.32)";
  for(const side of [-1,1]){
    const xx=side<0?-half+jamb-unit:half-jamb;
    for(const v of [.39,.69]){
      const yy=-half+size*v;
      ctx.fillRect(xx-unit*.5,yy-unit*1.5,unit*1.5,unit*3);
      ctx.fillStyle="#312d2b";ctx.fillRect(xx,yy,unit,unit);
      ctx.fillStyle="rgba(155,139,116,.32)";
    }
  }
  ctx.fillStyle="rgba(196,184,160,.32)";ctx.fillRect(-half+jamb,half-unit*4,size-jamb*2,unit);
  ctx.fillStyle="#171219";ctx.fillRect(-half+jamb,half-4,size-jamb*2,4);
  ctx.fillStyle=th.hi;ctx.globalAlpha=.48;ctx.fillRect(-half+jamb+2,half-5,size-jamb*2-4,1);ctx.globalAlpha=1;
  // Use carved regional jambs without covering the moving leaf or lock cue.
  const frame=d.type==="room"&&!d.sigilGate&&!d.hidden&&r323StoneEligible(world.rooms?.[d.roomId])?r324ArchitectureCanvas(Number(run?.floor||1),"frame"):null;
  if(frame){ctx.globalAlpha=inheritedAlpha;ctx.drawImage(frame,-half,-half,size,size)}
  if(d.locked){
    ctx.strokeStyle=lockedCol;ctx.lineWidth=2;ctx.globalAlpha=.82;ctx.strokeRect(-half+jamb+2,-half+lintel+2,size-jamb*2-4,size-lintel-8);ctx.globalAlpha=1;
    ctx.fillStyle=lockedCol;ctx.fillRect(-3,-2,6,8);ctx.fillStyle="#21171d";ctx.fillRect(-1,1,2,4);
  }
  if(state==="opening"&&!still){
    // Door dust drifts out from the sliding track, fading smoothly.
    for(let n=0;n<6;n++){
      const p=Math.max(0,Math.min(1,travel)),u=((n*37+Math.abs(d.x||0)*13)%97)/97;
      const px=-half+jamb+trackWidth*(.12+.76*u)+Math.sin(p*3+n)*size*.035;
      const py=half-unit*5-p*size*(.16+n%3*.045);
      ctx.globalAlpha=inheritedAlpha*Math.sin(Math.PI*p)*(.21-n*.015);
      ctx.fillStyle=n%2?th.hi:"#b5a48c";ctx.beginPath();
      ctx.ellipse(px,py,Math.max(.65,size*(.018+p*.018)),Math.max(.45,size*(.012+p*.009)),0,0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=inheritedAlpha
  }
  }catch(_){return false}finally{ctx.restore()}
  doorRenderDiagnostics.assetFrames++;doorRenderDiagnostics.lastMode="r84-framed-door";doorRenderDiagnostics.lastOrientation=horizontal?"horizontal":"vertical";doorRenderDiagnostics.lastState=state;doorRenderDiagnostics.lastAt=now;
  return true
}
function drawDoors(){
  const now=performance.now();
  for(const d of host.doors||[]){
    if(!tileInRenderView(d.x,d.y,2))continue;
    const s=ws(d.x,d.y);
    // Closed secret doors remain ordinary wall masonry whether hidden, discovered or unlocked.
    if(d.type==="secret"&&!d.open&&!d.opening){drawSecretWall(d,s);continue}
    const duration=Math.max(1,(d.openAt||0)-(d.openingStart||0)),progress=d.open?1:d.opening?Math.max(0,Math.min(1,(now-(d.openingStart||now))/duration)):0,eased=.5-Math.cos(progress*Math.PI)/2,lockedCol=d.sigilGate?P.purple:d.type==="switch"?P.cyan:d.type==="bronze"?P.gold:"#c05d84";
    const base=d.type==="room"?"#754624":d.type==="switch"?"#59452f":d.type==="secret"?"#50405c":"#86572d";ctx.save();ctx.shadowColor=d.locked?lockedCol:"rgba(214,157,82,.34)";ctx.shadowBlur=d.locked?10:5;ctx.lineCap="square";
    if(d.type==="secret"){
      const slide=(C.tile-5)*eased,th=secretWallTheme(d);ctx.fillStyle=th.wall;ctx.strokeStyle=th.hi;ctx.lineWidth=2;
      if(d.orientation==="horizontal"){const y=d.side==="north"?s.y+1:d.side==="south"?s.y+C.tile-8:s.y+C.tile/2-4,dir=d.side==="north"?-1:d.side==="south"?1:(((d.x+d.y)%2)?1:-1);ctx.fillRect(s.x+3,y+dir*slide,C.tile-6,8);ctx.strokeRect(s.x+3,y+dir*slide,C.tile-6,8)}
      else{const x=d.side==="west"?s.x+1:d.side==="east"?s.x+C.tile-8:s.x+C.tile/2-4,dir=d.side==="west"?-1:d.side==="east"?1:(((d.x+d.y)%2)?1:-1);ctx.fillRect(x+dir*slide,s.y+3,8,C.tile-6);ctx.strokeRect(x+dir*slide,s.y+3,8,C.tile-6)}
    }else if(!drawDoorAsset(d,s,eased,lockedCol,now)){
      const horizontal=d.orientation==="horizontal",hingeAtStart=((d.id?.length||0)+d.x+d.y)%2===0,leafLen=C.tile-7,closedAngle=horizontal?0:Math.PI/2;let swingSign;if(horizontal)swingSign=d.side==="north"?1:d.side==="south"?-1:(hingeAtStart?1:-1);else swingSign=d.side==="west"?-1:d.side==="east"?1:(hingeAtStart?-1:1);const angle=closedAngle+swingSign*eased*Math.PI/2,hx=horizontal?(hingeAtStart?s.x+4:s.x+C.tile-4):(d.side==="west"?s.x+3:d.side==="east"?s.x+C.tile-3:s.x+C.tile/2),hy=horizontal?(d.side==="north"?s.y+3:d.side==="south"?s.y+C.tile-3:s.y+C.tile/2):(hingeAtStart?s.y+4:s.y+C.tile-4),dir=hingeAtStart?1:-1;
      ctx.strokeStyle=d.locked?lockedCol:"#d1b2df";ctx.lineWidth=3;if(horizontal){const fy=d.side==="north"?s.y+2:d.side==="south"?s.y+C.tile-2:s.y+C.tile/2;ctx.beginPath();ctx.moveTo(s.x+1,fy);ctx.lineTo(s.x+C.tile-1,fy);ctx.stroke()}else{const fx=d.side==="west"?s.x+2:d.side==="east"?s.x+C.tile-2:s.x+C.tile/2;ctx.beginPath();ctx.moveTo(fx,s.y+1);ctx.lineTo(fx,s.y+C.tile-1);ctx.stroke()}
      ctx.save();ctx.translate(hx,hy);ctx.rotate(angle);const leafX=dir>0?0:-leafLen,wood=ctx.createLinearGradient(leafX,-6,leafX+leafLen,6);wood.addColorStop(0,"#3b2418");wood.addColorStop(.28,base);wood.addColorStop(.7,"#9b6537");wood.addColorStop(1,"#4a2c1b");ctx.fillStyle=wood;ctx.strokeStyle=d.locked?lockedCol:"#c89557";ctx.lineWidth=2;ctx.fillRect(leafX,-7,leafLen,14);ctx.strokeRect(leafX,-7,leafLen,14);ctx.strokeStyle="rgba(37,18,10,.75)";ctx.lineWidth=1;for(let board=5;board<leafLen;board+=8){const bx=dir>0?leafX+board:leafX+leafLen-board;ctx.beginPath();ctx.moveTo(bx,-6);ctx.lineTo(bx,6);ctx.stroke()}ctx.fillStyle="#343238";ctx.fillRect(leafX+2,-6,Math.max(3,leafLen-4),2);ctx.fillRect(leafX+2,4,Math.max(3,leafLen-4),2);ctx.fillStyle="#9a8c73";for(const rivet of [4,leafLen-5]){const rx=dir>0?leafX+rivet:leafX+leafLen-rivet;ctx.fillRect(rx,-5,2,2);ctx.fillRect(rx,3,2,2)}const handleLocal=dir>0?leafLen-5:-leafLen+5;ctx.fillStyle="#f0d16a";ctx.beginPath();ctx.arc(handleLocal,0,3,0,Math.PI*2);ctx.fill();ctx.restore();ctx.fillStyle="#756b61";ctx.beginPath();ctx.arc(hx,hy,3,0,Math.PI*2);ctx.fill();if(d.opening){ctx.globalAlpha=.45;ctx.strokeStyle=P.cyan;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(hx,hy,leafLen,Math.min(closedAngle,angle),Math.max(closedAngle,angle));ctx.stroke();ctx.globalAlpha=1}
      doorRenderDiagnostics.fallbackFrames++;doorRenderDiagnostics.lastMode="procedural-fallback";doorRenderDiagnostics.lastOrientation=horizontal?"horizontal":"vertical";doorRenderDiagnostics.lastState=d.open?"open":d.opening?"opening":"closed";doorRenderDiagnostics.lastAt=now;
    }
    if(d.locked){ctx.fillStyle=lockedCol;ctx.beginPath();ctx.arc(s.x+C.tile/2,s.y+C.tile/2,3.5,0,Math.PI*2);ctx.fill()}
    if(d.sigilGate){
      const sigilArt=lostSizzlerPixelAssets.sigils;
      if(sigilArt?.complete&&sigilArt.naturalWidth>=160&&sigilArt.naturalHeight>=40){
        const frame=Math.floor(now/120)%5;ctx.save();ctx.imageSmoothingEnabled=false;ctx.globalAlpha=d.open?.45:.92;ctx.shadowColor=P.purple;ctx.shadowBlur=d.locked?14:7;
        ctx.drawImage(sigilArt,frame*32,0,32,40,s.x+C.tile/2-10,s.y+C.tile/2-13,20,25);ctx.restore();
      }
    }
    ctx.restore();if(md(d,focus)<=2){const text=d.sigilGate&&d.locked?"REINFORCED SIGIL GATE":d.locked?(d.type==="switch"?"SWITCH GATE":d.type==="bronze"?"LOCKED BRONZE DOOR":"SEALED DOOR"):d.open?(d.type==="secret"?"SECRET PASSAGE OPEN":"OPEN DOOR"):d.opening?(d.type==="secret"?"WALL RETRACTING…":"DOOR OPENING…"):"CLOSED DOOR";label(text,{x:s.x,y:s.y-2},d.locked?lockedCol:d.open?P.green:P.cyan)}
  }
}
function drawExit(){
  if(world.r413Training&&world.exitRoomId<0)return;
  const s=ws(world.exit.x,world.exit.y),now=performance.now(),t=now/850,ready=Boolean(host.exitOpen),hasObjective=Boolean(host.objective?.complete),hasSigil=Boolean(host.exitSigilCollected),cx=s.x+C.tile/2,cy=s.y+C.tile/2,pulse=.5+.5*Math.sin(now/180),primary=ready?P.purple:hasObjective?P.gold:"#81728b",accent=ready?P.cyan:hasSigil?P.green:P.gold;
  ctx.save();
  // A broad animated aura and floor seal make the destination read as a landmark
  // from several tiles away without changing collision or hiding nearby objects.
  const aura=ctx.createRadialGradient(cx,cy,4,cx,cy,ready?C.tile*2.8:C.tile*1.9);aura.addColorStop(0,ready?`rgba(185,120,255,${.34+pulse*.12})`:`rgba(255,216,90,${.12+pulse*.04})`);aura.addColorStop(.46,ready?"rgba(108,236,255,.12)":"rgba(117,91,128,.08)");aura.addColorStop(1,"rgba(20,8,30,0)");ctx.fillStyle=aura;ctx.fillRect(cx-C.tile*3,cy-C.tile*3,C.tile*6,C.tile*6);
  ctx.translate(cx,cy);ctx.lineCap="square";ctx.lineJoin="miter";
  ctx.globalAlpha=ready ? .9 : .58;ctx.strokeStyle=primary;ctx.lineWidth=2;ctx.shadowColor=primary;ctx.shadowBlur=ready?18:7;
  for(let ring=0;ring<3;ring++){const r=26+ring*11+(ready?Math.sin(t*3+ring)*2:0);ctx.save();ctx.rotate((ring%2?-1:1)*t*(.18+ring*.04));ctx.strokeRect(-r/1.4,-r/1.4,r*1.42,r*1.42);ctx.restore()}
  ctx.globalAlpha=1;ctx.shadowBlur=ready?22:9;
  // Raised rune dais.
  ctx.fillStyle="#100918";ctx.beginPath();ctx.moveTo(-37,20);ctx.lineTo(-26,29);ctx.lineTo(26,29);ctx.lineTo(37,20);ctx.lineTo(28,13);ctx.lineTo(-28,13);ctx.closePath();ctx.fill();ctx.strokeStyle=primary;ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=ready?"rgba(108,236,255,.16)":"rgba(255,216,90,.08)";ctx.fillRect(-24,17,48,7);
  for(const side of [-1,1]){const x=side*29;ctx.fillStyle="#21132b";ctx.fillRect(x-6,-17,12,39);ctx.fillStyle="#3f2852";ctx.fillRect(x-8,-20,16,6);ctx.fillRect(x-8,19,16,6);ctx.strokeStyle=primary;ctx.strokeRect(x-6,-17,12,39);ctx.fillStyle=accent;ctx.fillRect(x-2,-12,4,4)}
  // Monumental arch and central portal surface.
  ctx.fillStyle="#190e22";ctx.strokeStyle=primary;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-24,18);ctx.lineTo(-24,-7);ctx.quadraticCurveTo(-23,-34,0,-40);ctx.quadraticCurveTo(23,-34,24,-7);ctx.lineTo(24,18);ctx.stroke();
  ctx.save();ctx.beginPath();ctx.moveTo(-18,16);ctx.lineTo(-18,-6);ctx.quadraticCurveTo(-17,-27,0,-32);ctx.quadraticCurveTo(17,-27,18,-6);ctx.lineTo(18,16);ctx.closePath();ctx.clip();
  if(ready){const sigilArt=lostSizzlerPixelAssets.sigils;if(sigilArt?.complete&&sigilArt.naturalWidth>=160&&sigilArt.naturalHeight>=40){const frame=Math.floor(now/105)%5;ctx.imageSmoothingEnabled=false;ctx.globalAlpha=.98;ctx.drawImage(sigilArt,frame*32,0,32,40,-18,-30,36,45);ctx.globalAlpha=1}else{const portal=ctx.createRadialGradient(-5,-10,2,0,-3,31);portal.addColorStop(0,"rgba(238,251,255,.98)");portal.addColorStop(.18,"rgba(108,236,255,.92)");portal.addColorStop(.55,"rgba(142,76,218,.88)");portal.addColorStop(1,"rgba(17,4,31,.98)");ctx.fillStyle=portal;ctx.fillRect(-20,-35,40,55);for(let band=0;band<5;band++){ctx.globalAlpha=.24+band*.08;ctx.strokeStyle=band%2?P.cyan:P.white;ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(Math.sin(t*2+band)*3,-5+band*4,15-band*1.7,5+Math.sin(t*3+band)*2,t+band,0,Math.PI*2);ctx.stroke()}}}else{ctx.fillStyle="#09060d";ctx.fillRect(-20,-35,40,55);ctx.globalAlpha=.72;ctx.fillStyle=hasObjective?"#261d18":"#18121d";for(let y=-23;y<18;y+=8)ctx.fillRect(-18,y,36,3);ctx.strokeStyle=accent;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-17,-24);ctx.lineTo(17,14);ctx.moveTo(17,-24);ctx.lineTo(-17,14);ctx.stroke()}
  ctx.restore();ctx.globalAlpha=1;
  // Crown, status core and drifting pixels reinforce the locked/ready state.
  ctx.fillStyle=primary;ctx.beginPath();ctx.moveTo(0,-48);ctx.lineTo(7,-41);ctx.lineTo(0,-34);ctx.lineTo(-7,-41);ctx.closePath();ctx.fill();ctx.fillStyle=accent;ctx.fillRect(-2,-43,4,4);
  if(!ready){ctx.fillStyle="#07050a";ctx.fillRect(-7,-2,14,13);ctx.strokeStyle=accent;ctx.lineWidth=2;ctx.strokeRect(-7,-2,14,13);ctx.beginPath();ctx.arc(0,-3,5,Math.PI,Math.PI*2);ctx.stroke();ctx.fillStyle=accent;ctx.fillRect(-1,2,2,5)}
  for(let n=0;n<(ready?12:5);n++){const a=t*(ready?1.15:.45)+n*2.399,r=ready?34+(n%3)*8:30+(n%2)*5,x=Math.cos(a)*r,y=Math.sin(a*1.17)*24-7;ctx.globalAlpha=ready ? .45+.5*((n+Math.floor(t*5))%3)/2 : .25;ctx.fillStyle=n%3?primary:accent;const size=ready?2+(n%2):2;ctx.fillRect(Math.round(x),Math.round(y),size,size)}
  ctx.restore();
  if(md(world.exit,focus)<5){const text=ready&&focus.x===world.exit.x&&focus.y===world.exit.y&&document.body?.classList?.contains("v104-touch-device")&&typeof r514OnOpenPortal==="function"&&r514OnOpenPortal()?"FLOOR EXIT READY — TAP EXIT":ready?(run.floor<C.maxFloors?"FLOOR EXIT READY — ENTER PORTAL":"FINAL EXIT READY — ENTER PORTAL"):hasObjective&&!hasSigil?"FLOOR EXIT — NEEDS EXIT SIGIL":!hasObjective?"FLOOR EXIT — OBJECTIVE REQUIRED":"FLOOR EXIT — POWERING UP";label(text,{x:s.x,y:s.y-36},ready?P.cyan:P.gold)}
}
function itemInfo(i){if(i.kind==="loot"&&PGR.portableSupply(i.loot?.kind))return itemInfo({kind:i.loot.kind});if(i.kind==="loot")return["★",i.loot?.rarity==="GOLD MEDAL"?P.gold:i.loot?.rarity==="ZZAP! 97%"?P.pink:P.cyan];return{explorerCompass:["COMPASS",P.gold],smokeBomb:["SMOKE",P.white],berserkerElixir:["ELIXIR",P.orange],greaterPotion:["P+",P.green],guardianCharm:["CHARM",P.gold],repairKit:["KIT",P.blue],ammoPouch:["AM",P.cyan],key:["KEY",P.gold],exitSigil:["SIG",P.gold],health:["+",P.green],mana:["AM",P.cyan],ammo:["AM",P.cyan],game:["C64",P.white],credits:["COIN",P.gold],xpOrb:["XP",P.cyan],torch:["T",P.gold],teleport:["WARP",P.purple],banishment:["B",P.purple],inventorySlot:["SLOT",P.gold],armour:["A",P.blue],potion:["P",P.green],weapon:["W",P.orange],rapid:["RF",P.orange],bronze:["BK",P.gold]}[i.kind]||["?",P.white]}
function drawPickupGlyph(i,col){
  ctx.save();ctx.lineWidth=1.5;ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineJoin="round";ctx.lineCap="round";
  if(i.carriedItem?.kind==="wearable"&&window.CCGLostSizzlerV142R80WearableEquipment?.paintGear?.(ctx,i.carriedItem,30)){ctx.restore();return}
  const k=i.kind==="loot"&&PGR.portableSupply(i.loot?.kind)?i.loot.kind:i.kind,custom=pickupOverrideImages.get(k);
  // R118: source-audited 16x16 Pixel_Poem gold-score coins animate inside
  // the existing pickup footprint. Never change the pickup value or collision.
  // If any frame cannot load, the established R85 SVG remains the fallback.
  const creditFrames=lostSizzlerPixelAssets.creditCoinFrames||[];
  if(k==="credits"&&creditFrames.length===4&&creditFrames.every(image=>image?.complete&&image.naturalWidth===16&&image.naturalHeight===16)){
    const tick=Math.floor(performance.now()/120);
    ctx.save();ctx.imageSmoothingEnabled=false;
    for(const [offset,x,y,size] of [[2,-7,6,16],[1,7,6,16],[0,0,-4,21]]){
      const coin=creditFrames[(tick+offset)%creditFrames.length];
      ctx.drawImage(coin,Math.round(x-size/2),Math.round(y-size/2),size,size);
    }
    ctx.restore();ctx.restore();return
  }
  if(custom?.complete&&custom.naturalWidth){ctx.drawImage(custom,-15,-15,30,30);ctx.restore();return}
  if(k==="exitSigil"){
    const sigilArt=lostSizzlerPixelAssets.sigils;
    if(sigilArt?.complete&&sigilArt.naturalWidth>=160&&sigilArt.naturalHeight>=40){
      const frame=Math.floor(performance.now()/105)%5;ctx.save();ctx.imageSmoothingEnabled=false;ctx.shadowColor=P.purple;ctx.shadowBlur=14;
      ctx.drawImage(sigilArt,frame*32,0,32,40,-12,-15,24,30);ctx.restore();ctx.restore();return
    }
  }

  // R54 fallback icons are deliberately illustrated at pickup scale rather than
  // generic letters/boxes. Owner-provided image overrides still take priority.
  if(k==="explorerCompass"){
    ctx.fillStyle="#54452f";ctx.beginPath();ctx.arc(0,0,12,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#d5b777";ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle="#ddd0a7";ctx.beginPath();ctx.arc(0,0,9,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#9d4234";ctx.beginPath();ctx.moveTo(4,-8);ctx.lineTo(2,2);ctx.lineTo(-3,3);ctx.closePath();ctx.fill();
    ctx.fillStyle="#394a56";ctx.beginPath();ctx.moveTo(-4,8);ctx.lineTo(-2,-2);ctx.lineTo(3,-3);ctx.closePath();ctx.fill();ctx.restore();return
  }
  if(k==="smokeBomb"){
    ctx.fillStyle="#292b30";ctx.beginPath();ctx.arc(0,2,10,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#b8b7ac";ctx.stroke();
    ctx.fillStyle="#766c58";ctx.fillRect(-3,-11,6,4);ctx.strokeStyle="#d5c4a7";ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(5,-15);ctx.lineTo(9,-14);ctx.stroke();ctx.restore();return
  }
  if(k==="berserkerElixir"){
    ctx.fillStyle="#b8a18a";ctx.fillRect(-4,-13,8,5);ctx.fillStyle="#a94c2e";ctx.beginPath();ctx.moveTo(-5,-8);ctx.lineTo(5,-8);ctx.lineTo(10,5);ctx.lineTo(7,12);ctx.lineTo(-7,12);ctx.lineTo(-10,5);ctx.closePath();ctx.fill();ctx.strokeStyle="#e8b17d";ctx.stroke();
    ctx.fillStyle="#ffe2a0";ctx.beginPath();ctx.moveTo(2,-5);ctx.lineTo(-5,4);ctx.lineTo(0,4);ctx.lineTo(-2,11);ctx.lineTo(6,1);ctx.lineTo(1,1);ctx.closePath();ctx.fill();ctx.restore();return
  }
  if(k==="guardianCharm"){
    ctx.fillStyle="#5d4826";ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(11,-6);ctx.lineTo(9,7);ctx.lineTo(0,13);ctx.lineTo(-9,7);ctx.lineTo(-11,-6);ctx.closePath();ctx.fill();ctx.strokeStyle="#d3b96e";ctx.stroke();
    ctx.fillStyle="#f5df99";ctx.fillRect(-2,-6,4,13);ctx.fillRect(-6,-2,12,4);ctx.restore();return
  }
  if(k==="greaterPotion"){
    ctx.fillStyle="#9ca994";ctx.fillRect(-4,-13,8,5);ctx.fillStyle="#e4dfbd";ctx.fillRect(-3,-15,6,3);
    ctx.fillStyle="#376b46";ctx.beginPath();ctx.moveTo(-5,-8);ctx.lineTo(5,-8);ctx.lineTo(11,5);ctx.lineTo(8,12);ctx.lineTo(-8,12);ctx.lineTo(-11,5);ctx.closePath();ctx.fill();ctx.strokeStyle="#b8e5ba";ctx.stroke();
    ctx.fillStyle="#e1f9ce";ctx.fillRect(-2,-2,4,10);ctx.fillRect(-5,1,10,4);ctx.restore();return
  }
  if(k==="repairKit"||k==="ammoPouch"){
    ctx.fillStyle="#352b26";ctx.fillRect(-11,-7,22,17);ctx.fillStyle=k==="repairKit"?"#657987":"#8a6037";ctx.fillRect(-9,-5,18,13);
    ctx.fillStyle="#b7a68b";ctx.fillRect(-9,-7,18,3);ctx.fillRect(-9,6,18,2);
    ctx.fillStyle=col;if(k==="repairKit"){ctx.fillRect(-2,-3,4,10);ctx.fillRect(-5,0,10,4)}else{for(const x of [-6,0,6]){ctx.fillRect(x-1,-4,3,9);ctx.fillStyle="#ead2a0";ctx.fillRect(x-1,-5,3,3);ctx.fillStyle=col}}
    ctx.restore();return
  }
  if(k==="health"||k==="potion"){
    const liquid=k==="health"?P.green:"#56d98d";
    ctx.fillStyle="#e8eef5";ctx.fillRect(-4,-12,8,4);ctx.fillStyle="#7b5b3b";ctx.fillRect(-3,-14,6,3);
    ctx.fillStyle="#d6e2e8";ctx.beginPath();ctx.moveTo(-6,-8);ctx.lineTo(6,-8);ctx.lineTo(9,8);ctx.quadraticCurveTo(0,13,-9,8);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#f7fbff";ctx.stroke();ctx.fillStyle=liquid;ctx.beginPath();ctx.moveTo(-7,1);ctx.lineTo(7,1);ctx.lineTo(8,8);ctx.quadraticCurveTo(0,11,-8,8);ctx.closePath();ctx.fill();
    ctx.fillStyle="#fff";ctx.globalAlpha=.75;ctx.fillRect(-4,-5,2,7);ctx.globalAlpha=1;
    ctx.strokeStyle="#183426";ctx.beginPath();ctx.moveTo(-3,5);ctx.lineTo(3,5);ctx.moveTo(0,2);ctx.lineTo(0,8);ctx.stroke()
  }else if(k==="mana"||k==="ammo"){
    ctx.save();ctx.shadowColor=P.cyan;ctx.shadowBlur=7;
    ctx.fillStyle="#202830";ctx.fillRect(-14,-9,28,18);ctx.strokeStyle="#c5d0d9";ctx.lineWidth=1.5;ctx.strokeRect(-14,-9,28,18);
    ctx.fillStyle="#53616d";ctx.fillRect(-12,-7,24,14);ctx.fillStyle="#2c353e";ctx.fillRect(-10,-5,20,10);
    ctx.fillStyle="#11181e";ctx.fillRect(-6,-12,12,4);ctx.fillStyle="#8b99a5";ctx.fillRect(-4,-11,8,2);
    for(const x of [-7,-2,3,8]){
      ctx.fillStyle="#b67727";ctx.fillRect(x-2,-4,4,9);ctx.fillStyle="#ffe09a";ctx.beginPath();ctx.moveTo(x-2,-4);ctx.lineTo(x,-7);ctx.lineTo(x+2,-4);ctx.closePath();ctx.fill()
    }
    ctx.fillStyle="#11181e";ctx.fillRect(-12,5,24,3);ctx.strokeStyle=P.cyan;ctx.strokeRect(-12,-7,24,14);ctx.restore()
  }else if(k==="banishment"){
    ctx.fillStyle="#cbc4e5";ctx.fillRect(-4,-13,8,4);ctx.fillStyle="#49325d";ctx.beginPath();ctx.moveTo(-7,-8);ctx.lineTo(7,-8);ctx.lineTo(10,8);ctx.quadraticCurveTo(0,13,-10,8);ctx.closePath();ctx.fill();ctx.strokeStyle=P.purple;ctx.stroke();
    ctx.fillStyle="#b16bff";ctx.beginPath();ctx.arc(0,3,6,0,Math.PI*2);ctx.fill();ctx.fillStyle="#fff";ctx.fillRect(-1,-2,2,10);ctx.fillRect(-5,2,10,2)
  }else if(k==="torch"){
    ctx.fillStyle="#70401f";ctx.fillRect(-3,-1,6,14);ctx.fillStyle="#b77b36";ctx.fillRect(-5,8,10,3);ctx.fillStyle="#3b2618";ctx.fillRect(-2,11,4,4);
    ctx.save();ctx.shadowColor=P.orange;ctx.shadowBlur=14;ctx.fillStyle="#d94b2b";ctx.beginPath();ctx.moveTo(0,-14);ctx.quadraticCurveTo(-10,-5,-5,2);ctx.quadraticCurveTo(0,6,5,1);ctx.quadraticCurveTo(10,-6,0,-14);ctx.fill();ctx.fillStyle=P.gold;ctx.beginPath();ctx.moveTo(0,-10);ctx.quadraticCurveTo(-5,-3,-1,2);ctx.quadraticCurveTo(4,-3,0,-10);ctx.fill();ctx.restore()
  }else if(k==="teleport"){
    ctx.save();ctx.shadowColor=P.purple;ctx.shadowBlur=12;ctx.strokeStyle=P.purple;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,12,0,Math.PI*2);ctx.stroke();ctx.strokeStyle=P.cyan;ctx.beginPath();ctx.arc(0,0,8,Math.PI*.2,Math.PI*1.75);ctx.stroke();
    ctx.fillStyle="#e9d8ff";for(let n=0;n<4;n++){const a=Math.PI/4+n*Math.PI/2;ctx.fillRect(Math.cos(a)*10-1,Math.sin(a)*10-1,3,3)}
    ctx.beginPath();ctx.moveTo(-4,5);ctx.lineTo(3,-6);ctx.lineTo(3,-1);ctx.lineTo(8,-1);ctx.lineTo(-1,8);ctx.lineTo(-1,3);ctx.closePath();ctx.fill();ctx.restore()
  }else if(k==="armour"){
    ctx.save();ctx.shadowColor=P.blue;ctx.shadowBlur=8;
    ctx.fillStyle="#25364f";ctx.beginPath();ctx.moveTo(-5,-12);ctx.lineTo(-13,-7);ctx.lineTo(-10,-1);ctx.lineTo(-8,12);ctx.lineTo(0,15);ctx.lineTo(8,12);ctx.lineTo(10,-1);ctx.lineTo(13,-7);ctx.lineTo(5,-12);ctx.lineTo(2,-7);ctx.lineTo(-2,-7);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#b9d8ff";ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle="#426a9c";ctx.beginPath();ctx.moveTo(-6,-5);ctx.lineTo(6,-5);ctx.lineTo(7,8);ctx.lineTo(0,12);ctx.lineTo(-7,8);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#6fb4ff";ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(0,11);ctx.moveTo(-6,1);ctx.lineTo(6,1);ctx.stroke();
    ctx.fillStyle="#dcecff";ctx.fillRect(-2,-9,4,3);ctx.fillRect(-5,5,10,2);ctx.restore()
  }else if(k==="key"||k==="bronze"||k==="exitSigil"){
    const keyCol=k==="bronze"?"#d69a43":P.gold;ctx.strokeStyle=keyCol;ctx.fillStyle=keyCol;ctx.lineWidth=3;ctx.beginPath();ctx.arc(-6,-3,6,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(-6,-3,2,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.moveTo(0,-3);ctx.lineTo(13,-3);ctx.lineTo(13,2);ctx.moveTo(8,-3);ctx.lineTo(8,3);ctx.stroke();
    if(k==="exitSigil"){ctx.strokeStyle="#fff0a8";ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(-6,-3,10,0,Math.PI*2);ctx.stroke();for(let n=0;n<4;n++){const a=n*Math.PI/2;ctx.fillRect(-6+Math.cos(a)*12-1,-3+Math.sin(a)*12-1,3,3)}}
  }else if(k==="weapon"){
    // The run owns one evolving firearm, so this pickup is an upgrade module,
    // not a second gun lying in a box.
    ctx.save();ctx.shadowColor=P.orange;ctx.shadowBlur=12;
    ctx.fillStyle="#141a22";ctx.fillRect(-14,-11,28,22);ctx.strokeStyle="#d8dee7";ctx.lineWidth=1.5;ctx.strokeRect(-14,-11,28,22);
    ctx.fillStyle="#45515f";ctx.fillRect(-12,-9,24,18);ctx.fillStyle="#202833";ctx.fillRect(-9,-6,18,12);
    ctx.fillStyle=P.orange;for(const [x,y] of [[-12,-9],[8,-9],[-12,6],[8,6]])ctx.fillRect(x,y,4,3);
    ctx.fillStyle="#0b1118";ctx.fillRect(-5,-13,10,3);ctx.fillStyle="#bfc8d2";ctx.fillRect(-3,-12,6,2);
    ctx.strokeStyle=P.cyan;ctx.lineWidth=2;ctx.strokeRect(-5,-5,10,10);ctx.beginPath();ctx.moveTo(-8,0);ctx.lineTo(-5,0);ctx.moveTo(5,0);ctx.lineTo(8,0);ctx.moveTo(0,-8);ctx.lineTo(0,-5);ctx.moveTo(0,5);ctx.lineTo(0,8);ctx.stroke();
    ctx.fillStyle=P.orange;ctx.fillRect(-2,-2,4,4);ctx.fillStyle="#fff1bb";ctx.fillRect(-1,-1,2,2);
    ctx.fillStyle="#7e8a96";for(const x of [-7,5]){ctx.fillRect(x,-5,2,10)}
    ctx.restore()
  }else if(k==="rapid"){
    ctx.save();ctx.shadowColor=P.orange;ctx.shadowBlur=9;ctx.beginPath();ctx.moveTo(3,-14);ctx.lineTo(-8,1);ctx.lineTo(-2,1);ctx.lineTo(-5,14);ctx.lineTo(9,-4);ctx.lineTo(2,-4);ctx.closePath();ctx.fillStyle=P.orange;ctx.fill();ctx.strokeStyle="#ffe2a3";ctx.stroke();ctx.restore()
  }else if(k==="game"){
    ctx.save();ctx.shadowColor=col;ctx.shadowBlur=10;ctx.fillStyle="#19141f";ctx.fillRect(-14,-10,28,20);ctx.strokeStyle="#d7dce2";ctx.strokeRect(-14,-10,28,20);
    ctx.fillStyle="#b7b8ba";ctx.fillRect(-11,-7,22,5);ctx.fillStyle="#25212b";ctx.fillRect(-9,-5,18,2);ctx.fillStyle="#d9d1bc";ctx.fillRect(-10,1,20,6);ctx.strokeStyle="#60566d";ctx.strokeRect(-10,1,20,6);
    ctx.fillStyle="#24202a";ctx.beginPath();ctx.arc(-5,4,2.5,0,Math.PI*2);ctx.arc(5,4,2.5,0,Math.PI*2);ctx.fill();ctx.fillStyle=P.cyan;ctx.font='bold 5px "Courier New"';ctx.textAlign="center";ctx.fillText("C64",0,-3);ctx.fillStyle="#77717e";ctx.fillRect(-12,8,24,2);ctx.restore()
  }else if(k==="credits"){
    ctx.save();ctx.shadowColor=P.gold;ctx.shadowBlur=9;
    for(const [ox,oy,scale] of [[-6,5,.72],[6,5,.72],[0,0,1]]){
      ctx.save();ctx.translate(ox,oy);ctx.scale(scale,scale);ctx.fillStyle="#765019";ctx.beginPath();ctx.ellipse(0,1,11,8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=P.gold;ctx.beginPath();ctx.ellipse(0,-1,10,7,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#fff0a8";ctx.lineWidth=1.3;ctx.stroke();ctx.fillStyle="#7a5112";ctx.font='bold 10px Consolas';ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("C",0,0);ctx.restore()
    }
    ctx.restore()
  }else if(k==="xpOrb"){
    ctx.save();ctx.shadowColor=P.cyan;ctx.shadowBlur=14;const g=ctx.createRadialGradient(-4,-4,1,0,0,13);g.addColorStop(0,"#fff");g.addColorStop(.28,"#b8fbff");g.addColorStop(.58,P.cyan);g.addColorStop(1,"#29358a");ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#d9ffff";ctx.stroke();ctx.fillStyle="#071522";ctx.font='bold 9px Consolas';ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("XP",0,1);ctx.restore()
  }else if(k==="inventorySlot"){
    ctx.fillStyle="#1e1726";ctx.fillRect(-12,-10,24,20);ctx.strokeStyle=P.gold;ctx.strokeRect(-12,-10,24,20);ctx.fillStyle="#473657";for(const [x,y] of [[-8,-6],[2,-6],[-8,3],[2,3]])ctx.fillRect(x,y,6,5);ctx.strokeStyle="#9c7bbb";ctx.strokeRect(-8,-6,6,5);ctx.strokeRect(2,-6,6,5);ctx.strokeRect(-8,3,6,5);ctx.strokeRect(2,3,6,5)
  }else if(k==="loot"){
    ctx.save();ctx.shadowColor=col;ctx.shadowBlur=12;ctx.beginPath();for(let n=0;n<16;n++){const a=-Math.PI/2+n*Math.PI/8,r=n%2?5:12,x=Math.cos(a)*r,y=Math.sin(a)*r;if(n===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.closePath();ctx.fillStyle=col;ctx.fill();ctx.fillStyle="#fff";ctx.globalAlpha=.65;ctx.fillRect(-1,-8,2,8);ctx.fillRect(-5,-4,10,2);ctx.restore()
  }else{
    ctx.fillStyle="#30283a";ctx.fillRect(-9,-9,18,18);ctx.strokeStyle=col;ctx.strokeRect(-9,-9,18,18)
  }
  ctx.restore()
}
function groundItemLabel(i){
  if(PGR.portableSupply(i.kind))return i.title||PGR.portableSupply(i.kind).name.toUpperCase();
  if(i.kind==="xpOrb")return `+${pickupXP("xpOrb")} XP`;
  if(i.kind==="loot")return i.loot?.weapon?.displayName||i.loot?.name||"LOOT";
  if(i.kind==="game")return i.title||"C64 GAME";
  return({health:"HEALTH POTION",mana:"AMMUNITION",ammo:"AMMUNITION",exitSigil:"EXIT SIGIL",key:"MAIN KEY",credits:"GOLD SCORE COIN",torch:"TORCH",teleport:"TELEPORT SPELL",banishment:"BANISHMENT FLASK",inventorySlot:"INVENTORY SLOT",armour:"+2 ARMOUR",potion:"POTION",bronze:"BRONZE KEY",weapon:"FIREARM UPGRADE CACHE",rapid:"RAPID FIRE"}[i.kind]||String(i.kind||"ITEM").toUpperCase())
}
function drawItem(i){
  if(!i.active||!tileInRenderView(i.x,i.y,2)||!visibleTo(focus,i.x,i.y))return;const s=ws(i.x,i.y),[txt,col]=itemInfo(i),pulse=1+Math.sin(performance.now()/155+i.x)*.08;
  ctx.save();ctx.translate(s.x+C.tile/2,s.y+C.tile/2);ctx.scale(pulse,pulse);ctx.shadowColor=col;ctx.shadowBlur=11;drawPickupGlyph(i,col);ctx.restore();
  if(md(i,focus)<=3)label(groundItemLabel(i),{x:s.x,y:s.y-1},col)
}
function drawAnimatedChestFallback(c,s,col,now,anim,pulse){
  const cx=s.x+C.tile/2,cy=s.y+C.tile/2,bob=c.active&&!dungeonReducedMotion()?Math.round(Math.sin(now/210+c.x*1.7+c.y)*1.4):0,open=Math.max(0,Math.min(1,anim||0)),locked=Boolean(c.locked);
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(Math.round(cx),Math.round(cy+bob));
  ctx.fillStyle="rgba(0,0,0,.48)";ctx.beginPath();ctx.ellipse(0,17,16,5,0,0,Math.PI*2);ctx.fill();
  const aura=locked?P.gold:col;ctx.shadowColor=aura;ctx.shadowBlur=c.active?8+pulse*8:open>0&&open<1?6:0;
  ctx.fillStyle="#201522";ctx.fillRect(-15,-4,30,18);
  ctx.fillStyle="#6d4525";ctx.fillRect(-13,-2,26,14);
  ctx.fillStyle="#986136";ctx.fillRect(-11,0,22,4);ctx.fillRect(-11,7,22,3);
  ctx.fillStyle="#c98b45";ctx.fillRect(-12,-2,2,14);ctx.fillRect(10,-2,2,14);
  ctx.fillStyle="#2b1b19";ctx.fillRect(-14,11,28,3);
  ctx.fillStyle="#d2a35a";ctx.fillRect(-2,4,4,7);
  ctx.fillStyle=locked?P.gold:"#f0dca1";ctx.fillRect(-1,5,2,3);
  ctx.save();ctx.translate(0,-4-open*7);ctx.rotate(-open*.28);
  ctx.fillStyle="#3a241a";ctx.fillRect(-15,-8,30,8);
  ctx.fillStyle="#83512c";ctx.fillRect(-13,-10,26,7);
  ctx.fillStyle="#b97b3c";ctx.fillRect(-11,-9,22,2);
  ctx.fillStyle="#d2a35a";ctx.fillRect(-12,-10,2,7);ctx.fillRect(10,-10,2,7);
  ctx.restore();
  if(c.active){ctx.globalAlpha=.45+.35*pulse;ctx.strokeStyle=aura;ctx.lineWidth=2;ctx.strokeRect(-17,-13-open*7,34,30+open*7)}
  ctx.globalAlpha=1;
  if(c.active){
    for(let n=0;n<6;n++){const a=now/260+n*1.17,r=18+(n%2)*3;ctx.fillStyle=n%2?P.gold:aura;ctx.fillRect(Math.round(Math.cos(a)*r)-1,Math.round(Math.sin(a)*8)-6,2,2)}
  }
  if(open>0&&open<1&&!dungeonReducedMotion()&&dungeonRenderRichFx()){
    ctx.globalAlpha=Math.max(.25,1-open*.6);
    for(let n=0;n<10;n++){const a=n*.9+now/180,r=5+open*(10+n%3*4);ctx.fillStyle=n%3?P.gold:P.cyan;ctx.fillRect(Math.round(Math.cos(a)*r)-1,Math.round(-8+Math.sin(a)*r*.5),2,2)}
  }
  ctx.restore();
}
// R236: persistent emptied chest art; the canonical owner still controls rewards.
function r290DrawChestPresentation(c,s,visual,frames,emptyFrames,col,now,still){
  const t=C.tile,anim=visual.progress,cx=s.x+t*.5,cy=s.y+t*.45,base=s.y+t-2,unit=Math.max(1,Math.round(t*.035));
  const ready=(set)=>set?.length===3&&set.every(image=>image?.complete&&image.naturalWidth>=16&&image.naturalHeight>=16);
  if(!ready(frames))return false;
  const emptyReady=ready(emptyFrames),phase=visual.opened?visual.phase:0;
  const index=phase===0?0:phase===1?1:2;
  const image=emptyReady&&phase>=2?emptyFrames[phase===2?1:2]:frames[index];
  const pulse=still?.74:.64+.36*Math.sin(now/180+c.x*3);
  ctx.save();try{
    ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    ctx.fillStyle="rgba(6,5,9,.43)";ctx.beginPath();ctx.ellipse(cx,base,t*.35,t*.10,0,0,Math.PI*2);ctx.fill();
    // Light is local to the chest mouth rather than a floating square outline.
    if(c.active||(!still&&visual.burst)){
      const g=typeof ctx.createRadialGradient==="function"?ctx.createRadialGradient(cx,cy,0,cx,cy,t*.47):null;
      if(g?.addColorStop){
        g.addColorStop(0,"rgba(240,193,100,.30)");g.addColorStop(.52,"rgba(207,147,64,.12)");g.addColorStop(1,"rgba(207,147,64,0)");
        ctx.save();try{ctx.globalAlpha*=c.active?.48+pulse*.24:Math.sin(anim*Math.PI)*.9;ctx.fillStyle=g;ctx.fillRect(s.x,s.y,t,t)}finally{ctx.restore()}
      }
    }
    ctx.shadowColor=c.locked?P.gold:col;ctx.shadowBlur=c.active?t*(.07+pulse*.09):0;
    ctx.drawImage(image,Math.round(s.x),Math.round(s.y),t,t);ctx.shadowBlur=0;
    // Light from the actual opening, only while the original lid is moving.
    // Empty chests retain their unlit authored appearance.
    if(!still&&visual.burst&&anim>0&&anim<1&&typeof ctx.createRadialGradient==="function"){
      const g=ctx.createRadialGradient(cx,s.y+t*.42,0,cx,s.y+t*.42,t*.30);
      if(g?.addColorStop){
        g.addColorStop(0,"rgba(255,229,160,.31)");g.addColorStop(.48,"rgba(237,168,70,.10)");g.addColorStop(1,"rgba(237,168,70,0)");
        ctx.save();try{ctx.globalAlpha*=Math.sin(anim*Math.PI);ctx.fillStyle=g;ctx.fillRect(s.x+t*.17,s.y+t*.12,t*.66,t*.55)}finally{ctx.restore()}
      }
    }
    if(c.active&&c.locked&&!visual.opened){
      ctx.fillStyle="#2d211a";ctx.fillRect(Math.round(cx-t*.085),Math.round(s.y+t*.65),Math.max(3,Math.round(t*.17)),Math.max(4,Math.round(t*.19)));
      ctx.fillStyle=P.gold;ctx.fillRect(Math.round(cx-t*.06),Math.round(s.y+t*.68),Math.max(2,Math.round(t*.12)),Math.max(3,Math.round(t*.13)));
      ctx.fillStyle="#4b3214";ctx.fillRect(Math.round(cx-unit*.5),Math.round(s.y+t*.71),unit,unit*2);
    }
    if(!still&&visual.burst){
      // Short-lived light motes only; no simulated or duplicated loot entities.
      ctx.save();try{
        ctx.globalAlpha*=Math.sin(anim*Math.PI)*.88;
        for(let n=0;n<9;n++){
          const angle=n*2.39996+c.x*.31+c.y*.19,spread=t*(.055+anim*(.17+n%3*.035));
          const x=Math.round(cx+Math.cos(angle)*spread),y=Math.round(cy+Math.sin(angle)*spread*.48-t*anim*.18);
          ctx.fillStyle=n%3===0?"#fff0c1":n%3===1?P.gold:col;
          // Soft rising motes, with only the brightest receiving a short glint.
          const radius=Math.max(.7,unit*(.55+(n%3)*.22));
          ctx.beginPath();ctx.ellipse(x,y,radius,radius*1.25,0,0,Math.PI*2);ctx.fill();
          if(n%3===0){
            ctx.save();try{ctx.globalAlpha*=.54;ctx.fillRect(x-unit,y,unit*3,Math.max(1,unit*.55));ctx.fillRect(x,y-unit,Math.max(1,unit*.55),unit*3)}finally{ctx.restore()}
          }
        }
      }finally{ctx.restore()}
    }
    return true;
  }catch(_){return false}finally{ctx.restore()}
}
function drawChests(){
  function r236ChestVisual(c,now,reduced=typeof dungeonReducedMotion==="function"&&dungeonReducedMotion()){
    const opened=Boolean(c.opened||c.openedAt);
    if(!opened)return {opened:false,progress:0,phase:0,burst:false};
    const stamp=Number(c.openedAt),elapsed=now-stamp;
    const progress=!reduced&&Number.isFinite(stamp)&&stamp>0&&elapsed>=0?Math.min(1,elapsed/650):1;
    return {opened:true,progress,phase:progress<.15?0:progress<.38?1:progress<.67?2:3,burst:progress>0&&progress<1};
  }
  const now=performance.now(),customSheet=lostSizzlerPixelAssets.chestReplacement,frameSet=lostSizzlerPixelAssets.chestFrames||[],frameArtReady=frameSet.length===3&&frameSet.every(image=>image?.complete&&image.naturalWidth>=16&&image.naturalHeight>=16),pixelSheet=customSheet?.complete&&customSheet.naturalWidth>=160?customSheet:lostSizzlerPixelAssets.chests;
  for(const c of host.chests||[]){
    // R331: adaptive quality suppresses secondary effects, not essential chest frames.
    const visual=r236ChestVisual(c,now,dungeonReducedMotion()),anim=visual.progress;if(!c.active&&!visual.opened)continue;
    // A chest immediately in front of the player must remain drawable whenever
    // their next movement step would trigger its lock. Fog/LOS may lag behind
    // the exact movement boundary, otherwise the key prompt appears on an
    // apparently empty tile. Distant undiscovered chests remain concealed.
    const nextStepChest=Boolean(focus&&Math.max(Math.abs(c.x-focus.x),Math.abs(c.y-focus.y))<=1);
    if(!tileInRenderView(c.x,c.y,2)||(!nextStepChest&&!visibleTo(focus,c.x,c.y)))continue;
    const s=ws(c.x,c.y),rar=c.loot?.rarity,col=PGR.colourForRarity(rar),cx=s.x+C.tile/2,pulse=.6+.4*Math.sin(now/180+c.x*3);
    // Stage-1 CC0 chest frames are the default live presentation. Explicit
    // custom sheets can still override them; V10.34 and canvas art remain safe
    // fallbacks if the new frame set has not decoded.
    if(frameArtReady&&!(customSheet?.complete&&customSheet.naturalWidth>=160)&&r290DrawChestPresentation(c,s,visual,frameSet,lostSizzlerPixelAssets.chestEmptyFrames||[],col,now,dungeonReducedMotion()||!dungeonRenderRichFx())){
      chestRenderDiagnostics.assetFrames++;chestRenderDiagnostics.lastMode="cc0-frames";chestRenderDiagnostics.lastAt=now;
      if(md(c,focus)<=2)label(c.active?(c.locked?"LOCKED DUNGEON CHEST":`${rar||"COMMON"} CHEST`):"CHEST OPENED",{x:s.x,y:s.y-1},c.locked?P.gold:col);continue
    }
    if(pixelSheet?.complete&&pixelSheet.naturalWidth>=160){
      const rare=/ZZAP|GOLD|SIZZLER/i.test(String(rar||"")),row=c.locked?2:rare?1:0,column=visual.opened?Math.min(4,2+Math.floor(anim*3)):(Math.sin(now/260+c.x*2+c.y)>.72?1:0);
      ctx.save();ctx.imageSmoothingEnabled=false;ctx.fillStyle="rgba(0,0,0,.48)";ctx.beginPath();ctx.ellipse(cx,s.y+C.tile-2,14,4,0,0,Math.PI*2);ctx.fill();ctx.shadowColor=c.locked?P.gold:col;ctx.shadowBlur=c.active?8+pulse*7:visual.burst?6:0;ctx.drawImage(pixelSheet,column*32,row*32,32,32,Math.round(s.x),Math.round(s.y),C.tile,C.tile);
      if(c.active){ctx.globalAlpha=.34+pulse*.3;ctx.strokeStyle=c.locked?P.gold:col;ctx.strokeRect(s.x+2,s.y+2,C.tile-4,C.tile-4)}
      if(visual.burst&&dungeonRenderRichFx()){ctx.globalAlpha=1-anim*.25;ctx.fillStyle=c.locked?P.gold:col;for(let n=0;n<8;n++){const a=n*1.7+now/180,rad=5+anim*(8+n%3*3);ctx.fillRect(cx+Math.cos(a)*rad,s.y+10+Math.sin(a)*rad*.5,2,2)}}
      ctx.restore();chestRenderDiagnostics.assetFrames++;chestRenderDiagnostics.lastMode="legacy-sheet";chestRenderDiagnostics.lastAt=now;if(md(c,focus)<=2)label(c.active?(c.locked?"LOCKED DUNGEON CHEST":`${rar||"COMMON"} CHEST`):"CHEST OPENED",{x:s.x,y:s.y-1},c.locked?P.gold:col);continue
    }
    drawAnimatedChestFallback(c,s,col,now,anim,pulse);
    chestRenderDiagnostics.richFallbackFrames++;chestRenderDiagnostics.lastMode="rich-fallback";chestRenderDiagnostics.lastAt=now;
    if(md(c,focus)<=2)label(c.active?(c.locked?"LOCKED DUNGEON CHEST":`${rar||"COMMON"} CHEST`):"CHEST OPENED",{x:s.x,y:s.y-1},c.locked?P.gold:col)
  }
}
// Per-view mobile placards: allocate only visible labels, preserve objective
// priority, and keep text clear of existing health/status rectangles.
let r286MobileLabels=null;
function r286MobileLabelPriority(text){
  return /^(FLOOR EXIT|FINAL EXIT|COUNT VEYR)/i.test(text)?0:/TRAP|VULNERABLE|INDESTRUCTIBLE|SIGIL|OBJECTIVE|GENERATOR|RESCUE|SCOUT|SWITCH|GATE/i.test(text)?1:2;
}
function r286MobileLabelRect(row,bounds,occupied){
  const pad=3,left=bounds.x+pad,top=bounds.y+pad,right=bounds.x+bounds.w-pad,bottom=bounds.y+bounds.h-pad;
  const w=Math.min(236,Math.max(1,Math.ceil(row.w)),right-left),h=18;
  if(w<24||bottom-top<h||row.cx<bounds.x-C.tile||row.cx>bounds.x+bounds.w+C.tile||row.y<bounds.y-C.tile||row.y>bounds.y+bounds.h+C.tile)return null;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),x=clamp(Math.round(row.cx-w/2),left,right-w),y=clamp(Math.round(row.y-21),top,bottom-h);
  for(const dx of [0,-24,24,-48,48])for(const dy of [0,-20,20,-40,40,-60,60]){
    const xx=clamp(x+dx,left,right-w),yy=y+dy;if(yy<top||yy+h>bottom)continue;
    const rect={x:xx,y:yy,w,h};
    if(!occupied.some(o=>rect.x<o.x+o.w+2&&rect.x+rect.w+2>o.x&&rect.y<o.y+o.h+2&&rect.y+rect.h+2>o.y))return rect;
  }
  return null;
}
function r286ReserveMobileLabel(rect){
  if(r286MobileLabels&&r286MobileLabels.occupied.length<128)r286MobileLabels.occupied.push(rect);
}
function r286FlushMobileLabels(){
  const state=r286MobileLabels;if(!state)return;
  const rows=state.rows.sort((a,b)=>a.priority-b.priority||a.distance-b.distance);
  ctx.save();try{
    ctx.font='bold 12px Consolas, "Courier New"';ctx.textAlign="center";ctx.shadowBlur=0;
    for(const row of rows){
      const rect=r286MobileLabelRect(row,state.bounds,state.occupied);if(!rect)continue;
      state.occupied.push(rect);
      ctx.fillStyle="rgba(5,3,8,.94)";ctx.fillRect(rect.x,rect.y,rect.w,rect.h);
      ctx.fillStyle=row.col;ctx.fillText(row.text,rect.x+rect.w/2,rect.y+13,Math.max(1,rect.w-8));
    }
  }finally{ctx.restore()}
}
function label(text,s,col=P.white){if(r286MobileLabels){const state=r286MobileLabels;if(state.rows.length<96){const cx=s.x+C.tile/2;ctx.save();try{ctx.font='bold 12px Consolas, "Courier New"';state.rows.push({text:String(text),col,cx,y:s.y,w:ctx.measureText(text).width+12,priority:r286MobileLabelPriority(text),distance:Math.hypot(cx-state.centerX,s.y-state.centerY)})}finally{ctx.restore()}}return}ctx.save();ctx.font='bold 14px Consolas, "Courier New"';const w=Math.min(260,ctx.measureText(text).width+16);ctx.fillStyle="rgba(5,3,8,.94)";ctx.fillRect(s.x+C.tile/2-w/2,s.y-21,w,20);ctx.fillStyle=col;ctx.textAlign="center";ctx.fillText(text,s.x+C.tile/2,s.y-6);ctx.restore()}
function drawTransientHealth(ent,s,col=P.green){
  if(!(ent?.hpBarMs>0))return;
  const hp=Number(ent.health??ent.hp),max=Number(ent.maxHealth??ent.maxHp);if(!(max>0))return;
  const pct=Math.max(0,Math.min(1,hp/max)),arm=Number(ent.armor||0),maxArm=Number(ent.maxArmor||0),hasArm=maxArm>0,w=Math.max(C.tile,48),x=s.x+C.tile/2-w/2,y=s.y-(hasArm?36:28);
  if(typeof r286ReserveMobileLabel==="function")r286ReserveMobileLabel({x:x-2,y:y-12,w:w+4,h:hasArm?48:22});
  ctx.save();ctx.fillStyle="rgba(4,2,8,.94)";ctx.fillRect(x-2,y-12,w+4,hasArm?31:22);ctx.strokeStyle="#efe6ff";ctx.lineWidth=1;ctx.strokeRect(x,y,w,8);
  ctx.fillStyle=pct>.5?P.green:pct>.25?P.gold:P.red;ctx.fillRect(x+1,y+1,(w-2)*pct,6);
  ctx.fillStyle=col;ctx.font='bold 10px Consolas, "Courier New"';ctx.textAlign="center";ctx.fillText(`${Math.max(0,Math.ceil(hp))}/${Math.ceil(max)} HP`,s.x+C.tile/2,y-3);
  if(hasArm){const ap=Math.max(0,Math.min(1,arm/maxArm));ctx.strokeStyle=P.cyan;ctx.strokeRect(x,y+12,w,6);ctx.fillStyle=P.blue;ctx.fillRect(x+1,y+13,(w-2)*ap,4);ctx.fillStyle=P.cyan;ctx.fillText(`ARM ${Math.ceil(arm)}`,s.x+C.tile/2,y+29)}ctx.restore();
}
function enemyScreen(e){let v=enemyVisuals.get(e.id);if(!v){v={rx:e.x,ry:e.y};enemyVisuals.set(e.id,v)}const rate=e.aiState==="chase"?.26:.14;if(typeof W!=="undefined"&&W.interpolateMovement)W.interpolateMovement(v,e,rate);else{v.rx+=(e.x-v.rx)*rate;v.ry+=(e.y-v.ry)*rate}return ws(v.rx,v.ry)}
function px(cx,cy,x,y,w,h,col){ctx.fillStyle=col;ctx.fillRect(Math.round(cx+x),Math.round(cy+y),w,h)}
function enemySpriteSeed(e){let h=2166136261;for(const ch of String(e?.id||e?.kind||"enemy")){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function enemyPalette(k,e){
  const sets={
    spider:["#342737","#110e14","#8b708c","#d9d5e2"],skeleton:["#d7cfad","#6e6757","#fff4cf","#9fd8c8"],knight:["#727987","#272c35","#c5ced8","#e1a845"],scout:["#7452b7","#39275f","#bb9df0","#54e7ff"],hunter:["#c88c26","#5b3816","#ffe080","#ef476f"],ambusher:["#9c3f82","#471b4b","#ff82d1","#70efff"],guard:["#853844","#3b1d29","#d18b84","#68e0e8"],charger:["#327b94","#163d50","#7cd7e4","#ff6d43"],ranger:["#3c619d","#192d51","#79aaf0","#ffcb63"],root:["#477d3d","#213c24","#9dc46f","#e8d36c"],cook:["#a95f2f","#4d2b20","#f2e4c8","#ff7b47"],firebreather:["#477d4b","#203d30","#92c66c","#ff7a35"],ghost:["#6d719c","#2e3156","#bacaff","#6cecff"],treasure:["#688443","#304a25","#d4e66f","#ffd85a"],guardian:["#7c2947","#35152a","#e27991","#ffd85a"]};
  let [main,dark,light,accent]=sets[k]||sets.guardian;if(e.exitWarden){main="#67328d";dark="#29143e";light="#bc79ed";accent=P.gold}else if(e.guardian){main="#8b273f";dark="#3a101f";light="#ea7284";accent=P.red}else if(e.champion){main="#356785";dark="#173246";light="#75d9e8";accent=P.cyan}
  if((e.flash||0)>0){light="#ffffff";main="#9deeff"}return{main,dark,light,accent,outline:"#100b16"}
}
function drawEnemyTorch(x,y,phase){
  px(0,0,x-2,y,4,17,"#5c351d");px(0,0,x-3,y+3,6,3,"#aa7131");ctx.save();ctx.shadowColor=P.orange;ctx.shadowBlur=18;const sway=Math.round(Math.sin(phase*1.7)*2);px(0,0,x-5+sway,y-11,10,9,"#d84a27");px(0,0,x-3-sway,y-15,7,10,P.orange);px(0,0,x-1,y-13,4,8,P.gold);px(0,0,x,y-12,2,4,"#fff4b0");ctx.restore()
}
function drawEnemyArmour(e,pal){
  if(!(e.armor>0||e.guardian||e.champion||e.exitWarden))return;ctx.save();ctx.globalAlpha=.92;px(0,0,-13,-5,6,7,pal.light);px(0,0,7,-5,6,7,pal.light);px(0,0,-10,-3,3,11,pal.dark);px(0,0,7,-3,3,11,pal.dark);ctx.fillStyle=pal.accent;ctx.fillRect(-2,-1,4,4);ctx.restore()
}
const ENEMY_WALK_RENDER_FRAMES=Object.freeze([-3,-2,0,2,3,2,0,-2]);
const ENEMY_ATTACK_RENDER_FRAMES=Object.freeze([
  Object.freeze({lunge:0,bob:0,lean:-.05,scaleX:1,scaleY:1}),
  Object.freeze({lunge:-1,bob:-1,lean:-.1,scaleX:.98,scaleY:1.02}),
  Object.freeze({lunge:2,bob:-2,lean:.08,scaleX:1.04,scaleY:.98}),
  Object.freeze({lunge:4,bob:-1,lean:.13,scaleX:1.07,scaleY:.96}),
  Object.freeze({lunge:2,bob:0,lean:.06,scaleX:1.03,scaleY:.98}),
  Object.freeze({lunge:0,bob:0,lean:0,scaleX:1,scaleY:1})
]);
function r291EnemyAttackMotion(e,progress,still=false){
  const p=Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0));
  const action=String(e?._attackAnimKind||"attack"),kind=String(e?.follower?.kind||e?.kind||"");
  const profile=action==="breath"?"breath":action==="cast"?"cast":action==="ranged"?"ranged":action==="charge-melee"||kind==="charger"?"charge":kind==="spider"?"pounce":kind==="ghost"?"phase":kind==="knight"||kind==="guardian"||e?.guardian?"heavy":kind==="ambusher"?"quick":"strike";
  if(still)return {profile,lunge:0,bob:0,lean:0,scaleX:1,scaleY:1};
  const wind=p<.30?Math.sin(Math.PI*p/.30):0;
  const strike=p>.25?Math.sin(Math.PI*(p-.25)/.75):0;
  const pulse=p>.30?Math.sin(Math.PI*(p-.30)/.70):0;
  let lunge=0,bob=0,lean=0,scaleX=1,scaleY=1;
  switch(profile){
    case "ranged":lunge=-1.7*pulse;bob=-.5*wind;lean=-.045*pulse;scaleX-=.025*pulse;scaleY+=.025*pulse;break;
    case "cast":bob=-2.6*strike;scaleX+=.035*wind;scaleY+=.055*strike;break;
    case "breath":lunge=-1.6*wind+1.6*strike;bob=-.6*strike;lean=.045*strike;scaleX+=.07*strike;scaleY-=.025*strike;break;
    case "charge":lunge=-1.8*wind+5*strike;bob=.6*wind-.8*strike;lean=.13*strike;scaleX+=.08*strike;scaleY-=.06*strike;break;
    case "pounce":lunge=-1.2*wind+4.4*strike;bob=1.2*wind-3.3*strike;scaleX+=.075*strike;scaleY-=.10*wind;break;
    case "phase":lunge=2.2*strike;bob=-2.8*strike;scaleX-=.025*strike;scaleY+=.04*strike;break;
    case "heavy":lunge=-2.1*wind+3.2*strike;bob=-1.4*wind+.5*strike;lean=-.09*wind+.12*strike;scaleX+=.05*strike;scaleY-=.035*strike;break;
    case "quick":lunge=-.9*wind+4.1*pulse;bob=-1.7*pulse;lean=.1*pulse;scaleX+=.045*pulse;break;
    default:lunge=-1.3*wind+3.1*strike;bob=-1.2*strike;lean=-.045*wind+.075*strike;scaleX+=.045*strike;scaleY-=.025*strike;
  }
  return {profile,lunge,bob,lean,scaleX,scaleY};
}
function r291EnemyWalking(e){
  if(typeof enemyVisuals!=="undefined"&&enemyVisuals?.get){
    const v=enemyVisuals.get(e?.id);
    if(v&&[e?.x,e?.y,v.rx,v.ry].every(Number.isFinite))return Math.abs(e.x-v.rx)+Math.abs(e.y-v.ry)>.035;
  }
  return e?.aiState==="chase"||e?.aiState==="search";
}
function r291ActorContact(s,t,elite=false,hover=false){
  const cx=s.x+t*.5,cy=s.y+t-.06*t,w=t*(elite?.43:.32),h=t*(elite?.12:.085);
  ctx.save();try{
    ctx.shadowBlur=0;ctx.globalCompositeOperation="source-over";
    ctx.fillStyle=hover?"rgba(5,4,8,.23)":"rgba(5,4,8,.34)";
    ctx.beginPath();ctx.ellipse(cx,cy,w,h,0,0,Math.PI*2);ctx.fill();
    if(!hover){ctx.fillStyle="rgba(5,4,8,.20)";ctx.beginPath();ctx.ellipse(cx,cy-t*.018,w*.71,h*.57,0,0,Math.PI*2);ctx.fill()}
  }finally{ctx.restore()}
}
function enemyAnimationPose(e,time=performance.now()){
  const seed=enemySpriteSeed(e),walking=r291EnemyWalking(e),hit=Number(e.hitStunMs||0)>0;
  if(hit){const frame=Math.floor(Math.max(0,Number(e.hitStunMs||0))/70)%4,jolt=[-2,2,-1,0][frame];return{state:"hit",frame,stride:0,bob:frame===1?-1:0,lunge:jolt,lean:jolt*.025,scaleX:1.04,scaleY:.96}}
  const attackMs=Math.max(180,Number(e._attackAnimMs||360)),attackAge=time-Number(e._attackAnimAt||-Infinity);
  if(attackAge>=0&&attackAge<attackMs){const progress=Math.max(0,Math.min(.999999,attackAge/attackMs)),frame=Math.min(ENEMY_ATTACK_RENDER_FRAMES.length-1,Math.floor(progress*ENEMY_ATTACK_RENDER_FRAMES.length)),pose=r291EnemyAttackMotion(e,progress,(typeof dungeonReducedMotion==="function"&&dungeonReducedMotion())||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich"));return{state:String(e._attackAnimKind||"attack"),frame,stride:frame<3?-1:frame===3?2:0,...pose}}
  if(walking){const frame=(Math.floor(time/78)+(seed%ENEMY_WALK_RENDER_FRAMES.length))%ENEMY_WALK_RENDER_FRAMES.length,stride=ENEMY_WALK_RENDER_FRAMES[frame];return{state:"move",frame,stride,bob:[0,-1,-2,-1,0,-1,-2,-1][frame],lunge:0,lean:stride*.008,scaleX:1,scaleY:1}}
  const frame=(Math.floor(time/180)+(seed%6))%6;return{state:"idle",frame,stride:0,bob:[0,0,-1,0,0,1][frame],lunge:0,lean:[0,-.01,0,.01,0,0][frame],scaleX:1,scaleY:1}
}
function drawPixelEnemySprite(e,cx,cy){
  const f=e.follower,k=f?.kind||e.kind||"guardian",isDeath=Boolean(e.deathStalker&&e.voidStalker),elite=Boolean(f||e.champion||e.guardian||e.exitWarden),seed=enemySpriteSeed(e),still=(typeof dungeonReducedMotion==="function"&&dungeonReducedMotion())||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich"),now=still?0:performance.now(),phase=now/210+(seed%37),walking=e.aiState==="chase"||e.aiState==="search",anim=still?{stride:0,bob:0,lunge:0,lean:0,scaleX:1,scaleY:1}:enemyAnimationPose(e,now),stride=anim.stride,bob=anim.bob,facing=(e.facing?.x||(seed%2?1:-1))<0?-1:1,pal=enemyPalette(k,e);
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(Math.round(cx+facing*(anim.lunge||0)),Math.round(cy+bob));ctx.scale(facing*(anim.scaleX||1),anim.scaleY||1);ctx.rotate((anim.lean||0)*facing);ctx.shadowColor=isDeath?"#ff183f":elite?pal.accent:pal.main;ctx.shadowBlur=still?0:isDeath?8:elite?13:7;
  if(elite&&!isDeath){ctx.save();ctx.globalAlpha=.42+.18*Math.sin(phase);ctx.strokeStyle=pal.accent;ctx.lineWidth=1.5;ctx.rotate(phase*.08);ctx.strokeRect(-18,-18,36,36);ctx.rotate(Math.PI/4);ctx.strokeRect(-13,-13,26,26);ctx.restore()}
  if(isDeath){
    // Death Stalker retains its distinct four-eyed void silhouette. The ward
    // changes the cloth/eye light, not invulnerability or combat ownership.
    const broken=Boolean(e.v142WardBroken&&e.v142WardState!=="defeated"),rim=broken?"#936bb2":"#70334d",eye=broken?"#d9acff":"#ff5265";
    const sway=still?0:Math.sin(phase*.85)*2,trail=still?0:Math.sin(phase*.61)*1.6;
    ctx.shadowBlur=0;
    // Broad back folds and curved translucent trailing cloth.
    ctx.save();try{
      ctx.globalAlpha*=.50;
      for(let n=0;n<4;n++){
        const x=-15+n*10+(still?0:Math.sin(phase+n)*2);
        ctx.strokeStyle=n%2?rim:"#38243d";ctx.lineWidth=3;
        ctx.beginPath();ctx.moveTo(x,6);ctx.quadraticCurveTo(x+trail*(n%2?1:-1),15,x-3,23+sway);ctx.stroke();
      }
    }finally{ctx.restore()}
    const cloak=()=>{ctx.beginPath();ctx.moveTo(-18,16);ctx.lineTo(-14,-7);ctx.lineTo(-9,-17);ctx.lineTo(0,-22);ctx.lineTo(9,-17);ctx.lineTo(14,-7);ctx.lineTo(18,16+sway);ctx.lineTo(10,12);ctx.lineTo(5,20-trail);ctx.lineTo(0,14);ctx.lineTo(-6,21+sway);ctx.lineTo(-11,12);ctx.closePath()};
    const cloth=typeof ctx.createLinearGradient==="function"?ctx.createLinearGradient(-18,-14,18,20):null;
    if(cloth?.addColorStop){cloth.addColorStop(0,"#352238");cloth.addColorStop(.42,"#100b18");cloth.addColorStop(.76,"#1c1225");cloth.addColorStop(1,"#08060d")}
    ctx.fillStyle=cloth||"#100b18";cloak();ctx.fill();ctx.strokeStyle=rim;ctx.lineWidth=1.5;ctx.stroke();
    for(const side of [-1,1]){
      ctx.strokeStyle=side<0?"#55405b":"#302337";ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(side*10,-8);ctx.quadraticCurveTo(side*7,4,side*(12+trail),15+sway);ctx.stroke();
      ctx.beginPath();ctx.moveTo(side*5,-5);ctx.quadraticCurveTo(side*3,9,side*6,18-sway);ctx.stroke();
      px(0,0,side<0?-16:11,-8,5,4,"#69526a");
      px(0,0,side<0?-16:11,-5,5,2,"#282131");
    }
    px(0,0,-12,-15,24,13,"#0a070d");px(0,0,-15,-19,5,8,"#3c293e");px(0,0,10,-19,5,8,"#3c293e");px(0,0,-3,-25,6,8,rim);
    for(const x of [-8,-3,3,8]){px(0,0,x-1,-10,3,3,eye);px(0,0,x,-10,1,1,"#fff3ed")}
    px(0,0,-11,-1,22,3,"#2d2537");px(0,0,-7,5,4,8,"#341f39");px(0,0,3,5,4,8,"#341f39");
    if(!still){ctx.save();try{
      for(let n=0;n<6;n++){const angle=phase*.5+n*1.73,r=18+n%3*3;ctx.globalAlpha=.18+.16*Math.sin(phase+n)**2;ctx.fillStyle=n%2?eye:rim;ctx.beginPath();ctx.ellipse(Math.cos(angle)*r,Math.sin(angle*1.2)*13-3,.8+n%2*.4,1.5,0,0,Math.PI*2);ctx.fill()}
    }finally{ctx.restore()}}
    ctx.restore();return
  }
  // Animated legs shared by humanoids; each family then receives a unique silhouette and equipment.
  const legA=Math.round(stride*2),legB=-legA;
  if(!["firebreather","ghost","spider"].includes(k)){px(0,0,-8+legA,8,6,9,pal.dark);px(0,0,2+legB,8,6,9,pal.dark);px(0,0,-10+legA,15,8,3,pal.outline);px(0,0,2+legB,15,8,3,pal.outline)}
  if(k==="spider"){
    // Dustweb Spider: all eight legs scuttle independently instead of sliding.
    const scuttle=Math.sin(phase*2.7)*3;ctx.strokeStyle=pal.light;ctx.lineWidth=2.5;for(let n=0;n<4;n++){const y=-5+n*4,kick=(n%2?scuttle:-scuttle);for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*7,y);ctx.lineTo(side*(13+Math.abs(kick)),y-5+n*2);ctx.lineTo(side*(20+kick),y+7);ctx.stroke()}}ctx.fillStyle=pal.dark;ctx.beginPath();ctx.ellipse(-5,1,10,8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=pal.main;ctx.beginPath();ctx.ellipse(7,-3,9,8,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle=pal.light;ctx.lineWidth=1.5;ctx.stroke();for(const [x,y] of [[3,-6],[7,-7],[10,-4],[5,-2]]){px(0,0,x,y,2,2,pal.accent)}ctx.fillStyle="rgba(225,232,244,.45)";ctx.beginPath();ctx.moveTo(-12,4);ctx.quadraticCurveTo(-22,10+scuttle,-18,17);ctx.strokeStyle=pal.accent;ctx.stroke()
  }else if(k==="skeleton"){
    // Low-HP skeleton: articulated bones, jaw chatter and a rusty short sword.
    ctx.strokeStyle=pal.light;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-11,7,0,Math.PI*2);ctx.stroke();px(0,0,-5,-14,3,3,"#171318");px(0,0,2,-14,3,3,"#171318");px(0,0,-3,-8,6,2,pal.dark);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(0,8);ctx.moveTo(-8,-1);ctx.lineTo(8,-1);ctx.moveTo(-6,3);ctx.lineTo(6,3);ctx.moveTo(-5,7);ctx.lineTo(-9+legA,16);ctx.moveTo(5,7);ctx.lineTo(9+legB,16);ctx.moveTo(-7,0);ctx.lineTo(-14-legA,8);ctx.moveTo(7,0);ctx.lineTo(13+legA,7);ctx.stroke();px(0,0,-11+legA,15,8,3,pal.light);px(0,0,3+legB,15,8,3,pal.light);ctx.strokeStyle="#9b6a3d";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(12+legA,6);ctx.lineTo(20+legA,-8);ctx.stroke();ctx.strokeStyle="#d7dde5";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(19+legA,-7);ctx.lineTo(24+legA,-15);ctx.stroke()
  }else if(k==="knight"){
    // Archive Knight: slow plate armour with an animated sword arc.
    const swing=(e.meleeSwingMs||0)>0?1-(e.meleeSwingMs||0)/420:0,armAngle=(e.meleeSwingMs||0)>0?-1.2+swing*2.4:.34+Math.sin(phase*.4)*.08;px(0,0,-11,-17,22,8,pal.dark);px(0,0,-9,-15,18,9,pal.main);px(0,0,-7,-12,14,3,"#11151b");for(let x=-5;x<=5;x+=5)px(0,0,x,-11,2,2,pal.accent);px(0,0,-15,-6,30,17,pal.outline);px(0,0,-12,-5,24,16,pal.main);px(0,0,-17,-5,7,10,pal.light);px(0,0,10,-5,7,10,pal.light);px(0,0,-5,-1,10,10,pal.dark);ctx.strokeStyle=pal.accent;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-6,0);ctx.lineTo(6,0);ctx.lineTo(0,8);ctx.closePath();ctx.stroke();ctx.save();ctx.translate(13,-1);ctx.rotate(armAngle);px(0,0,-2,-2,5,13,pal.light);px(0,0,-4,8,9,3,"#a56f37");px(0,0,-1,10,3,24,"#dbe3eb");px(0,0,0,12,1,20,"#ffffff");ctx.restore();if((e.meleeSwingMs||0)>0){ctx.globalAlpha=.5;ctx.strokeStyle="#fff0a8";ctx.lineWidth=3;ctx.beginPath();ctx.arc(12,-1,27,-1.1,1.1);ctx.stroke();ctx.globalAlpha=1}
  }else if(k==="scout"){
    // Tape Scout: articulated cassette automaton with spinning reels and loose tape.
    px(0,0,-14,-10,28,19,pal.outline);px(0,0,-12,-8,24,15,pal.main);px(0,0,-10,-6,20,9,pal.dark);ctx.strokeStyle=pal.light;ctx.lineWidth=2;for(const x of [-5,5]){ctx.beginPath();ctx.arc(x,-2,4,0,Math.PI*2);ctx.stroke();px(0,0,x-1,-3,2,2,pal.accent)}px(0,0,-8,4,16,2,pal.light);px(0,0,-18,-5,5,11,pal.dark);px(0,0,13,-5,5,11,pal.dark);px(0,0,-20,1,4,5,pal.light);px(0,0,16,1,4,5,pal.light);ctx.strokeStyle=pal.accent;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(7,4);ctx.quadraticCurveTo(18,11+stride*2,12,16);ctx.stroke();px(0,0,-2,-15,4,5,pal.light);px(0,0,-1,-18,2,4,pal.accent)
  }else if(k==="hunter"){
    // Joystick Hunter: plated helmet, broad pauldrons and a wired Competition Pro lance.
    px(0,0,-9,-15,18,5,pal.outline);px(0,0,-7,-13,14,9,pal.main);px(0,0,-6,-10,12,3,pal.dark);px(0,0,-5,-9,10,2,pal.accent);px(0,0,-13,-5,26,15,pal.outline);px(0,0,-10,-4,20,14,pal.main);px(0,0,-15,-4,6,7,pal.light);px(0,0,9,-4,6,7,pal.light);px(0,0,11,-9,4,23,pal.light);px(0,0,8,-13,10,5,pal.dark);px(0,0,10,-16,6,5,pal.accent);px(0,0,12,11,7,4,"#7b213d");ctx.strokeStyle="#ed5a78";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(14,14);ctx.quadraticCurveTo(20,19,6,18);ctx.stroke();px(0,0,-4,1,8,6,pal.dark);px(0,0,-2,2,4,3,pal.accent)
  }else if(k==="ambusher"){
    // Raster Ambusher: fractured assassin whose scanlines continually desynchronise.
    for(let y=-14;y<=11;y+=4){const off=Math.round(Math.sin(phase*2+y)*3),w=24-Math.abs(off)*2;px(0,0,-w/2+off,y,w,3,y%8?pal.main:pal.light)}px(0,0,-7,-8,14,8,pal.dark);px(0,0,-6,-6,4,3,"#fff");px(0,0,2,-6,4,3,pal.accent);px(0,0,-18,-1,8,3,pal.light);px(0,0,10,-1,8,3,pal.light);px(0,0,-20,-3,3,7,pal.accent);px(0,0,17,-3,3,7,pal.accent);ctx.globalAlpha=.35;px(0,0,-16+Math.sin(phase)*5,-17,12,2,P.cyan);px(0,0,7-Math.sin(phase)*4,13,10,2,P.pink);ctx.globalAlpha=1
  }else if(k==="guard"){
    // 1541 Guard: disk-drive torso, activity LED, shield and read-head baton.
    px(0,0,-11,-14,22,7,pal.outline);px(0,0,-9,-12,18,6,pal.main);px(0,0,-12,-7,24,18,pal.outline);px(0,0,-10,-5,20,14,pal.main);px(0,0,-7,-3,14,4,"#171018");px(0,0,-6,3,12,3,pal.light);px(0,0,5,-2,3,3,pal.accent);ctx.fillStyle=pal.dark;ctx.beginPath();ctx.moveTo(-19,-6);ctx.lineTo(-11,-9);ctx.lineTo(-11,10);ctx.lineTo(-17,14);ctx.lineTo(-22,7);ctx.closePath();ctx.fill();ctx.strokeStyle=pal.light;ctx.stroke();px(0,0,13,-6,4,21,pal.light);px(0,0,11,-9,8,4,pal.dark);px(0,0,14,12,6,3,pal.accent)
  }else if(k==="charger"){
    // Dungeon Charger: low, horned siege brute with piston shoulders.
    px(0,0,-15,-10,30,8,pal.outline);px(0,0,-12,-12,24,12,pal.main);px(0,0,-14,-2,28,14,pal.main);px(0,0,-19,-6,8,11,pal.light);px(0,0,11,-6,8,11,pal.light);px(0,0,-6,-9,4,3,"#fff");px(0,0,3,-9,4,3,"#fff");px(0,0,12,-13,12,4,pal.light);px(0,0,20,-15,7,3,pal.accent);px(0,0,-7,4,14,5,pal.dark);px(0,0,-16,8,7,7,pal.dark);px(0,0,9,8,7,7,pal.dark);if((e.chargeTelegraphMs||0)>0){ctx.globalAlpha=.7;px(0,0,24,-17,5,5,P.red);px(0,0,30,-17,3,3,P.orange);ctx.globalAlpha=1}
  }else if(k==="ranger"){
    // Archive Ranger: deep hood, layered cloak, scope and long pulse rifle.
    ctx.fillStyle=pal.dark;ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(-11,-7);ctx.lineTo(-9,13);ctx.lineTo(0,9);ctx.lineTo(9,13);ctx.lineTo(11,-7);ctx.closePath();ctx.fill();px(0,0,-8,-12,16,9,pal.main);px(0,0,-5,-9,10,5,"#0b0b16");px(0,0,1,-8,3,2,pal.accent);px(0,0,-11,-3,15,5,pal.main);px(0,0,3,-5,20,5,pal.light);px(0,0,18,-7,7,9,pal.dark);px(0,0,8,-8,6,3,pal.accent);px(0,0,22,-3,5,2,P.cyan);px(0,0,-7,3,12,7,pal.main)
  }else if(k==="root"){
    // Root Caster: bark plates, branching crown, vine claws and a glowing seed core.
    px(0,0,-8,-13,16,11,pal.dark);px(0,0,-11,-5,22,17,pal.main);px(0,0,-7,-9,4,3,pal.light);px(0,0,3,-9,4,3,pal.light);px(0,0,-3,0,6,7,pal.accent);ctx.strokeStyle=pal.light;ctx.lineWidth=3;for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*5,-13);ctx.lineTo(side*11,-19);ctx.lineTo(side*15,-17);ctx.moveTo(side*10,-18);ctx.lineTo(side*9,-23);ctx.stroke();ctx.beginPath();ctx.moveTo(side*10,0);ctx.quadraticCurveTo(side*18,4+stride*2,side*19,13);ctx.stroke()}px(0,0,-13,8,5,9,pal.dark);px(0,0,8,8,5,9,pal.dark)
  }else if(k==="cook"){
    // CPU Cook: towering chef hat, glowing processor face, apron, pan and cleaver.
    px(0,0,-11,-18,22,6,"#f2eadb");px(0,0,-8,-22,6,7,"#fff8e9");px(0,0,-1,-24,7,9,"#fff8e9");px(0,0,5,-21,6,6,"#eee4d2");px(0,0,-8,-13,16,9,pal.main);px(0,0,-5,-10,10,4,"#161118");px(0,0,-3,-9,6,2,pal.accent);px(0,0,-11,-4,22,16,pal.main);px(0,0,-6,-2,12,13,"#efe3cc");px(0,0,-2,0,4,8,pal.accent);px(0,0,10,-4,13,4,pal.light);ctx.strokeStyle=pal.light;ctx.lineWidth=3;ctx.beginPath();ctx.arc(22,-2,7,0,Math.PI*2);ctx.stroke();px(0,0,-17,-4,5,16,"#b9c6cb");px(0,0,-19,-8,9,5,pal.light)
  }else if(k==="firebreather"){
    // Firebreather: animated wings, plated dragon body, horns, tail and ember breath.
    const wing=Math.round(Math.sin(phase)*3);ctx.fillStyle=pal.dark;ctx.beginPath();ctx.moveTo(-6,-5);ctx.lineTo(-20,-15-wing);ctx.lineTo(-16,3);ctx.lineTo(-6,5);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(4,-5);ctx.lineTo(17,-15+wing);ctx.lineTo(15,4);ctx.lineTo(4,5);ctx.closePath();ctx.fill();px(0,0,-12,-8,24,17,pal.main);px(0,0,-8,-13,16,8,pal.main);px(0,0,7,-10,13,9,pal.light);px(0,0,16,-7,9,5,pal.dark);px(0,0,21,-5,7,3,P.orange);px(0,0,25,-6,5,2,P.gold);px(0,0,-5,-12,3,3,"#fff");px(0,0,1,-12,3,3,"#fff");px(0,0,-12,7,5,8,pal.dark);px(0,0,7,7,5,8,pal.dark);ctx.strokeStyle=pal.main;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-11,4);ctx.quadraticCurveTo(-24,7+stride*2,-20,16);ctx.stroke();px(0,0,-23,14,6,3,pal.accent)
  }else if(k==="ghost"){
    // Ghost Byte: translucent sheet of corrupted memory with trailing hexadecimal fragments.
    ctx.save();ctx.globalAlpha=.72+.12*Math.sin(phase);ctx.fillStyle=pal.main;ctx.beginPath();ctx.moveTo(-13,14);ctx.lineTo(-12,-7);ctx.quadraticCurveTo(-8,-18,0,-18);ctx.quadraticCurveTo(9,-18,12,-7);ctx.lineTo(14,14);ctx.lineTo(8,9);ctx.lineTo(3,16);ctx.lineTo(-2,9);ctx.lineTo(-8,16);ctx.closePath();ctx.fill();ctx.strokeStyle=pal.light;ctx.lineWidth=2;ctx.stroke();px(0,0,-7,-8,5,4,"#0a1530");px(0,0,3,-8,5,4,"#0a1530");px(0,0,-5,1,11,2,pal.accent);for(let n=0;n<5;n++)px(0,0,-14+n*7+Math.sin(phase+n)*3,17+n%2*4,3,2,n%2?pal.light:pal.accent);ctx.restore()
  }else if(k==="treasure"){
    // Treasure Goblin: oversized ears, grin, coin-stuffed pack and dangling key.
    px(0,0,-9,-14,18,11,pal.main);px(0,0,-16,-11,8,6,pal.light);px(0,0,8,-11,8,6,pal.light);px(0,0,-6,-10,3,3,"#fff");px(0,0,3,-10,3,3,"#fff");px(0,0,-5,-4,10,3,"#f5efcf");px(0,0,-11,-3,20,15,pal.main);px(0,0,7,-2,13,15,"#8c5b27");px(0,0,10,0,8,8,P.gold);px(0,0,12,2,4,4,"#fff1a0");px(0,0,-15,0,5,11,pal.dark);px(0,0,-17,9,6,3,P.gold)
  }else{
    // Guardian, champion and Sigil Warden: imposing plate armour and powered halberd.
    px(0,0,-10,-17,20,5,pal.outline);px(0,0,-8,-15,16,10,pal.main);px(0,0,-6,-12,12,3,"#100b16");px(0,0,-5,-11,10,2,pal.accent);px(0,0,-14,-6,28,17,pal.outline);px(0,0,-11,-5,22,16,pal.main);px(0,0,-16,-6,7,9,pal.light);px(0,0,9,-6,7,9,pal.light);px(0,0,-5,-1,10,9,pal.dark);px(0,0,-2,1,4,5,pal.accent);px(0,0,14,-14,4,30,pal.light);px(0,0,10,-17,12,5,pal.accent);px(0,0,17,-21,4,9,pal.accent);px(0,0,11,13,10,3,pal.dark);if(e.exitWarden){ctx.strokeStyle=P.gold;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,2,8,0,Math.PI*2);ctx.stroke()}
  }
  drawEnemyArmour(e,pal);
  if(f){const portrait=avatarImages?.get?.(f.name);if(portrait?.complete&&portrait.naturalWidth){ctx.save();ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;ctx.globalAlpha=.98;ctx.drawImage(portrait,-7,-14,14,14);ctx.strokeStyle=P.gold;ctx.lineWidth=1.5;ctx.strokeRect(-8,-15,16,16);ctx.restore()}ctx.fillStyle=P.gold;ctx.font='bold 6px "Courier New"';ctx.textAlign="center";ctx.fillText(f.initials||String(f.name||e?.kind||"EN").slice(0,2).toUpperCase(),0,8);drawEnemyTorch(17,-1,phase)}
  if((e.hitStunMs||0)>0){ctx.globalAlpha=.8;for(let n=0;n<5;n++){const a=phase+n*1.26;px(0,0,Math.cos(a)*17,Math.sin(a)*12-7,3,3,n%2?P.cyan:"#fff")}}
  ctx.restore()
}
function enemyCreditPreviewEntity(row){
  const key=String(row?.key||""),kind=String(row?.kind||"guardian"),name=String(row?.name||"Enemy"),enemy={id:`credit-${key||kind}`,kind,alive:true,aiState:"idle",facing:{x:1,y:0},armor:0,flash:0};
  if(Number.isInteger(row?.bossFloor)&&row.bossFloor>=1&&row.bossFloor<=15){enemy.r114GrotesqueBoss=true;enemy.r114BossFloor=row.bossFloor}
  if(typeof row?.role==="string"&&row.role){enemy.r299Role=row.role;if(row.role==="shield")enemy.r302ShieldCharges=1}
  if(row?.named&&key!=="count-loadula")enemy.follower={name,kind,initials:row.initials||name.slice(0,2).toUpperCase(),avatar:row.avatar||""};
  if(key==="death-stalker"){enemy.deathStalker=true;enemy.voidStalker=true;enemy.stalker=true}
  if(key==="archive-wraith")enemy.horrorCreature=true;
  if(key==="sigil-warden")enemy.exitWarden=true;
  if(key.startsWith("champion:"))enemy.champion=true;
  if(key==="citadel-guardian")enemy.guardian=true;
  if(key==="treasure-goblin")enemy.treasureGoblin=true;
  if(kind==="cofferMimic")enemy.r482MimicAwake=true;
  return enemy
}
function drawCountLoadulaCreditSprite(cx,cy){
  ctx.save();ctx.translate(cx,cy+2);ctx.imageSmoothingEnabled=false;ctx.shadowColor="#ff314f";ctx.shadowBlur=17;
  ctx.fillStyle="#09050c";ctx.beginPath();ctx.moveTo(-18,17);ctx.lineTo(-15,-5);ctx.lineTo(-10,-15);ctx.lineTo(0,-9);ctx.lineTo(10,-15);ctx.lineTo(15,-5);ctx.lineTo(18,17);ctx.lineTo(10,12);ctx.lineTo(5,20);ctx.lineTo(0,13);ctx.lineTo(-6,21);ctx.lineTo(-11,12);ctx.closePath();ctx.fill();ctx.strokeStyle="#5c172c";ctx.lineWidth=3;ctx.stroke();
  px(0,0,-20,-5,8,10,"#2b1324");px(0,0,12,-5,8,10,"#2b1324");px(0,0,-18,-7,6,4,"#ff314f");px(0,0,12,-7,6,4,"#ff314f");px(0,0,-12,-16,24,8,"#160a16");px(0,0,-9,-20,18,12,"#eee6ef");px(0,0,-7,-17,14,6,"#b8aebb");px(0,0,-6,-15,4,3,"#ff314f");px(0,0,2,-15,4,3,"#ff314f");px(0,0,-5,-14,2,1,"#fff");px(0,0,3,-14,2,1,"#fff");
  ctx.fillStyle="#7e6432";ctx.beginPath();ctx.moveTo(-9,-21);ctx.lineTo(-7,-28);ctx.lineTo(-2,-23);ctx.lineTo(0,-30);ctx.lineTo(3,-23);ctx.lineTo(8,-28);ctx.lineTo(9,-21);ctx.closePath();ctx.fill();ctx.strokeStyle=P.gold;ctx.lineWidth=1;ctx.stroke();px(0,0,-5,-2,10,13,"#211226");ctx.strokeStyle="#ff314f";ctx.strokeRect(-5,-2,10,13);ctx.beginPath();ctx.moveTo(-3,0);ctx.lineTo(3,0);ctx.lineTo(-3,9);ctx.lineTo(3,9);ctx.closePath();ctx.stroke();px(0,0,-1,4,2,3,P.gold);ctx.restore()
}
// R399: use the actual cached combat cells for ordinary modern enemies.
function r399CreditCombatCell(preview){
  if(preview.r114GrotesqueBoss)return r380BossCanvas(preview.r114BossFloor,"idle",0,0);
  if(preview.follower||preview.treasureGoblin||preview.deathStalker||preview.voidStalker)return null;
  const kind=r329EnemyArtKind(preview);
  if(!Object.prototype.hasOwnProperty.call(r322EnemyPalettes,kind))return null;
  return r322EnemyCanvas(kind,punyEnemyDirectionRow(preview),"idle",0);
}
function r399CreditBackdrop(g,size,named){
  const glow=g.createRadialGradient(32,27,3,32,32,38);glow.addColorStop(0,named?"#342347":"#202a42");glow.addColorStop(1,"#06040a");
  g.fillStyle=glow;g.fillRect(0,0,size,size);
  g.fillStyle="rgba(0,0,0,.42)";g.beginPath();g.ellipse(32,54,18,5,0,0,Math.PI*2);g.fill();
}
function renderEnemyCreditAvatar(target,row){
  if(!target?.getContext||!row||target===canvas)return false;
  const out=target.getContext("2d");if(!out||out===ctx)return false;
  const size=64,preview=enemyCreditPreviewEntity(row),count=String(row.key||"")==="count-loadula";
  const cell=count?null:r399CreditCombatCell(preview);
  if(cell){
    target.width=size;target.height=size;out.imageSmoothingEnabled=false;
    r399CreditBackdrop(out,size,row.named);
    const w=48,h=Math.round(w*cell.height/cell.width);
    out.drawImage(cell,Math.round((size-w)/2),53-h,w,h);
    return true;
  }
  // Legacy/named painters own the shared context. Preserve its exact pixels
  // and clip the temporary portrait so even oversized art cannot spill.
  // If the canvas cannot be read, decline rather than erase gameplay.
  let prior;
  try{prior=ctx.getImageData(0,0,size,size)}catch(_){return false}
  target.width=size;target.height=size;
  ctx.save();
  try{
    ctx.setTransform(1,0,0,1,0,0);ctx.beginPath();ctx.rect(0,0,size,size);ctx.clip();
    ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.shadowBlur=0;ctx.filter="none";
    ctx.clearRect(0,0,size,size);r399CreditBackdrop(ctx,size,row.named);
    if(count)drawCountLoadulaCreditSprite(32,35);
    else if(!drawPunyEnemySprite(preview,32,34)&&!drawAuthoredDungeonEnemySprite(preview,32,34))drawPixelEnemySprite(preview,32,34);
    out.imageSmoothingEnabled=false;out.drawImage(canvas,0,0,size,size,0,0,size,size);
    return true;
  }catch(_){return false}finally{
    ctx.restore();ctx.putImageData(prior,0,0);
  }
}
window.CCGRenderEnemyCreditAvatar=renderEnemyCreditAvatar;
const enemyDefeatVisuals=[];
function queueEnemyDefeatVisual(fx){
  if(!fx||!Number.isFinite(Number(fx.x))||!Number.isFinite(Number(fx.y)))return;
  enemyDefeatVisuals.push({...fx,startedAt:performance.now()});
  if(enemyDefeatVisuals.length>12)enemyDefeatVisuals.splice(0,enemyDefeatVisuals.length-12)
}
window.CCGQueueEnemyDefeatVisual=queueEnemyDefeatVisual;
function drawEnemyDefeatVisuals(){
  const now=performance.now(),duration=540,reduced=typeof dungeonReducedMotion==="function"&&dungeonReducedMotion(),quality=typeof dungeonRenderQuality==="function"?dungeonRenderQuality():"rich";
  for(let i=enemyDefeatVisuals.length-1;i>=0;i--){
    const q=enemyDefeatVisuals[i],age=now-Number(q.startedAt??now);if(age>=duration){enemyDefeatVisuals.splice(i,1);continue}
    if(age<0||(typeof tileInRenderView==="function"&&!tileInRenderView(q.x,q.y,3))||!visibleTo(focus,q.x,q.y))continue;
    const elapsedProgress=Math.max(0,Math.min(.999999,age/duration)),progress=reduced?0:elapsedProgress,frame=Math.min(5,Math.floor(elapsedProgress*6)),s=ws(q.x,q.y),cx=s.x+C.tile/2,cy=s.y+C.tile/2,lean=[0,.12,.28,.48,.72,.9][frame]*(q.facing?.x<0?-1:1),scaleY=[1,.98,.9,.72,.48,.2][frame],scaleX=[1,1.03,1.08,1.12,1.16,1.2][frame],alpha=[1,.94,.8,.62,.4,.16][frame],ghost={id:`defeat-${i}`,kind:q.kind||"guardian",r299Role:q.r299Role,r302ShieldCharges:q.r302ShieldCharges,follower:q.followerKind?{kind:q.followerKind}:null,champion:Boolean(q.champion),guardian:Boolean(q.guardian),exitWarden:Boolean(q.exitWarden),deathStalker:Boolean(q.deathStalker),voidStalker:Boolean(q.voidStalker),facing:q.facing||{x:1,y:0},aiState:"idle",hitStunMs:0,flash:0,armor:0};
    ctx.save();ctx.globalAlpha=alpha;if(!reduced){ctx.translate(cx,cy+12*progress);ctx.rotate(lean);ctx.scale(scaleX,scaleY);ctx.translate(-cx,-cy)}ghost.__defeatProgress=progress;if(!drawPunyEnemySprite(ghost,cx,cy)&&!drawAuthoredDungeonEnemySprite(ghost,cx,cy))drawPixelEnemySprite(ghost,cx,cy);ctx.restore();
    if(frame>=3&&!reduced&&quality==="rich"){ctx.save();ctx.globalAlpha=(1-progress)*.7;ctx.fillStyle=q.color||P.pink;for(let n=0;n<4;n++){const a=n*Math.PI/2+now/130,r=8+progress*12;ctx.fillRect(cx+Math.cos(a)*r-1,cy+Math.sin(a)*r-1,3,3)}ctx.restore()}
  }
}

const PUNY_ENEMY_CELL=32;
const PUNY_ENEMY_IDLE_COLUMNS=Object.freeze([0,1]);
const PUNY_ENEMY_WALK_COLUMNS=Object.freeze([2,3]);
const PUNY_ENEMY_ATTACK_COLUMNS=Object.freeze([4,5,6,7]);
const PUNY_ENEMY_HURT_COLUMNS=Object.freeze([18,19,20]);
const PUNY_ENEMY_DEATH_COLUMNS=Object.freeze([21,22,23]);
const PUNY_ENEMY_FAMILY=Object.freeze({
  scout:"archer",guard:"soldier",charger:"orcGrunt",cook:"orcPeon",hexMage:"mage",berserker:"warrior",bombardier:"orcPeon"
});
const punyEnemyDiagnostics=window.__CCG_PUNY_ENEMY_DIAGNOSTICS__=window.__CCG_PUNY_ENEMY_DIAGNOSTICS__||{draws:0,fallbacks:0,states:{idle:0,move:0,attack:0,hurt:0,death:0},last:null};
function punyEnemySheet(e){
  if(e?.follower||e?.treasureGoblin||e?.deathStalker||e?.voidStalker||e?.kind==="spider"||e?.kind==="ghost")return null;
  const family=PUNY_ENEMY_FAMILY[String(e?.kind||"")]||"";
  if(family==="warrior")return lostSizzlerPixelAssets.enemyWarrior;
  if(family==="soldier")return lostSizzlerPixelAssets.enemySoldier;
  if(family==="archer")return lostSizzlerPixelAssets.enemyArcher;
  if(family==="mage")return lostSizzlerPixelAssets.enemyMage;
  if(family==="orcGrunt")return lostSizzlerPixelAssets.enemyOrcGrunt;
  if(family==="orcPeon")return lostSizzlerPixelAssets.enemyOrcPeon;
  return null
}
function punyEnemyDirectionRow(e){
  const d=e?.facing||{},x=Number(d.x||0),y=Number(d.y||0);
  if(Math.abs(y)>=Math.abs(x)&&y>0)return 0;
  if(Math.abs(x)>Math.abs(y)&&x>0)return 2;
  if(Math.abs(y)>=Math.abs(x)&&y<0)return 4;
  return 6
}
function punyEnemyAnimationFrame(e,now=performance.now()){
  if(Number.isFinite(Number(e?.__defeatProgress))){
    const progress=Math.max(0,Math.min(.999999,Number(e.__defeatProgress))),index=Math.min(PUNY_ENEMY_DEATH_COLUMNS.length-1,Math.floor(progress*PUNY_ENEMY_DEATH_COLUMNS.length));
    return{state:"death",column:PUNY_ENEMY_DEATH_COLUMNS[index],frame:index}
  }
  if(Number(e?.hitStunMs||0)>0){
    const index=Math.floor(Math.max(0,Number(e.hitStunMs||0))/70)%PUNY_ENEMY_HURT_COLUMNS.length;
    return{state:"hurt",column:PUNY_ENEMY_HURT_COLUMNS[index],frame:index}
  }
  const attackMs=Math.max(180,Number(e?._attackAnimMs||360)),attackAge=now-Number(e?._attackAnimAt||-Infinity);
  if(attackAge>=0&&attackAge<attackMs){
    const progress=Math.max(0,Math.min(.999999,attackAge/attackMs)),index=Math.min(PUNY_ENEMY_ATTACK_COLUMNS.length-1,Math.floor(progress*PUNY_ENEMY_ATTACK_COLUMNS.length));
    return{state:"attack",column:(PUNY_ENEMY_FAMILY[e?.kind]==="archer"?8:PUNY_ENEMY_FAMILY[e?.kind]==="mage"?12:4)+index,frame:index}
  }
  if(r291EnemyWalking(e)){
    const cadence=e?.kind==="scout"?85:e?.kind==="guard"?145:e?.kind==="charger"?95:e?.kind==="cook"?165:110;
    const index=(Math.floor(Math.max(0,now)/cadence)+(enemySpriteSeed(e)%PUNY_ENEMY_WALK_COLUMNS.length))%PUNY_ENEMY_WALK_COLUMNS.length;
    return{state:"move",column:PUNY_ENEMY_WALK_COLUMNS[index],frame:index}
  }
  const index=(Math.floor(now/260)+(enemySpriteSeed(e)%PUNY_ENEMY_IDLE_COLUMNS.length))%PUNY_ENEMY_IDLE_COLUMNS.length;
  return{state:"idle",column:PUNY_ENEMY_IDLE_COLUMNS[index],frame:index}
}
// Reuse the artist's actual action cells. Motion-limited settings retain
// state cues without looping or adding camera-relative movement.
function r286PunyPresentation(e,now,still){
  const pose=punyEnemyAnimationFrame(e,now);
  if(still){
    const column=pose.state==="death"?23:pose.state==="hurt"?19:pose.state==="attack"?pose.column-pose.frame+2:pose.state==="move"?2:0;
    return {...pose,column,x:0,y:0};
  }
  const d=e?.facing||{},x=Math.sign(Number(d.x)||0),y=Math.sign(Number(d.y)||0);
  let offset=0,bob=0;
  if(pose.state==="attack"){
    const age=now-Number(e?._attackAnimAt||-Infinity),duration=Math.max(180,Number(e?._attackAnimMs||360));
    const motion=r291EnemyAttackMotion(e,age/duration,false);offset=motion.lunge;bob=motion.bob;
  }else if(pose.state==="hurt"){offset=[-2,-1,0][pose.frame]}
  else if(pose.state==="move"){
    // R296: primary artist sheets retain their original two walk cells.
    // Footfall shape and cadence distinguish light, armoured and heavy actors.
    const step=pose.frame===1?1:0;
    if(e?.kind==="scout")return {...pose,x:0,y:-2*step,scaleX:1,scaleY:1+.025*step};
    if(e?.kind==="guard")return {...pose,x:0,y:-.6*step,scaleX:1+.025*step,scaleY:1-.025*step};
    if(e?.kind==="charger")return {...pose,x:0,y:-1.5*step,scaleX:1+.045*step,scaleY:1-.035*step};
    if(e?.kind==="cook")return {...pose,x:0,y:-.35*step,scaleX:1+.04*step,scaleY:1-.045*step};
    bob=step?-1:0;
  }
  return {...pose,x:x*offset,y:y*offset+bob};
}
// R322: original, pixel-grid character art for the three new combat classes.
// Paint each directional/action cell once; normal render only blits the cache.
// All dimensions are integer source pixels; no filtered vector art in gameplay.
const r322EnemyPalettes=Object.freeze({
  lanternRevenant:["#221b2b","#453446","#695362","#9b7d75","#c7aa85","#f3c16a","#fff1a4"],
  frostWeaver:["#1c2937","#304c62","#507991","#80b3c5","#b9dae1","#e0f3f2","#a8f7ff"],
  runeSiphon:["#221f39","#403356","#705388","#ad79b5","#d0a3df","#9ed7dc","#f4dbff"],
  wardingAcolyte:["#202b29","#344b40","#587153","#8c9b6b","#cfbc81","#e7dcb0","#e6f3c6"],
  ashSalamander:["#2a2021","#59362e","#8c4e35","#bd7141","#e9ad62","#ffcf7a","#fff0a3"],
  carrionRat:["#241f22","#45363a","#6e5151","#987167","#c6a48a","#e9d3a4","#e69376"],
  stormIdol:["#202934","#344758","#4d697c","#7799a7","#b6c8be","#83d8e6","#f0ffff"],
  copperScorpion:["#2d231f","#54382a","#854e30","#b57443","#ddaa69","#f1cf90","#f3e6b2"],
  cofferMimic:["#292122","#4a3029","#775039","#a3784b","#d0a15b","#f0d086","#fff0c3"],
  cofferMimicDormant:["#292122","#4a3029","#775039","#a3784b","#d0a15b","#f0d086","#fff0c3"],
  boneHound:["#29282b","#423e3b","#6e6355","#998c74","#c7baa0","#f0deba","#e79c6c"],
  shellbackBeetle:["#242c29","#36483b","#53684a","#829665","#b8be7f","#d7b679","#f4e3a3"],
  shellbackOpen:["#242c29","#36483b","#53684a","#829665","#b8be7f","#d7b679","#f4e3a3"],
  caveToad:["#1d2822","#354938","#53734b","#7d975a","#b0bd74","#dfb85c","#fff0a5"],
  bloodLeech:["#241c25","#4c2e39","#79464e","#a6605c","#d58b74","#f4c6a1","#fff0c0"],
  sporecap:["#25242a","#4b3b4a","#79525e","#ac7975","#d8a999","#c9cc93","#f6e6bd"],
  stoneGolem:["#232829","#373f3f","#58605b","#82887b","#b3b3a0","#e5ba74","#ffd792"],
  graveMoth:["#24232c","#42374b","#69516d","#957783","#d1b7ae","#91bab0","#eaf4c5"],
  sigilWarden:["#21192b","#39264d","#65457c","#a17ab5","#d3b9df","#f0d88b","#fff1bd"],
  floorGuardian:["#271b1c","#4d282b","#813d3b","#b66b58","#dca58b","#e7d0a0","#ffcb70"],
  eliteChampion:["#17232b","#294454","#466c7e","#83a9b5","#c3d7d8","#d6c6a0","#f2dc91"],
  scout:["#20271d","#34432b","#52683c","#82965a","#b6c58a","#e2d0a0","#f4d36b"],
  hunter:["#292022","#4a3030","#765044","#a77a55","#c8a879","#e5d5ae","#e9a34f"],
  ranger:["#192820","#304638","#52694b","#819369","#b5b991","#e1cda2","#e9c36a"],
  hexMage:["#171521","#29233c","#423454","#655078","#8a70a2","#c6a2d1","#ead0e9"],
  berserker:["#211b19","#3d2928","#6a3932","#a1513a","#c98552","#ead1a0","#f8e4bf"],
  bombardier:["#1b1c19","#303830","#4f5942","#78805a","#a7a477","#d3b376","#f7d391"],
  wraith:["#171727","#29253e","#43385d","#64517f","#9679ad","#c3a5d7","#f0dbff"],
  shieldKnight:["#192027","#323b43","#52616a","#788b90","#a4b6b7","#c7d4d1","#e5e9d8"],
  shieldKnightBroken:["#192027","#323b43","#52616a","#788b90","#a4b6b7","#c7d4d1","#e5e9d8"],
  spider:["#201823","#46313d","#76505a","#ad7978","#d1aa92","#f0c29a","#e84f54"],
  skeleton:["#26252a","#56504a","#8c8470","#beb29a","#e3d6b5","#fff0ce","#81c9ba"],
  root:["#20271d","#3c4429","#636140","#8b7950","#b4a26e","#d4c389","#b4ec70"],
  firebreather:["#2d1c21","#59302b","#944739","#c46c42","#e8a15a","#ffda8b","#fff0b1"]
});
function r322EnemyCell(kind,row,state,frame){
  const pal=r322EnemyPalettes[kind];if(!pal)return null;
  const width=28,height=30,pixels=new Uint8Array(width*height),colours=["",...pal,"#15161b","#333943","#606c74","#a8b1b3","#d5b389","#9d795e","#f2d5a2","#d76136","#f7af4c","#e6e7d1","#575148","#a38c61"];
  const put=(x,y,c)=>{if(x>=0&&x<width&&y>=0&&y<height)pixels[y*width+x]=c};
  const rect=(x,y,w,h,c)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)put(i,j,c)};
  const poly=(pts,c)=>{for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    let inside=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){
      const a=pts[i],b=pts[j];if((a[1]>y+.5)!==(b[1]>y+.5)&&x+.5<(b[0]-a[0])*(y+.5-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }if(inside)put(x,y,c);
  }};
  const back=row===4,side=row===2||row===6,walk=state==="move",attack=state==="attack",hurt=state==="hurt",death=state==="death",f=Math.max(0,Math.min(3,Math.floor(Number(frame)||0)));
  const bob=walk?f%2:state==="idle"?f%2:0,step=walk?(f%2?1:-1):0,arm=attack?[0,-3,-5,-1][f]:0;
  // Original iron-lantern revenant: hood, ragged robes, articulated lantern arm.
  if(kind==="lanternRevenant"){
    if(death&&f>=2){poly([[2,25],[8,21],[17,23],[23,21],[27,26],[22,29],[4,28]],1);rect(6,25,7,2,3);rect(19,23,5,5,2);rect(20,24,3,2,4);return {width,height,pixels,colours}}
    const y=bob+(hurt?2:death?3:0),reach=attack?[0,2,4,1][f]:0;
    poly([[10,3+y],[17,3+y],[21,10+y],[18,14+y],[10,14+y],[6,10+y]],1);
    poly([[11,4+y],[16,4+y],[19,10+y],[9,10+y]],3);
    poly([[10,13+y],[18,13+y],[21,19+y],[23,26],[18,25],[16,29],[12,26],[8,28],[4,25],[7,17+y]],1);
    poly([[11,14+y],[17,14+y],[19,22],[17,26],[14,24],[10,26],[7,24]],2);
    poly([[13,15+y],[16,16+y],[16,24],[13,25]],3);
    rect(9,15+y,2,7,4);rect(9+step,25,3,3,2);rect(16-step,25,3,3,2);
    if(back){rect(12,6+y,4,5,2);rect(13,13+y,2,10,4);rect(10,17+y,8,1,3)}
    else if(side){rect(14,9+y,5,4,2);rect(17,10+y,2,1,7);rect(16,14+y,2,6,4)}
    else{rect(10,9+y,8,4,2);put(12,10+y,7);put(16,10+y,7);rect(13,12+y,2,1,5);rect(11,16+y,6,2,4)}
    const lx=side?19:18,ly=16+y-reach,ax=lx+Math.min(3,reach);
    poly([[17,13+y],[20,13+y],[ax+2,ly],[ax,ly+3],[17,17+y]],3);
    rect(ax,ly,3,2,5);rect(ax+1,ly+2,1,3,4);
    rect(ax-1,ly+4,6,7,1);rect(ax,ly+5,4,5,5);rect(ax+1,ly+6,2,3,7);rect(ax-1,ly+10,6,1,4);rect(ax+2,ly+4,1,6,3);
    if(attack&&f>0){put(ax+1,ly+3,7);put(ax-2,ly+7,6);put(ax+5,ly+7,6)}
    if(row===6)for(let j=0;j<height;j++)for(let i=0;i<width/2;i++){const a=j*width+i,b=j*width+width-1-i,v=pixels[a];pixels[a]=pixels[b];pixels[b]=v}
    return {width,height,pixels,colours};
  }
  // Original pose-specific crystalline spider with articulated frost legs.
  if(kind==="frostWeaver"){
    if(death&&f>=2){poly([[3,24],[9,19],[13,23],[19,20],[25,26],[20,29],[6,28]],1);rect(8,24,4,2,5);rect(15,23,5,3,3);rect(21,25,3,2,6);return {width,height,pixels,colours}}
    const y=8+bob+(hurt?2:death?3:0),spread=attack?[0,1,3,1][f]:0;
    for(let i=0;i<4;i++){
      const yy=y+3+i*3,tip=yy+(i%2?step:-step)+(i<2?-1:1)*spread;
      poly([[9,yy],[6,yy-2],[2,tip],[1,tip+5],[3,tip+5],[4,tip+1],[7,yy+2],[10,yy+2]],1);
      rect(4,tip+1,2,2,4);put(2,tip+4,5);
      poly([[19,yy],[22,yy-2],[26,tip],[27,tip+5],[25,tip+5],[24,tip+1],[21,yy+2],[18,yy+2]],1);
      rect(22,tip+1,2,2,4);put(25,tip+4,5);
    }
    poly([[10,y],[16,y-3],[21,y+2],[22,y+9],[18,y+15],[10,y+15],[6,y+9],[7,y+3]],1);
    poly([[11,y],[16,y-1],[19,y+3],[20,y+8],[17,y+13],[11,y+13],[8,y+8]],3);
    poly([[16,y-1],[16,y+12],[9,y+7]],4);poly([[16,y-1],[19,y+3],[16,y+5]],5);
    if(side){rect(16,y+8,6,5,2);rect(19,y+9,2,1,7);rect(20,y+12,3,2,5);rect(8,y+4,4,2,6)}
    else if(back){rect(12,y+2,4,8,2);rect(13,y+3,2,6,6);rect(11,y+11,6,2,4)}
    else{rect(10,y+9,8,5,2);rect(11,y+10,2,1,7);rect(15,y+10,2,1,7);rect(12,y+14,1,2+spread,5);rect(15,y+14,1,2+spread,5)}
    if(attack&&f>0){const x=side?23:14;rect(x-2,y+15,5,1,6);put(x,y+14,7);put(x,y+16,7)}
    if(row===6)for(let j=0;j<height;j++)for(let i=0;i<width/2;i++){const a=j*width+i,b=j*width+width-1-i,v=pixels[a];pixels[a]=pixels[b];pixels[b]=v}
    return {width,height,pixels,colours};
  }
  // R484: a hovering rune construct, hooded ward-caster and flame lizard.
  if(["runeSiphon","wardingAcolyte","ashSalamander"].includes(kind)){
    const y=bob+(hurt?2:death?3:0),raise=attack?[0,2,5,1][f]:0;
    const mirror=()=>{if(row===6)for(let j=0;j<height;j++)for(let i=0;i<width/2;i++){const a=j*width+i,b=j*width+width-1-i,v=pixels[a];pixels[a]=pixels[b];pixels[b]=v}};
    if(kind==="runeSiphon"){
      if(death&&f>=2){poly([[3,23],[9,19],[14,22],[19,18],[25,24],[20,28],[7,27]],1);rect(9,23,4,3,4);rect(18,22,4,3,5);rect(13,25,4,2,6);return {width,height,pixels,colours}}
      const cy=13-y-raise,wide=attack?2:0;
      // Orbiting shards and a faceted floating crystal, no humanoid body.
      poly([[14,cy-10],[21,cy-5],[24,cy+1],[19,cy+8],[14,cy+11],[9,cy+8],[4,cy+1],[7,cy-5]],1);
      poly([[14,cy-8],[20,cy-4],[22,cy+1],[18,cy+7],[14,cy+9],[9,cy+6],[6,cy]],3);
      poly([[14,cy-8],[14,cy+9],[6,cy]],4);poly([[14,cy-8],[20,cy-4],[14,cy+1]],5);poly([[14,cy+1],[22,cy+1],[14,cy+9]],2);
      if(back){rect(12,cy-3,4,6,2);rect(13,cy-5,2,10,4)}
      else if(side){rect(14,cy-4,6,3,2);rect(17,cy-3,3,1,7);rect(15,cy+2,3,3,6)}
      else{rect(11,cy-4,6,1,6);rect(11,cy-4,1,6,6);rect(11,cy+1,6,1,6);rect(16,cy+1,1,4,6);rect(11,cy+4,6,1,6);if(attack)rect(13,cy-2,2,4,7)}
      for(const [x,dy] of [[2-wide,-3],[23+wide,4]]){poly([[x,cy+dy],[x+3,cy+dy-4],[x+5,cy+dy],[x+3,cy+dy+4]],2);put(x+3,cy+dy,6)}
      rect(10,25+y%2,8,1,2);rect(12,27,4,1,1);
    }else if(kind==="wardingAcolyte"){
      if(death&&f>=2){poly([[3,24],[7,20],[15,22],[22,20],[26,25],[23,29],[5,28]],1);rect(7,23,10,4,3);rect(16,24,7,2,5);rect(21,21,2,6,4);return {width,height,pixels,colours}}
      const hy=5+y,by=hy+8,sy=by-raise,staff=side?24:23;
      // Distinct broad hood, layered embroidered robes, pale ward staff.
      poly([[10,hy],[18,hy],[23,by],[20,by+6],[23,26+y],[16,28+y],[9,28+y],[4,26+y],[7,by+6],[5,by]],1);
      poly([[9,by],[19,by],[20,by+10],[22,26+y],[14,27+y],[6,26+y],[8,by+10]],3);
      rect(10,by+3,8,3,5);rect(12,by+6,4,3,2);rect(13,by+9,2,8,5);rect(8,25+y,3,2,4);rect(17,25+y,3,2,4);
      rect(8,hy,12,7,2);poly([[11,hy-2],[17,hy-2],[21,hy+3],[18,hy+8],[10,hy+8],[7,hy+3]],3);
      if(back){rect(12,hy,4,7,4);rect(11,by+4,6,8,2)}else if(side){rect(15,hy+2,5,5,1);put(18,hy+3,7);rect(15,hy+6,4,2,5)}else{rect(10,hy+2,8,5,1);rect(11,hy+3,2,1,7);rect(15,hy+3,2,1,7);rect(12,hy+6,4,1,5)}
      rect(staff,sy-6,2,20,2);rect(staff,sy-4,1,16,5);poly([[staff-3,sy-6],[staff,sy-10],[staff+4,sy-6],[staff,sy-2]],2);poly([[staff-2,sy-6],[staff,sy-9],[staff+3,sy-6],[staff,sy-4]],attack?7:5);
      rect(staff-3,sy+2,4,3,4);rect(6,by+4+step,3,4,4);
      if(attack&&f>0){put(staff-4,sy-9,7);put(staff+3,sy-10,6);put(staff+4,sy-4,7)}
    }else{
      if(death&&f>=2){poly([[2,24],[8,20],[14,23],[20,21],[26,25],[23,28],[5,28]],1);rect(5,23,14,3,3);rect(21,24,4,2,5);rect(9,23,3,2,4);return {width,height,pixels,colours}}
      const by=10+y,hy=by-4-raise;
      // Low reptilian silhouette, volcanic spine and a tapering tail.
      if(side){
        poly([[1,by+11],[6,by+4],[15,by+2],[20,hy+4],[25,hy+3],[28,hy+7],[25,hy+11],[20,by+11],[10,by+14],[5,by+14]],1);
        rect(7,by+5,13,7,3);rect(10,by+6,7,2,4);rect(5,by+9,6,3,2);rect(20,hy+5,6,5,4);rect(25,hy+8,2,2,1);put(23,hy+6,7);
        for(const [x,dy] of [[7,step],[11,-step],[18,step],[22,-step]]){rect(x,by+11,3,4+dy,2);rect(x+1,by+14+dy,4,2,5)}
        for(let x=8;x<19;x+=3){poly([[x,by+5],[x+1,by+1-raise%2],[x+3,by+5]],5);put(x+1,by+3,6)}
        rect(1,by+12,6,2,3);rect(0,by+14,3,1,4);
      }else{
        poly([[10,by+1],[18,by+1],[22,by+7],[21,by+13],[18,by+16],[10,by+16],[6,by+13],[5,by+7]],1);
        rect(10,by+3,8,12,3);rect(11,by+5,6,9,4);
        for(const [x,dy] of [[5,step],[19,-step],[7,-step],[17,step]]){rect(x,by+7+dy,4,6,2);rect(x-1,by+12+dy,5,2,5)}
        poly([[9,hy],[19,hy],[23,hy+6],[20,hy+10],[8,hy+10],[5,hy+6]],1);rect(8,hy+2,12,6,4);
        if(!back){put(10,hy+4,7);put(17,hy+4,7);rect(11,hy+8,6,1,2);rect(12,hy+9,4,1,5)}
        else{rect(12,hy+2,4,8,3);rect(13,hy+2,2,9,5)}
        rect(13,by+14,3,4,3);rect(15,by+17,4,2,4);
        for(let i=0;i<3;i++)put(13,by+5+i*3,6);
      }
      if(attack&&f>0){const x=side?26:14;poly([[x-3,hy+1],[x-2,hy-4],[x,hy-7],[x+1,hy-3],[x+4,hy-1],[x+3,hy+3]],4);put(x,hy-2,7);put(x+1,hy,6)}
    }
    mirror();return {width,height,pixels,colours};
  }
  // R483: individually drawn rat, carved storm idol and jointed scorpion.
  if(["carrionRat","stormIdol","copperScorpion"].includes(kind)){
    const y=bob+(hurt?2:death?3:0),strike=attack?[0,1,4,2][f]:0;
    const mirror=()=>{if(row===6)for(let j=0;j<height;j++)for(let i=0;i<width/2;i++){const a=j*width+i,b=j*width+width-1-i,v=pixels[a];pixels[a]=pixels[b];pixels[b]=v}};
    if(kind==="carrionRat"){
      if(death&&f>=2){poly([[3,23],[10,20],[20,21],[26,24],[22,28],[5,28]],1);rect(6,23,13,3,3);rect(21,24,5,2,5);rect(3,25,5,1,4);return {width,height,pixels,colours}}
      // A long bare tail, hunched fur and pointed muzzle; four feet move.
      if(side){
        const hy=11+y-strike;
        poly([[2,18+y],[5,12+y],[13,10+y],[19,14+y],[22,hy+2],[27,hy+8],[24,hy+11],[16,22+y],[6,22+y]],1);
        poly([[5,18+y],[7,13+y],[13,12+y],[19,16+y],[18,21+y],[8,21+y]],3);rect(8,13+y,7,1,4);rect(6,19+y,9,2,2);
        poly([[16,hy+3],[21,hy],[23,hy+3],[25,hy+5],[27,hy+8],[20,hy+9],[17,hy+7]],4);
        rect(17,hy-1,4,5,2);rect(18,hy,2,3,6);put(23,hy+4,7);rect(25,hy+8,2,1,1);put(26,hy+9,6);
        for(const [x,dy] of [[7,step],[12,-step],[19,step]]){rect(x,21+y,3,3+dy,2);rect(x,24+y+dy,4,2,5)}
        rect(0,19+y,5,1,4);rect(0,20+y,1,4,4);rect(1,24+y,4,1,5);
      }else{
        const hy=10+y-strike;
        poly([[8,12+y],[20,12+y],[24,19+y],[20,25+y],[8,25+y],[4,19+y]],1);
        poly([[9,13+y],[19,13+y],[22,19+y],[19,23+y],[9,23+y],[6,19+y]],3);
        rect(9,14+y,10,2,4);rect(11,19+y,6,4,5);
        rect(5,23+y+step,5,3,5);rect(18,23+y-step,5,3,5);
        poly([[7,hy+2],[10,hy],[18,hy],[21,hy+2],[20,hy+7],[17,hy+11],[11,hy+11],[8,hy+7]],1);
        rect(9,hy+2,10,6,4);rect(8,hy-1,4,4,2);rect(16,hy-1,4,4,2);rect(9,hy,2,2,6);rect(17,hy,2,2,6);
        if(!back){put(11,hy+4,7);put(16,hy+4,7);rect(12,hy+8,4,2,5);rect(13,hy+10,2,1,1);if(attack){put(12,hy+11,6);put(15,hy+11,6)}}
        else{rect(11,hy+3,6,5,3);rect(13,hy+4,2,16,2);rect(14,24+y,6,1,5)}
      }
    }else if(kind==="stormIdol"){
      if(death&&f>=2){poly([[3,24],[7,19],[15,21],[21,20],[26,25],[24,28],[4,28]],1);rect(6,23,6,4,3);rect(16,22,7,4,4);rect(11,23,4,2,6);return {width,height,pixels,colours}}
      const by=7+y,core=attack?7:6;
      // Heavy carved pedestal, shoulder horns, inset crystal and rune bands.
      poly([[3,24+y],[7,19+y],[7,by+1],[4,by-3],[9,by-5],[12,by-1],[16,by-1],[19,by-5],[24,by-3],[21,by+1],[21,19+y],[25,24+y],[23,29],[5,29]],1);
      rect(6,24+y,16,3,3);rect(7,25+y,14,1,4);rect(8,by+1,12,15,3);rect(9,by+2,10,13,4);rect(8,by+5,12,2,2);rect(8,by+11,12,2,2);
      rect(6,by-3,3,4,4);rect(19,by-3,3,4,4);rect(10,by-1,8,4,5);
      if(side){rect(11,by+2,6,6,2);rect(15,by+3,4,2,core);rect(17,by+7,2,4,5)}
      else if(back){rect(10,by+2,8,5,2);rect(12,by+3,4,1,5);rect(13,by+6,2,8,2)}
      else{rect(10,by+2,8,5,2);rect(10,by+3,3,1,core);rect(15,by+3,3,1,core);poly([[14,by+8],[18,by+12],[14,by+16],[10,by+12]],2);poly([[14,by+8],[17,by+12],[14,by+15],[11,by+12]],core);put(14,by+11,7)}
      if(attack&&f>=1){for(const [x,dx] of [[2,1],[25,-1]]){rect(x,by+3-strike,2,2,7);put(x+dx,by+4-strike,6);put(x+dx*2,by+6-strike,7)}rect(13,by-5-strike,2,4,core)}
    }else{
      if(death&&f>=2){poly([[2,24],[7,21],[14,22],[21,21],[26,25],[22,28],[6,28]],1);rect(5,23,7,3,4);rect(16,23,7,3,3);rect(13,24,3,2,5);return {width,height,pixels,colours}}
      const by=9+y,claw=attack?strike:0,ty=by-5-strike;
      // Six articulated legs, two broad pincers and segmented raised tail.
      for(let i=0;i<3;i++){const ly=by+5+i*3,shift=i%2?step:-step;
        poly([[8,ly],[4,ly-1],[1,ly+2+shift],[2,ly+3+shift],[5,ly+1],[9,ly+2]],2);poly([[20,ly],[24,ly-1],[27,ly+2-shift],[26,ly+3-shift],[23,ly+1],[19,ly+2]],2);put(2,ly+2+shift,5);put(25,ly+2-shift,5)}
      poly([[9,by],[19,by],[22,by+8],[19,by+14],[10,by+14],[6,by+8]],1);rect(10,by+2,8,10,4);rect(9,by+5,10,2,3);rect(9,by+9,10,2,3);
      const tx=side?8:13;rect(tx,by-2,3,7,3);rect(tx,ty,3,5,4);rect(tx+2,ty,4,2,5);rect(tx+4,ty+1,2,3,4);put(tx+5,ty+4,7);
      if(!back){put(11,by+3,7);put(16,by+3,7)}else rect(11,by+2,6,3,3);
      for(const [x,sgn] of [[4,-1],[19,1]]){const cy=by+10+claw;rect(x,cy-4,5,5,3);poly([[x-1,cy],[x+5,cy],[x+6,cy+4],[x+3,cy+7],[x+2,cy+4],[x,cy+7],[x-2,cy+3]],1);rect(x,cy+1,5,3,4);put(x+1,cy+1,6);put(x+4,cy+2,5)}
    }
    mirror();return {width,height,pixels,colours};
  }
  // R482: original chest-monster, bone hound and armoured beetle
  // silhouettes. Dormant/awake and closed/open are real runtime states.
  if(["cofferMimic","cofferMimicDormant","boneHound","shellbackBeetle","shellbackOpen"].includes(kind)){
    const y=bob+(hurt?2:death?3:0),mirror=()=>{if(row===6)for(let j=0;j<height;j++)for(let i=0;i<width/2;i++){const a=j*width+i,b=j*width+width-1-i,v=pixels[a];pixels[a]=pixels[b];pixels[b]=v}};
    if(kind==="cofferMimic"||kind==="cofferMimicDormant"){
      const dormant=kind==="cofferMimicDormant";
      if(death&&f>=2){
        poly([[1,23],[7,20],[14,23],[20,20],[27,24],[25,28],[4,29]],1);rect(4,24,7,3,3);rect(14,24,10,3,4);rect(7,24,2,2,6);rect(20,22,3,3,2);if(dormant)rect(12,25,3,2,5);return {width,height,pixels,colours};
      }
      const bx=side?6:3,bw=side?16:22,by=12+y,raise=attack?[0,3,6,1][f]:dormant?0:3;
      // Jointed claws are visible even on the closed coffer.
      for(const x of [bx+1,bx+bw-5]){rect(x,by+9+step,4,5,1);rect(x+1,by+10+step,2,3,3);rect(x-1,by+13+step,6,2,4);put(x,by+14+step,7)}
      poly([[bx,by],[bx+bw,by],[bx+bw,by+10],[bx+bw-2,by+12],[bx+2,by+12],[bx,by+10]],1);
      rect(bx+1,by+1,bw-2,9,3);rect(bx+2,by+2,bw-4,1,4);rect(bx+1,by+6,bw-2,1,2);
      for(const x of [bx+3,bx+bw-5]){rect(x,by+1,2,10,5);rect(x,by+2,1,8,6)}
      const ly=by-5-raise;
      poly([[bx,ly+3],[bx+3,ly],[bx+bw-3,ly],[bx+bw,ly+3],[bx+bw,ly+6],[bx,ly+6]],1);
      rect(bx+2,ly+1,bw-4,4,4);rect(bx+3,ly+1,bw-6,1,5);rect(bx+3,ly+2,2,4,6);rect(bx+bw-5,ly+2,2,4,6);
      if(!back){
        if(dormant&&!attack){rect(bx+4,by-1,bw-8,2,1);put(bx+6,by,7);put(bx+bw-7,by,7);rect(bx+Math.floor(bw/2)-1,by+4,3,3,5)}
        else{
          rect(bx+2,ly+7,bw-4,Math.max(2,by-ly-4),1);
          for(let x=bx+3;x<bx+bw-2;x+=3){put(x,ly+7,7);put(x,by+1,7)}
          rect(bx+Math.floor(bw/2)-2,by-1,4,2,2);put(bx+5,ly+4,7);put(bx+bw-6,ly+4,7);
        }
      }else{rect(bx+3,by+1,3,5,5);rect(bx+bw-6,by+1,3,5,5);rect(bx+Math.floor(bw/2)-2,by+7,4,2,2)}
      if(attack&&f===2){rect(bx-1,by+9,6,3,4);rect(bx+bw-5,by+9,6,3,4)}
      mirror();return {width,height,pixels,colours};
    }
    if(kind==="boneHound"){
      if(death&&f>=2){
        poly([[2,25],[7,21],[14,23],[19,21],[26,24],[24,28],[5,28]],1);rect(5,23,6,3,5);rect(14,24,8,2,4);rect(10,25,3,2,2);return {width,height,pixels,colours};
      }
      const lunge=attack?[0,2,4,1][f]:0,hy=7+y-lunge;
      if(side){
        // Lateral skull, visible spine, ribs and four articulated legs.
        poly([[2,14+y],[9,11+y],[19,12+y],[23,hy+7],[25,hy+10],[22,hy+14],[15,20+y],[6,21+y]],1);
        rect(5,13+y,14,3,4);for(let i=0;i<5;i++){rect(6+i*2,16+y,1,5-(i%2),5);put(6+i*2,20+y,3)}
        for(const [x,dy] of [[5,step],[8,-step],[16,-step],[19,step]]){rect(x,19+y,3,5+dy,2);rect(x+1,20+y,1,4+dy,5);rect(x-1,24+y+dy,4,2,4)}
        poly([[20,hy+1],[25,hy],[27,hy+5],[27,hy+10],[22,hy+12],[18,hy+8]],1);rect(20,hy+2,5,6,5);rect(25,hy+6,3,4,3);
        put(24,hy+5,7);rect(23,hy+9,4,1,1);put(25,hy+10,6);rect(20,hy-1,2,4,4);
        rect(2,13+y,4,1,4);put(1,12+y,5);
      }else{
        // Frontal skull, tucked ribs and bony forelegs.
        poly([[7,12+y],[21,12+y],[24,20+y],[19,23+y],[8,23+y],[4,20+y]],1);
        rect(8,13+y,12,7,3);for(let i=0;i<3;i++){rect(8,15+y+i*2,4,1,6);rect(16,15+y+i*2,4,1,6)}
        for(const [x,dy] of [[6,step],[11,-step],[16,step],[21,-step]]){rect(x,20+y,2,5+dy,2);rect(x,24+y+dy,3,2,5)}
        poly([[8,hy-2],[12,hy],[16,hy],[20,hy-2],[21,hy+5],[19,hy+10],[15,hy+13],[11,hy+13],[8,hy+10],[6,hy+5]],1);
        rect(9,hy+2,10,6,5);rect(11,hy+8,6,3,4);
        if(!back){rect(9,hy+4,3,2,1);rect(16,hy+4,3,2,1);put(10,hy+4,7);put(17,hy+4,7);rect(13,hy+7,2,2,1);rect(11,hy+10,6,1,1);put(12,hy+11,6);put(16,hy+11,6)}
        else{rect(11,hy+3,6,4,3);rect(13,hy+3,2,8,4)}
      }
      if(attack&&f===2){put(side?27:14,hy+12,7);put(side?26:12,hy+13,6)}
      mirror();return {width,height,pixels,colours};
    }
    const open=kind==="shellbackOpen";
    if(death&&f>=2){
      poly([[2,24],[6,21],[13,23],[19,20],[26,24],[25,28],[5,28]],1);
      rect(5,24,7,3,3);rect(16,23,8,3,4);rect(9,23,2,2,5);if(open)rect(13,24,2,2,6);return {width,height,pixels,colours};
    }
    const by=8+y,spread=open?3:0,thrust=attack?[0,2,4,1][f]:0,face=side?2:0;
    // Jointed six legs remain distinct from the shell.
    for(let i=0;i<3;i++){
      const ly=by+4+i*4,shift=(i%2?step:-step);
      poly([[6,ly],[3,ly-1],[1,ly+3+shift],[2,ly+4+shift],[5,ly+2],[8,ly+2]],1);
      poly([[21,ly],[24,ly-1],[26,ly+3-shift],[25,ly+4-shift],[22,ly+2],[19,ly+2]],1);
      put(2,ly+3+shift,5);put(25,ly+3-shift,5);rect(4,ly,3,1,3);rect(21,ly,3,1,3);
    }
    poly([[9,by],[19,by],[23,by+7],[22,by+13],[17,by+17],[10,by+17],[5,by+13],[4,by+7]],1);
    poly([[10,by+1],[18,by+1],[21,by+7],[20,by+13],[16,by+16],[11,by+16],[7,by+12],[6,by+7]],3);
    if(open){
      rect(11,by+3,6,12,2);rect(12,by+4,4,10,6);rect(13,by+5,2,7,7);
      poly([[12-spread,by],[8-spread,by+1],[6-spread,by+7],[7-spread,by+14],[11-spread,by+15],[12-spread,by+7]],4);
      poly([[16+spread,by],[20+spread,by+1],[22+spread,by+7],[21+spread,by+14],[17+spread,by+15],[16+spread,by+7]],4);
      rect(7,by+4,2,6,5);rect(20,by+4,2,6,5);
    }else{
      rect(13,by+1,2,15,1);rect(14,by+2,1,12,5);
      for(let i=0;i<3;i++){rect(8,by+4+i*4,5,1,5);rect(15,by+4+i*4,5,1,4);put(9,by+3+i*4,6)}
      rect(9,by+2,3,2,4);rect(16,by+2,3,2,4);
    }
    const hy=by-4-thrust;
    poly([[10,hy],[18,hy],[21,hy+5],[18,hy+8],[10,hy+8],[7,hy+5]],1);rect(10,hy+1,8,5,3);
    if(!back){put(11+face,hy+3,7);if(!side)put(17,hy+3,7);rect(12+face,hy+5,4-face,1,2);rect(9,hy-1,2,3,4);rect(18,hy-1,2,3,4)}
    else{rect(11,hy+2,6,3,4);rect(13,hy+1,2,5,2)}
    if(attack&&f===2&&open){put(14,Math.max(0,hy-2),7);put(12,Math.max(0,hy-3),6);put(16,Math.max(0,hy-3),6)}
    mirror();return {width,height,pixels,colours};
  }
  // R481: squat amphibian, segmented leech and walking fungal cap.
  // Each has its own shape, action, death silhouette and direction cells.
  if(["caveToad","bloodLeech","sporecap"].includes(kind)){
    const y=bob+(hurt?2:death?3:0),mirror=()=>{if(row===6)for(let j=0;j<height;j++)for(let i=0;i<width/2;i++){const a=j*width+i,b=j*width+width-1-i,v=pixels[a];pixels[a]=pixels[b];pixels[b]=v}};
    if(kind==="caveToad"){
      if(death&&f>=2){
        poly([[2,24],[8,20],[19,20],[25,24],[27,27],[20,28],[5,28]],1);
        poly([[5,24],[9,22],[18,22],[23,25],[19,27],[7,27]],3);rect(8,23,10,2,4);rect(4,26,5,1,5);rect(21,26,4,1,5);return {width,height,pixels,colours};
      }
      const leap=attack?[0,2,6,1][f]:0,by=9+y-leap,fy=side?2:0;
      // Hind feet extend in the jump pose; stout body is never a humanoid.
      poly([[2,by+9],[7,by+7],[12,by+13],[8,by+17+step],[2,by+17],[1,by+14]],1);
      poly([[26,by+9],[21,by+7],[16,by+13],[20,by+17-step],[26,by+17],[27,by+14]],1);
      rect(3,by+12,6,3,3);rect(19,by+12,6,3,3);rect(2,by+16+step,7,2,4);rect(19,by+16-step,7,2,4);
      poly([[7,by+2],[12,by],[18,by],[23,by+5],[24,by+11],[21,by+15],[6,by+15],[4,by+9]],1);
      poly([[8,by+3],[17,by+1],[21,by+5],[22,by+10],[19,by+13],[8,by+13],[6,by+8]],3);
      poly([[9,by+6],[19,by+6],[20,by+12],[16,by+14],[10,by+13],[8,by+11]],4);
      for(const [x,dy] of [[9,3],[13,2],[17,3],[19,6],[7,7]])put(x,by+dy,2);
      if(!back){
        rect(6+fy,by,5,5,1);rect(7+fy,by+1,3,3,6);put(8+fy,by+2,1);
        if(!side){rect(17,by,5,5,1);rect(18,by+1,3,3,6);put(19,by+2,1)}
        rect(9+fy,by+8,10-fy,1,1);rect(11+fy,by+9,7-fy,1,5);
        if(attack&&f===2){rect(9,by+8,10,2,1);rect(10,by+10,8,1,5);rect(7,by+12,3,2,5);rect(18,by+12,3,2,5)}
      }else{rect(10,by+3,8,4,2);for(let i=0;i<4;i++)put(10+i*2,by+4,5)}
      rect(7,by+12+step,4,3,2);rect(17,by+12-step,4,3,2);
      if(attack&&f===2){rect(5,by+16,5,2,4);rect(18,by+16,5,2,4)}
    }else if(kind==="bloodLeech"){
      if(death&&f>=2){
        poly([[3,26],[7,22],[14,22],[19,24],[25,23],[26,27],[19,29],[8,29]],1);
        rect(6,25,7,2,3);rect(13,24,6,2,4);rect(20,25,4,1,3);return {width,height,pixels,colours};
      }
      const curl=attack?[0,3,5,1][f]:walk?step*2:0,headX=side?19:14,headY=7+y-Math.max(0,curl);
      // Coiled annelid segments, alternating gutters and a circular sucker.
      poly([[4,23+y],[3,17+y],[6,13+y],[11,14+y],[15,18+y],[20,17+y],[22,11+y-curl],[25,12+y-curl],[26,20+y],[22,26+y],[16,28],[7,27]],1);
      rect(5,18+y,5,6,3);rect(6,17+y,3,2,4);rect(9,22+y,6,3,4);rect(11,21+y,2,1,5);
      rect(15,20+y,5,5,3);rect(17,19+y,2,2,4);rect(20,17+y,4,6,4);rect(22,17+y,1,4,5);
      // Keep the raised sucker physically attached to its curved tail.
      poly([[headX+1,headY+6],[headX+5,headY+6],[24,17+y],[22,23+y],[16,25+y],[16,20+y],[19,18+y],[headX-1,headY+10]],1);
      poly([[headX+2,headY+8],[headX+4,headY+8],[22,18+y],[20,21+y],[18,22+y],[18,20+y]],3);
      rect(20,17+y,3,1,4);rect(18,21+y,3,1,4);
      poly([[headX-5,headY],[headX+4,headY],[headX+6,headY+5],[headX+3,headY+10],[headX-4,headY+10],[headX-7,headY+5]],1);
      poly([[headX-4,headY+1],[headX+3,headY+1],[headX+4,headY+6],[headX+2,headY+8],[headX-3,headY+8],[headX-5,headY+5]],4);
      if(!back){
        const mouthY=headY+4;rect(headX-3,mouthY-1,6,5,2);rect(headX-2,mouthY,4,3,1);
        for(const [dx,dy] of [[-3,-1],[0,-1],[2,-1],[-3,2],[2,2],[-1,3],[1,3]])put(headX+dx,mouthY+dy,7);
        if(attack&&f===2){rect(headX-3,mouthY+3,6,2,3);rect(headX-1,mouthY+4,2,2,6)}
      }else{rect(headX-3,headY+3,6,2,3);rect(headX-2,headY+5,4,2,2)}
      put(headX-3,headY+2,5);
    }else{
      if(death&&f>=2){
        poly([[2,24],[8,20],[18,20],[26,23],[26,27],[4,28]],1);rect(6,23,15,3,3);rect(7,23,4,1,5);rect(18,24,3,2,6);return {width,height,pixels,colours};
      }
      const puff=attack?[0,2,4,1][f]:0,by=10+y,capY=3+y-puff;
      rect(8,23+step+y,5,4,1);rect(15,23-step+y,5,4,1);rect(9,23+step+y,3,3,6);rect(16,23-step+y,3,3,6);rect(7,26+step+y,6,2,2);rect(15,26-step+y,6,2,2);
      poly([[10,by],[17,by],[20,by+11],[17,by+14],[10,by+14],[7,by+10]],1);rect(10,by+2,7,10,5);rect(11,by+3,2,8,7);rect(16,by+3,2,8,4);
      poly([[7,by+5],[4,by+6],[3,by+10],[6,by+12],[9,by+8]],2);
      poly([[19,by+5],[23,by+6],[25,by+9],[22,by+12],[18,by+8]],2);rect(4,by+9,3,2,6);rect(21,by+9,3,2,6);
      poly([[2,capY+8],[5,capY+4],[10,capY+1],[18,capY],[24,capY+4],[27,capY+9],[24,capY+12],[4,capY+12]],1);
      poly([[4,capY+8],[7,capY+4],[11,capY+2],[18,capY+1],[22,capY+4],[25,capY+9],[22,capY+10],[6,capY+10]],3);
      rect(8,capY+4,4,3,5);rect(17,capY+3,3,2,5);rect(20,capY+7,4,2,4);rect(5,capY+8,3,1,6);
      rect(5,capY+11,18,2,6);for(let i=0;i<6;i++)put(6+i*3,capY+11,2);
      if(!back){put(11+(side?2:0),by+7,1);if(!side)put(16,by+7,1);rect(13,by+9,2,1,2)}
      else{rect(12,by+6,4,3,4)}
      if(attack)for(const [dx,dy] of [[4,1],[8,-1],[14,0],[20,-1],[24,2],[2,7],[26,6]]){put(dx,Math.max(0,capY+dy),7);if(f===2)put(dx,Math.min(29,capY+dy+2),6)}
    }
    mirror();return {width,height,pixels,colours};
  }
  // R480: original non-humanoid sprite cells. Golem masonry and moth wings
  // use different silhouettes and action frames, not recoloured humanoids.
  if(kind==="stoneGolem"){
    if(death&&f>=2){
      poly([[2,25],[5,21],[12,23],[16,20],[24,21],[27,26],[25,29],[3,29]],1);
      for(const [x,y,w,h] of [[3,24,6,3],[10,21,7,5],[18,23,7,4]]){rect(x,y,w,h,3);rect(x+1,y,w-2,1,5)}
      rect(13,23,2,1,6);return {width,height,pixels,colours};
    }
    const y=(hurt?1:death?3:0)+bob,raised=attack?[1,5,7,0][f]:0;
    rect(6,22+step+y,7,5,1);rect(15,22-step+y,7,5,1);
    rect(7,23+step+y,5,4,3);rect(16,23-step+y,5,4,4);
    rect(5,26+step+y,8,2,2);rect(15,26-step+y,8,2,2);
    poly([[7,9+y],[20,9+y],[24,14+y],[22,22+y],[6,22+y],[4,15+y]],1);
    poly([[9,10+y],[18,10+y],[21,14+y],[20,20+y],[8,20+y],[7,14+y]],3);
    rect(9,11+y,9,2,5);rect(8,15+y,5,4,4);rect(15,15+y,5,5,2);
    // Seams and glowing ore fissure.
    rect(13,13+y,1,3,1);rect(12,16+y,2,1,1);rect(11,17+y,2,1,1);
    rect(15,16+y,1,3,6);put(16,15+y,7);if(attack)rect(13,14+y,2,4,7);
    poly([[9,3+y],[17,2+y],[21,6+y],[19,10+y],[8,10+y],[6,6+y]],1);
    rect(9,4+y,9,5,4);rect(10,4+y,6,1,5);rect(17,5+y,2,3,2);
    if(!back){rect(9+(side?2:0),6+y,3,1,7);if(!side)rect(15,6+y,3,1,7);rect(12,8+y,4,1,1)}
    else rect(10,6+y,7,2,2);
    for(const x of [1,21]){
      const ay=12+y-raised;poly([[x,ay],[x+5,ay-1],[x+7,ay+4],[x+6,ay+9],[x,ay+9],[x-1,ay+5]],1);
      rect(x+1,ay+1,4,4,4);rect(x+1,ay+1,3,1,5);rect(x+1,ay+6,5,3,3);rect(x+2,ay+5,3,1,2);
    }
    if(row===6)for(let j=0;j<height;j++)for(let i=0;i<width/2;i++){const a=j*width+i,b=j*width+width-1-i,v=pixels[a];pixels[a]=pixels[b];pixels[b]=v}
    return {width,height,pixels,colours};
  }
  if(kind==="graveMoth"){
    if(death&&f>=2){
      poly([[2,24],[5,20],[12,23],[14,20],[22,21],[26,25],[23,28],[4,28]],1);
      poly([[4,24],[6,22],[12,24],[11,27],[5,26]],3);poly([[16,23],[22,22],[24,25],[19,27]],3);
      rect(12,24,4,3,4);return {width,height,pixels,colours};
    }
    const y=4+(walk?f%2:0)+(hurt?2:death?3:0),lift=(attack?[0,4,6,1][f]:[0,3,5,2][f]),bodyX=side?15:14;
    // Wing veins and the double eye-spots remain legible in every pose.
    const wing=(sign)=>{
      const bx=bodyX,edge=bx+sign*(side?9:12);
      poly([[bx,y+7],[bx+sign*5,y+4-lift],[edge,y+1-lift],[edge+sign,y+10],[bx+sign*9,y+16],[bx+sign*4,y+15],[bx,y+11]],1);
      poly([[bx+sign,y+8],[bx+sign*5,y+5-lift],[edge,y+3-lift],[edge,y+10],[bx+sign*7,y+14],[bx+sign*3,y+13]],3);
      poly([[bx+sign*3,y+9],[bx+sign*5,y+6-lift],[edge-sign,y+5-lift],[bx+sign*7,y+10],[bx+sign*5,y+14]],4);
      for(let i=0;i<5;i++)put(bx+sign*(4+i),y+9-i,2);
      rect(bx+sign*7-1,y+8-Math.floor(lift/2),3,3,2);put(bx+sign*7,y+9-Math.floor(lift/2),6);
      put(bx+sign*9,y+11,5);put(bx+sign*5,y+13,5);
    };
    wing(-1);wing(1);
    poly([[bodyX-2,y+4],[bodyX+2,y+4],[bodyX+3,y+12],[bodyX+1,y+19],[bodyX-1,y+20],[bodyX-3,y+12]],1);
    rect(bodyX-1,y+5,3,9,4);rect(bodyX-2,y+8,4,1,2);rect(bodyX-2,y+11,4,1,2);
    rect(bodyX-1,y+14,3,3,3);put(bodyX,y+18,5);
    if(!back){rect(bodyX-2,y+3,5,4,2);put(bodyX-1,y+4,7);put(bodyX+1,y+4,7)}
    for(let i=0;i<4;i++){put(bodyX-2-i,y+4-i,5);put(bodyX+2+i,y+4-i,5)}
    if(attack){for(const [dx,dy] of [[-7,2],[6,3],[-4,6],[5,7],[0,10]])put(bodyX+dx,y+dy+10,7)}
    if(row===6)for(let j=0;j<height;j++)for(let i=0;i<width/2;i++){const a=j*width+i,b=j*width+width-1-i,v=pixels[a];pixels[a]=pixels[b];pixels[b]=v}
    return {width,height,pixels,colours};
  }
  // R457: elite plate armour, distinct heraldry and weapon silhouettes.
  if(["sigilWarden","floorGuardian","eliteChampion"].includes(kind)){
    const y=bob+(hurt?1:death?3:0),reach=attack?[0,2,5,1][f]:0;
    if(death&&f>=2){poly([[2,23],[8,19],[20,21],[26,25],[24,28],[3,28]],1);rect(7,23,14,3,3);rect(9,23,6,1,5);rect(3,27,21,1,6);return {width,height,pixels,colours};}
    rect(7,21+y+step,6,7,1);rect(15,21+y-step,6,7,1);rect(8,22+y+step,4,4,4);rect(16,22+y-step,4,4,4);
    poly([[6,10+y],[22,10+y],[25,16+y],[20,24+y],[8,24+y],[3,16+y]],1);
    rect(8,11+y,12,10,3);rect(9,12+y,10,2,5);rect(10,17+y,8,3,2);rect(8,21+y,12,2,6);
    for(const x of [3,19]){rect(x,11+y,6,6,4);rect(x+1,11+y,4,1,5);rect(x+1,17+y,4,5,2);}
    poly([[8,5+y],[11,2+y],[17,2+y],[20,5+y],[19,11+y],[9,11+y]],1);rect(10,5+y,8,5,4);rect(11,6+y,6,2,back?3:1);if(!back)rect(12,6+y,4,1,7);
    if(kind==="sigilWarden"){rect(9,1+y,2,4,6);rect(17,1+y,2,4,6);rect(13,y,2,4,6);rect(13,14+y,2,6,7);rect(11,16+y,6,2,7);rect(24,5+y-reach,2,23,6);poly([[24,1+y-reach],[27,5+y-reach],[24,10+y-reach],[21,5+y-reach]],7);}
    else if(kind==="floorGuardian"){poly([[8,6+y],[4,1+y],[5,8+y]],6);poly([[20,6+y],[24,1+y],[23,8+y]],6);rect(12,14+y,4,5,6);rect(24,8+y-reach,2,19,6);poly([[19,3+y-reach],[27,3+y-reach],[27,10+y-reach],[20,12+y-reach]],5);}
    else{rect(13,1+y,2,5,7);poly([[3,13+y],[9,12+y],[10,21+y],[6,25+y],[2,21+y]],5);rect(5,15+y,2,7,6);rect(23,2+y-reach,3,16,5);rect(21,17+y-reach,7,2,6);rect(24,19+y-reach,1,6,6);}
    if(side)rect(10,8+y,2,2,2);if(row===6)for(let j=0;j<height;j++)for(let x=0;x<width/2;x++){const a=j*width+x,b=j*width+width-1-x,v=pixels[a];pixels[a]=pixels[b];pixels[b]=v;}
    return {width,height,pixels,colours};
  }
  // R456: distinct medieval scout, polearm hunter and bow ranger.
  if(["scout","hunter","ranger"].includes(kind)){
    const y=bob+(hurt?1:death?3:0),reach=attack?[0,2,4,1][f]:0;
    if(death&&f>=2){poly([[3,23],[9,19],[20,21],[25,25],[23,28],[4,27]],1);rect(7,23,13,3,3);rect(5,21,5,3,6);rect(19,25,7,1,19);return {width,height,pixels,colours};}
    for(const [x,d] of [[9,step],[16,-step]]){rect(x,21+y,4,5+d,2);rect(x-1,25+y+d,6,2,1);rect(x,25+y+d,4,1,4)}
    poly([[8,10+y],[19,10+y],[22,19+y],[19,24+y],[8,24+y],[5,19+y]],1);
    poly([[9,11+y],[18,11+y],[20,19+y],[17,22+y],[10,22+y],[7,19+y]],3);
    rect(9,19+y,10,2,19);rect(13,19+y,2,2,7);
    poly([[14,1+y],[20,5+y],[20,10+y],[17,13+y],[10,12+y],[7,8+y],[9,4+y]],1);
    poly([[14,2+y],[18,5+y],[18,10+y],[10,10+y],[9,6+y]],4);
    if(!back){rect(10+(side?2:0),6+y,7,4,2);rect(12+(side?1:0),7+y,2,1,6);if(!side)put(16,7+y,6)}else rect(12,5+y,4,5,3);
    if(kind==="scout"){
      // Leather hood, short cloak and a curved dagger.
      poly([[8,11+y],[5,17+y],[3,23+y],[10,21+y],[12,12+y]],2);rect(6,13+y,2,6,4);
      rect(19,13+y-reach,3,6,4);rect(22,11+y-reach,2,7,11);put(23,10+y-reach,11);rect(20,17+y-reach,5,1,19);
    }else if(kind==="hunter"){
      rect(5,11+y,5,5,5);rect(18,11+y,5,5,5);rect(10,13+y,8,4,4);rect(11,14+y,6,1,5);
      rect(23,4+y-reach,2,22,19);poly([[24,0+y-reach],[27,5+y-reach],[24,9+y-reach],[21,5+y-reach]],11);rect(20,15+y-reach,5,3,6);
    }else{
      // Recurve bow, taut string and a quiver of fletched arrows.
      rect(6,9+y,3,12,19);rect(5,7+y,1,5,11);rect(8,6+y,1,6,11);
      const by=9+y-reach;poly([[21,by],[25,by+3],[26,by+8],[25,by+13],[21,by+16],[22,by+12],[24,by+8],[23,by+4]],19);
      rect(21,by+1,1,15,11);rect(17,by+8,10,1,6);rect(18,by+7,3,3,4);
    }
    if(row===6)for(let j=0;j<height;j++)for(let i=0;i<width/2;i++){const a=j*width+i,b=j*width+width-1-i,v=pixels[a];pixels[a]=pixels[b];pixels[b]=v}
    return {width,height,pixels,colours};
  }
  // R379: original anatomy for four existing creature families, with
  // independent gait, attack silhouette, rear pose and grounded defeat.
  if(["spider","skeleton","root","firebreather"].includes(kind)){
    const y=bob+(hurt?1:death?3:0),reach=attack?[0,2,4,1][f]:0;
    if(death&&f>=2){
      if(kind==="spider"){rect(6,23,16,4,1);rect(9,22,10,3,3);for(const x of [3,6,20,23])rect(x,25,3,2,2)}
      if(kind==="skeleton"){rect(4,23,7,3,4);rect(15,24,10,2,5);rect(11,21,4,5,3);rect(6,22,3,2,1);rect(19,20,2,5,4)}
      if(kind==="root"){rect(3,24,22,3,2);rect(8,22,12,4,3);rect(12,21,4,2,5);rect(20,23,4,2,4)}
      if(kind==="firebreather"){rect(4,23,21,4,1);rect(7,22,13,4,3);rect(4,21,6,3,4);rect(20,24,6,2,2)}
    }else if(kind==="spider"){
      // Eight articulated legs, separate abdomen and fangs.
      for(let i=0;i<4;i++)for(const dir of [-1,1]){
        const yy=9+i*4+y,offset=walk?((i+f)%2?2:-1):0,tip=14+dir*(11+(i===1?1:0));
        const knee=14+dir*(7+i%2),endY=yy+2+offset-(i===0?reach:0);
        poly([[14+dir*4,yy],[knee,yy-2+offset],[tip,endY],[tip,endY+2],[knee,yy+1+offset],[14+dir*4,yy+2]],1);
        rect(Math.min(knee,tip),endY,Math.abs(knee-tip)+1,1,3);put(tip,endY+1,5);
      }
      poly([[9,3+y],[18,3+y],[23,9+y],[21,17+y],[17,20+y],[9,18+y],[5,12+y],[6,7+y]],1);
      poly([[10,5+y],[17,5+y],[20,9+y],[19,15+y],[15,17+y],[9,15+y],[7,10+y]],3);
      rect(10,6+y,7,2,4);rect(11,9+y,5,3,2);rect(12,10+y,3,1,5);
      const hy=back?9+y:17+y;
      poly([[10,hy],[18,hy],[20,hy+4],[17,hy+7],[10,hy+6],[8,hy+3]],2);
      if(!back){rect(10+(side?2:0),hy+2,2,2,7);if(!side)rect(16,hy+2,2,2,7);rect(10,hy+5,2,2+reach,6);rect(16,hy+5,2,2+reach,6)}
      else rect(12,hy+2,4,2,4);
    }else if(kind==="skeleton"){
      // Exposed ribs, skull, jointed bone legs and chipped blade.
      for(const [x,dy] of [[9,step],[16,-step]]){rect(x,20+y,3,6+dy,1);rect(x+1,21+y,1,5+dy,5);rect(x-1,26+y+dy,5,2,3);rect(x,26+y+dy,3,1,5)}
      rect(11,11+y,6,11,1);rect(13,11+y,2,9,4);
      for(let j=0;j<4;j++){rect(8+j%2,12+y+j*2,5,1,5);rect(15,12+y+j*2,5-j%2,1,4)}
      rect(10,19+y,8,3,3);rect(12,20+y,4,1,1);
      poly([[10,2+y],[17,2+y],[20,5+y],[20,9+y],[17,12+y],[11,12+y],[8,9+y],[8,5+y]],1);
      rect(10,3+y,8,6,4);rect(10,3+y,5,2,6);rect(11,9+y,6,3,5);
      if(!back){rect(10+(side?2:0),6+y,3,2,1);if(!side)rect(16,6+y,3,2,1);put(14,8+y,1);rect(12,10+y,4,1,2)}
      else rect(11,6+y,6,2,3);
      rect(5,12+y,3,8,4);rect(20,12+y-reach,3,8,4);rect(6,15+y,1,2,1);rect(21,15+y-reach,1,2,1);
      rect(23,5+y-reach,2,14,1);rect(24,6+y-reach,1,11,11);rect(21,17+y-reach,6,2,19);
    }else if(kind==="root"){
      // Root-bound torso, bark ridges, forked roots and grasping vines.
      poly([[10,2+y],[17,1+y],[21,8+y],[20,14+y],[24,23+y],[21,27],[15,24],[12,28],[8,24],[3,27],[5,20+y],[8,14+y],[6,8+y]],1);
      poly([[10,4+y],[16,3+y],[19,8+y],[17,15+y],[20,23],[15,22],[12,25],[9,21],[8,15+y],[8,8+y]],3);
      for(const [x,yy,h] of [[10,6,8],[15,4,10],[12,14,10],[17,15,6]]){rect(x,yy+y,2,h,2);rect(x,yy+y,1,h-1,4)}
      rect(9,4+y,3,2,5);rect(16,3+y,2,3,5);
      if(!back){rect(10+(side?2:0),9+y,3,2,1);if(!side)rect(16,9+y,3,2,1);put(11+(side?2:0),9+y,7);if(!side)put(17,9+y,7);rect(12,13+y,5,1,1)}
      else rect(11,8+y,6,5,2);
      for(const dir of [-1,1]){const ex=14+dir*(10+Math.min(2,reach)),ey=14+y-reach+(walk?step*dir:0);poly([[14+dir*4,12+y],[ex,ey],[ex,ey+3],[14+dir*4,17+y]],2);rect(ex-1,ey,3,2,5)}
      rect(7+step,24,4,3,4);rect(17-step,24,4,3,4);
    }else{
      // Crocodilian muzzle, plated scales, throat ember and articulated tail.
      poly([[8,6+y],[13,2+y],[19,4+y],[22,8+y],[25,11+y],[23,15+y],[19,16+y],[21,21+y],[26,23+y],[26,26],[19,26],[16,22+y],[9,23+y],[5,18+y],[6,12+y]],1);
      poly([[10,7+y],[14,4+y],[18,5+y],[20,10+y],[23,12+y],[20,14+y],[16,14+y],[18,20+y],[15,23+y],[9,21+y],[7,17+y]],3);
      for(const [x,yy] of [[10,8],[14,6],[16,10],[9,14],[13,16],[15,19]]){rect(x,yy+y,3,2,4);put(x,yy+y,5)}
      for(const [x,dy] of [[8,step],[16,-step]]){rect(x,21+y,5,5+dy,2);rect(x-1,25+y+dy,7,2,1);rect(x,25+y+dy,2,1,5)}
      if(!back){rect(15+(side?1:0),8+y,3,2,1);put(16+(side?1:0),8+y,7);rect(18,12+y,6,2,1);rect(20,12+y,1,2,6);rect(17,15+y,3,3,attack?7:5)}
      else{rect(11,6+y,4,10,2);for(let j=0;j<4;j++)rect(12,7+y+j*3,3,1,5)}
      if(attack&&!back){rect(22,13+y,2,1,6);rect(23,12+y,Math.min(4,reach+1),3,5);put(26,13+y,7)}
      rect(21,22+y,4,2,4);
    }
    if(row===6)for(let j=0;j<height;j++)for(let i=0;i<width/2;i++){const a=j*width+i,b=j*width+width-1-i,v=pixels[a];pixels[a]=pixels[b];pixels[b]=v}
    return {width,height,pixels,colours};
  }
  if(kind==="shieldKnight"||kind==="shieldKnightBroken"){
    const broken=kind==="shieldKnightBroken",y=bob+(hurt?1:death?3:0),fy=side?2:0;
    if(death&&f>=2){
      poly([[3,22],[9,19],[18,20],[25,23],[25,27],[4,27]],1);
      rect(7,22,13,4,3);rect(8,22,7,1,5);rect(5,20,5,4,4);
      if(!broken){rect(17,19,7,6,19);rect(18,20,5,4,3)}
      else{rect(18,20,3,4,19);rect(23,24,2,2,3)}
      return {width,height,pixels,colours};
    }
    // Riveted plate harness, slit visor, mail skirt and separate gait.
    rect(8,22+step+y,5,5,1);rect(15,22-step+y,5,5,1);
    rect(9,23+step+y,3,3,4);rect(16,23-step+y,3,3,4);
    rect(7,26+step+y,6,2,2);rect(15,26-step+y,6,2,2);
    poly([[9,3+y],[12,1+y],[17,1+y],[20,4+y],[20,10+y],[17,12+y],[9,11+y],[7,7+y]],1);
    rect(10,3+y,8,7,3);rect(11,3+y,6,2,5);rect(9,5+y,2,4,4);
    if(!back){rect(10+fy,6+y,8-fy,3,1);rect(11+fy,7+y,2,1,7);if(!side)rect(16,7+y,2,1,6);rect(13,9+y,4,1,4)}
    else{rect(11,6+y,6,4,4);rect(13,6+y,2,4,2)}
    poly([[7,11+y],[20,11+y],[23,16+y],[20,22+y],[8,22+y],[5,16+y]],1);
    rect(9,12+y,10,8,3);rect(10,12+y,8,2,5);rect(10,16+y,8,2,2);
    rect(6,12+y,4,5,4);rect(18,12+y,4,5,4);rect(7,12+y,2,1,6);rect(19,12+y,2,1,6);
    rect(9,20+y,10,2,19);rect(13,20+y,2,2,13);rect(10,22+y,8,2,2);
    // Short sword in the weapon hand, changing angle during the attack.
    const sy=Math.max(1,8+y+arm),sx=23;
    rect(sx,sy,2,11,1);rect(sx,sy,1,10,11);rect(sx-2,sy+9,6,2,19);rect(sx,sy+11,2,3,12);
    // The exhausted shield remains physically present but visibly fractured.
    const shieldY=12+y+(attack&&f===2?-2:0),shieldX=back?9:2;
    poly([[shieldX,shieldY],[shieldX+10,shieldY],[shieldX+11,shieldY+7],[shieldX+6,shieldY+13],[shieldX+1,shieldY+9]],1);
    poly([[shieldX+1,shieldY+1],[shieldX+9,shieldY+1],[shieldX+9,shieldY+7],[shieldX+6,shieldY+11],[shieldX+2,shieldY+8]],broken?2:4);
    rect(shieldX+2,shieldY+2,7,1,19);rect(shieldX+2,shieldY+3,1,5,19);
    if(broken){for(let i=0;i<7;i++)put(shieldX+5+(i%2),shieldY+3+i,1);rect(shieldX+7,shieldY+6,3,3,1)}
    else{rect(shieldX+5,shieldY+3,2,6,19);rect(shieldX+3,shieldY+5,6,2,19);put(shieldX+5,shieldY+5,7)}
    if(row===6)for(let j=0;j<height;j++)for(let i=0;i<width/2;i++){const a=j*width+i,b=j*width+width-1-i,v=pixels[a];pixels[a]=pixels[b];pixels[b]=v}
    return {width,height,pixels,colours};
  }
  if(kind==="wraith"){
    // Original spectral silhouette: hollow mask, torn floating robes,
    // antique crown, hooked claws and a phase-shift sigil.
    if(death&&f>=2){
      poly([[4,22],[9,20],[14,23],[19,20],[25,25],[22,28],[5,28]],1);
      poly([[6,23],[12,22],[14,25],[20,23],[22,26],[10,27]],3);
      rect(9,24,3,2,5);rect(17,25,3,1,6);put(4,20,4);put(24,19,5);
      return {width,height,pixels,colours};
    }
    const y=bob+(hurt?2:death?4:0),faceX=side?2:0;
    poly([[14,1+y],[19,3+y],[22,8+y],[20,12+y],[23,16+y],[25,21+y],[22,25+y],[24,28],[18,26],[15,29],[12,26],[7,28],[8,24+y],[3,22+y],[5,16+y],[8,12+y],[6,8+y],[9,3+y]],1);
    poly([[14,3+y],[19,5+y],[20,9+y],[17,13+y],[10,13+y],[8,9+y],[10,5+y]],3);
    poly([[14,3+y],[11,5+y],[9,8+y],[11,9+y],[13,6+y]],5);
    poly([[9,12+y],[19,12+y],[21,19+y],[20,24],[16,22],[14,27],[11,23],[7,25],[8,19+y]],3);
    poly([[12,13+y],[15,14+y],[15,22],[12,24],[11,19+y]],4);
    poly([[17,14+y],[19,19+y],[18,24],[16,20+y]],2);
    rect(10,11+y,8,2,19);rect(12,11+y,4,1,6);
    // Crown is a broken, tarnished circlet rather than a generic ghost hood.
    rect(10,3+y,8,1,19);rect(10,1+y,1,3,19);rect(14,0+y,1,3,19);rect(17,1+y,1,3,19);
    if(!back){
      poly([[10+faceX,7+y],[18,7+y],[17,11+y],[12+faceX,11+y]],1);
      rect(11+faceX,8+y,2,1,7);if(!side)rect(16,8+y,2,1,7);
      rect(13+faceX,10+y,2,1,5);
    }else{rect(12,7+y,4,3,4);rect(13,8+y,2,2,6)}
    const reach=attack?[0,2,4,1][f]:walk?f:0;
    poly([[8,14+y],[4,15+y-reach],[2,19+y-reach],[5,21+y-reach],[9,18+y]],2);
    poly([[20,14+y],[24,14+y-reach],[26,18+y-reach],[23,21+y-reach],[19,18+y]],2);
    rect(3,18+y-reach,3,2,5);rect(23,17+y-reach,3,2,5);
    put(2,19+y-reach,6);put(26,18+y-reach,6);
    if(attack){
      const r=3+(f%3);for(let i=-r;i<=r;i++){put(14+i,17+y,6);put(14,17+y+i,7)}
      put(10,15+y,6);put(18,19+y,6);
    }else{rect(13,16+y,2,3,5);put(14,17+y,7)}
    if(row===6)for(let j=0;j<height;j++)for(let i=0;i<width/2;i++){const a=j*width+i,b=j*width+width-1-i,v=pixels[a];pixels[a]=pixels[b];pixels[b]=v}
    return {width,height,pixels,colours};
  }
  // In defeat frames the whole pose settles, keeping a recognisable body.
  if(death&&f>=2){
    poly([[3,21],[8,19],[19,19],[25,23],[25,27],[4,27]],1);rect(6,23,15,3,3);rect(8,23,5,1,4);
    if(kind==="hexMage"){rect(5,20,5,4,4);rect(19,19,2,7,19)}
    if(kind==="berserker"){rect(19,20,6,3,11);rect(4,24,3,3,12)}
    if(kind==="bombardier"){rect(20,20,5,5,9);rect(21,19,2,2,18)}
    return {width,height,pixels,colours};
  }
  const oy=bob+(hurt?1:death?3:0),headY=3+oy,bodyY=11+oy,face=side?2:0;
  // Boots and gait are separate from the torso.
  rect(8,22+step+oy,5,5,1);rect(15,22-step+oy,5,5,1);
  rect(9,23+step+oy,3,3,3);rect(16,23-step+oy,3,3,3);
  rect(7,26+step+oy,6,2,2);rect(15,26-step+oy,6,2,2);
  if(kind==="hexMage"){
    // Tall hood, layered robe, split hem and a pointed crystal staff.
    poly([[13,headY-2],[20,headY+4],[21,headY+8],[18,headY+10],[9,headY+10],[6,headY+6],[8,headY+2]],1);
    poly([[13,headY],[18,headY+4],[19,headY+8],[9,headY+8],[8,headY+5]],3);
    poly([[13,headY],[11,headY+4],[10,headY+7],[8,headY+5]],4);
    if(!back){rect(10+face,headY+5,8-face,4,1);rect(11+face,headY+6,2,1,6);if(!side)rect(15,headY+6,2,1,6)}
    poly([[9,bodyY],[18,bodyY],[22,bodyY+7],[20,26],[14,25],[7,26],[5,bodyY+8]],1);
    poly([[10,bodyY],[17,bodyY],[19,24],[14,26],[9,24]],3);rect(11,bodyY+2,2,11,4);rect(15,bodyY+3,2,10,2);
    rect(10,bodyY+7,8,2,19);rect(13,bodyY+7,2,2,13);
    poly([[8,bodyY],[5,bodyY+2],[4,bodyY+8],[8,bodyY+9],[10,bodyY+4]],2);
    rect(6,bodyY+7,3,2,12);
    const staffX=21,staffY=Math.max(1,6+arm+oy);
    rect(staffX,staffY+5,2,19,1);rect(staffX,staffY+6,1,17,19);
    poly([[22,staffY-2],[25,staffY+2],[23,staffY+7],[19,staffY+3]],1);
    poly([[22,staffY],[24,staffY+2],[22,staffY+5],[20,staffY+2]],attack?7:6);put(22,staffY+1,7);
    rect(18,bodyY+3+Math.floor(arm/2),4,4,3);rect(20,bodyY+4+Math.floor(arm/2),2,2,12);
  }else if(kind==="berserker"){
    // Wide iron pauldrons, copper armour, exposed face and a double-bit axe.
    rect(8,headY,12,9,1);rect(9,headY+1,10,5,9);rect(10,headY+1,7,2,11);
    rect(8,headY+4,2,4,10);rect(18,headY+4,2,4,10);
    if(!back){rect(10+face,headY+5,8-face,4,13);rect(11+face,headY+6,2,1,1);if(!side)rect(16,headY+6,2,1,1);rect(13+face,headY+8,3,1,2)}
    else rect(11,headY+5,6,4,10);
    poly([[6,bodyY],[22,bodyY],[23,bodyY+8],[20,bodyY+13],[8,bodyY+13],[5,bodyY+8]],1);
    rect(8,bodyY+1,12,9,3);rect(9,bodyY+1,10,2,4);rect(10,bodyY+4,8,2,2);rect(12,bodyY+3,4,6,9);
    rect(5,bodyY+1,5,5,10);rect(18,bodyY+1,5,5,10);rect(6,bodyY+1,3,1,11);rect(19,bodyY+1,3,1,11);
    rect(5,bodyY+6,3,5,13);rect(20,bodyY+6+Math.floor(arm/2),3,5,13);
    rect(8,bodyY+10,12,2,1);rect(12,bodyY+10,4,2,19);
    rect(9,bodyY+12,4,3,9);rect(15,bodyY+12,4,3,9);
    const ax=attack&&f===2?3:23,ay=Math.max(1,7+arm+oy);
    rect(ax,ay+4,2,18,19);rect(ax,ay+5,1,16,12);
    poly([[ax-4,ay],[ax+5,ay],[ax+6,ay+5],[ax+4,ay+9],[ax-3,ay+8],[ax-5,ay+4]],8);
    rect(ax-3,ay+1,7,6,10);rect(ax-3,ay+1,2,5,11);rect(ax+3,ay+2,1,4,11);rect(ax,ay+3,2,3,19);
  }else{
    // Soot-stained leather coat, brass goggles, bomb harness and visible fuse.
    poly([[8,headY],[19,headY],[21,headY+5],[18,headY+9],[10,headY+9],[7,headY+5]],1);
    rect(9,headY+1,10,4,3);rect(10,headY+1,7,1,4);
    if(!back){rect(9+face,headY+4,10-face,3,19);rect(10+face,headY+4,3,2,6);if(!side)rect(16,headY+4,3,2,6);rect(11,headY+7,6,2,2)}
    else rect(10,headY+5,8,3,3);
    poly([[7,bodyY],[20,bodyY],[22,bodyY+7],[21,bodyY+12],[7,bodyY+12],[5,bodyY+7]],1);
    rect(8,bodyY+1,12,9,3);rect(9,bodyY+1,10,2,4);rect(8,bodyY+10,12,2,19);
    for(let j=0;j<9;j++)rect(9+j,bodyY+1+j,2,1,12);
    rect(12,bodyY+7,3,2,6);rect(6,bodyY+3,3,5,2);rect(5,bodyY+7,3,2,12);
    rect(18,bodyY+6,5,6,2);rect(19,bodyY+6,3,1,5);rect(20,bodyY+8,1,2,6);
    const bx=side?22:4,by=Math.max(1,bodyY+3+arm);
    poly([[bx-3,by],[bx+3,by],[bx+5,by+3],[bx+4,by+7],[bx-4,by+7],[bx-5,by+3]],8);
    rect(bx-3,by+1,6,5,9);rect(bx-2,by+1,2,2,10);rect(bx-1,by-2,3,2,19);
    rect(bx+1,by-4,1,3,12);put(bx+2,by-4,attack?16:15);if(attack){put(bx+3,by-5,16);put(bx+1,by-5,14)}
  }
  if(back){rect(11,bodyY+2,6,4,2);rect(12,bodyY+2,4,1,4)}
  if(row===6)for(let y=0;y<height;y++)for(let x=0;x<width/2;x++){const i=y*width+x,j=y*width+width-1-x,v=pixels[i];pixels[i]=pixels[j];pixels[j]=v}
  return {width,height,pixels,colours};
}
const r322EnemyCells=new Map();
function r322EnemyCanvas(kind,row,state,frame){
  const key=[kind,row,state,frame].join(":");if(r322EnemyCells.has(key))return r322EnemyCells.get(key);
  const cell=r322EnemyCell(kind,row,state,frame);if(!cell||typeof document==="undefined")return null;
  const canvas=document.createElement("canvas");canvas.width=cell.width;canvas.height=cell.height;
  const c=canvas.getContext("2d");if(!c)return null;
  for(let y=0;y<cell.height;y++)for(let x=0;x<cell.width;x++){
    const value=cell.pixels[y*cell.width+x];if(value){c.fillStyle=cell.colours[value];c.fillRect(x,y,1,1)}
  }
  r322EnemyCells.set(key,canvas);return canvas;
}
function r329EnemyArtKind(e){if(e?.exitWarden)return "sigilWarden";if(e?.guardian)return "floorGuardian";if(e?.champion)return "eliteChampion";if(e?.kind==="cofferMimic"&&!e.r482MimicAwake&&!e.r482WakeMs)return "cofferMimicDormant";if(e?.kind==="shellbackBeetle"&&(e.r482ShellOpenMs>0||e.r482WindupMs>0))return "shellbackOpen";if(e?.kind==="knight"&&e.r299Role==="shield")return e.r302ShieldCharges>0?"shieldKnight":"shieldKnightBroken";return e?.kind==="ghost"&&e.r299Role==="wraith"?"wraith":e?.kind}
function r322DrawEnemy(e,cx,cy,creatureOwner=false){
  const artKind=r329EnemyArtKind(e);
  if(["spider","skeleton","root","firebreather"].includes(artKind)&&!creatureOwner)return false;
  if(!r322EnemyPalettes[artKind]||e.follower||e.treasureGoblin||e.ccgBoss||e.deathStalker||e.voidStalker)return false;
  const still=(typeof dungeonReducedMotion==="function"&&dungeonReducedMotion())||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich"),pose=r286PunyPresentation(e,performance.now(),still),row=punyEnemyDirectionRow(e);
  const frame=still?(pose.state==="death"?2:pose.state==="attack"?2:pose.state==="hurt"?1:0):pose.frame;
  const image=r322EnemyCanvas(artKind,row,pose.state,frame);if(!image)return false;
  const size=Math.round(C.tile*((e.exitWarden||e.guardian||e.champion)?1.48:e.kind==="runeSiphon"?1.19:e.kind==="wardingAcolyte"?1.24:e.kind==="ashSalamander"?1.27:e.kind==="frostWeaver"?1.24:e.kind==="lanternRevenant"?1.28:e.kind==="carrionRat"?1.14:e.kind==="stormIdol"?1.38:e.kind==="copperScorpion"?1.24:e.kind==="cofferMimic"?1.20:e.kind==="boneHound"?1.22:e.kind==="shellbackBeetle"?1.23:e.kind==="caveToad"?1.20:e.kind==="bloodLeech"?1.14:e.kind==="sporecap"?1.22:e.kind==="stoneGolem"?1.34:e.kind==="graveMoth"?1.18:e.kind==="berserker"?1.26:artKind==="wraith"?1.20:artKind.startsWith("shieldKnight")?1.24:1.12)),height=Math.round(size*30/28),x=Math.round(cx-size/2+pose.x*C.tile/42),y=Math.round(cy-height*.67+pose.y*C.tile/42);
  ctx.save();try{ctx.imageSmoothingEnabled=false;if(e.flash>0&&!still){ctx.globalAlpha*=.78;ctx.filter="brightness(1.5)"}ctx.drawImage(image,x,y,size,height)}catch(_){return false}finally{ctx.restore()}
  punyEnemyDiagnostics.draws++;punyEnemyDiagnostics.states[pose.state]=(punyEnemyDiagnostics.states[pose.state]||0)+1;
  punyEnemyDiagnostics.last={kind:e.kind,state:pose.state,row,frame,size,source:"r322-original"};return true;
}
function drawPunyEnemySprite(e,cx,cy){
  if(r322DrawEnemy(e,cx,cy))return true;
  const sheet=punyEnemySheet(e);
  if(!sheet?.complete||sheet.naturalWidth<PUNY_ENEMY_CELL||sheet.naturalHeight<PUNY_ENEMY_CELL||sheet.naturalWidth%PUNY_ENEMY_CELL!==0||sheet.naturalHeight%PUNY_ENEMY_CELL!==0){punyEnemyDiagnostics.fallbacks++;return false}
  const still=(typeof dungeonReducedMotion==="function"&&dungeonReducedMotion())||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich");
  const pose=r286PunyPresentation(e,performance.now(),still),row=punyEnemyDirectionRow(e),cols=sheet.naturalWidth/PUNY_ENEMY_CELL,rows=sheet.naturalHeight/PUNY_ENEMY_CELL;
  if(pose.column>=cols||row>=rows){punyEnemyDiagnostics.fallbacks++;return false}
  const elite=Boolean(e?.champion||e?.guardian||e?.exitWarden),size=Math.round(C.tile/42*(elite?72:64)*(e?.kind==="charger"?1.08:1)),dx=Math.round(cx-size/2+pose.x*C.tile/42),dy=Math.round(cy-size*.61+pose.y*C.tile/42);
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;ctx.shadowColor=e?.guardian?P.red:e?.champion?P.cyan:"rgba(0,0,0,.72)";ctx.shadowBlur=still?0:elite?12:5;
    if((e?.flash||0)>0&&!still){ctx.globalAlpha*=.72;ctx.filter="brightness(1.8)"}
    const width=Math.max(1,Math.round(size*(pose.scaleX||1))),height=Math.max(1,Math.round(size*(pose.scaleY||1)));
    ctx.drawImage(sheet,pose.column*PUNY_ENEMY_CELL,row*PUNY_ENEMY_CELL,PUNY_ENEMY_CELL,PUNY_ENEMY_CELL,dx+Math.round((size-width)/2),dy+size-height,width,height);
  }catch(_){punyEnemyDiagnostics.fallbacks++;return false}finally{ctx.restore()}
  punyEnemyDiagnostics.draws++;punyEnemyDiagnostics.states[pose.state]=(punyEnemyDiagnostics.states[pose.state]||0)+1;punyEnemyDiagnostics.last={kind:e?.kind||"",state:pose.state,column:pose.column,row,size};
  return true
}
window.CCGPunyEnemyVisuals={PUNY_ENEMY_CELL,PUNY_ENEMY_IDLE_COLUMNS,PUNY_ENEMY_WALK_COLUMNS,PUNY_ENEMY_ATTACK_COLUMNS,PUNY_ENEMY_HURT_COLUMNS,PUNY_ENEMY_DEATH_COLUMNS,PUNY_ENEMY_FAMILY,punyEnemyDirectionRow,punyEnemyAnimationFrame,drawPunyEnemySprite,diagnostics:punyEnemyDiagnostics};

// R97 semantic routes reuse matching authored creatures, never the cassette/drive rows.
// The historical atlas filename is asset provenance only; no retired mode is enabled.
const DUNGEON_ENEMY_ART=Object.freeze({
  spider:{sheet:"enemyCreatureAtlas",row:0},skeleton:{sheet:"enemyCreatureAtlas",row:1},
  knight:{sheet:"enemyCreatureAtlas",row:2},ambusher:{sheet:"enemyAtlasA",row:1},
  hunter:{sheet:"enemyAtlasA",row:2},ghost:{sheet:"enemyAtlasA",row:4},
  ranger:{sheet:"enemyAtlasB",row:0},root:{sheet:"enemyAtlasB",row:2},
  firebreather:{sheet:"enemyAtlasB",row:4}
});
// R286: animate the existing artist atlas using authoritative combat timestamps.
// No invented sprite columns and no changes to movement or attack simulation.
function r286AuthoredEnemyPose(e,now,still){
  const seed=enemySpriteSeed(e),moving=r291EnemyWalking(e);
  const base={column:0,x:0,y:0,scaleX:1,scaleY:1,lean:0};
  if(Number.isFinite(Number(e?.__defeatProgress)))return {...base,state:"death"};
  if(Number(e?.hitStunMs||0)>0){
    const index=still?0:Math.floor(Math.max(0,Number(e.hitStunMs))/70)%4;
    return {...base,state:"hurt",column:0,x:still?0:[-2,2,-1,0][index],y:still?0:[0,-1,0,0][index],scaleX:still?1:1.03,scaleY:still?1:.97};
  }
  const age=now-Number(e?._attackAnimAt||-Infinity),duration=Math.max(180,Number(e?._attackAnimMs||360));
  if(age>=0&&age<duration){
    const frame=Math.min(5,Math.floor(age/duration*6)),pose=r291EnemyAttackMotion(e,age/duration,still);
    if(still)return {...base,state:"attack",column:4};
    return {...base,state:"attack",column:frame===0?0:frame===5?0:4,x:pose.lunge,y:pose.bob,scaleX:pose.scaleX,scaleY:pose.scaleY,lean:pose.lean};
  }
  // R296: retain the artist's cells, but give creatures different physical
  // gaits. The spider scuttles low; the ghost floats; a skeleton is rigid.
  const kind=String(e?.kind||""),profile=kind==="spider"?"scuttle":kind==="ghost"?"hover":kind==="skeleton"?"bone":kind==="root"?"crawl":kind==="knight"?"armour":"stride";
  if(moving){
    const cadence=profile==="scuttle"?75:profile==="hover"?190:profile==="crawl"?155:profile==="armour"?135:105;
    const frame=still?0:(Math.floor(Math.max(0,now)/cadence)+seed%4)%4;
    const gait=still?0:[0,1,0,-1][frame],lift=still?0:[0,1,2,1][frame];
    if(profile==="scuttle")return {...base,state:"move",column:2+frame%2,y:-lift*.45,scaleX:1+.055*gait,scaleY:1-.05*gait,lean:.035*gait};
    if(profile==="hover")return {...base,state:"move",column:2+frame%2,y:-lift*1.7,scaleY:1+.025*gait,lean:.025*gait};
    if(profile==="bone")return {...base,state:"move",column:2+frame%2,y:-lift*.75,lean:.055*gait};
    if(profile==="crawl")return {...base,state:"move",column:2+frame%2,y:-lift*.3,scaleX:1+.045*gait,scaleY:1-.035*gait};
    if(profile==="armour")return {...base,state:"move",column:2+frame%2,y:-lift*.6,lean:.025*gait};
    return {...base,state:"move",column:2+frame%2,y:-lift};
  }
  const column=still?0:(Math.floor(Math.max(0,now)/280)+seed%2)%2;
  const breath=still?0:Math.sin(Math.max(0,now)/340+seed%11);
  if(profile==="hover")return {...base,state:"idle",column,y:still?0:-1.8-1.2*breath,scaleY:1+breath*.025};
  if(profile==="scuttle"||profile==="crawl")return {...base,state:"idle",column,scaleX:1+breath*.018,scaleY:1-breath*.015};
  return {...base,state:"idle",column};
}
function drawAuthoredDungeonEnemySprite(e,cx,cy){
  if(["spider","skeleton","root","firebreather"].includes(e?.kind)&&r322DrawEnemy(e,cx,cy,true))return true;
  if(e?.follower||e?.treasureGoblin||e?.deathStalker||e?.voidStalker)return false;
  const art=DUNGEON_ENEMY_ART[e?.kind],sheet=art&&lostSizzlerPixelAssets[art.sheet];
  if(!sheet?.complete||sheet.naturalWidth!==320||sheet.naturalHeight!==320)return false;
  const now=performance.now(),still=(typeof dungeonReducedMotion==="function"&&dungeonReducedMotion())||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich");
  const pose=r286AuthoredEnemyPose(e,now,still),size=Math.round(C.tile/42*(e?.champion||e?.guardian?60:52));
  const direction=e?.facing||{},dx=Math.sign(Number(direction.x)||0),dy=Math.sign(Number(direction.y)||0),facing=dx<0?-1:1;
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;
    if((e?.flash||0)>0){ctx.globalAlpha*=.72;ctx.filter="brightness(1.8)"}
    // Keep the body grounded at its existing feet; vertical facing also gets
    // a short cosmetic lunge rather than a horizontal slide.
    ctx.translate(Math.round(cx+(dx||(!dy?1:0))*pose.x*C.tile/42),Math.round(cy+(dy*pose.x+pose.y)*C.tile/42));
    ctx.scale(facing,1);
    ctx.translate(0,size*.39);ctx.rotate(pose.lean);ctx.scale(pose.scaleX,pose.scaleY);ctx.translate(0,-size*.39);
    ctx.drawImage(sheet,pose.column*64+1,art.row*64+1,62,62,Math.round(-size/2),Math.round(-size*.61),size,size);
    return true;
  }catch(_){return false}finally{ctx.restore()}
}
window.CCGDungeonEnemyArt={mapping:DUNGEON_ENEMY_ART,draw:drawAuthoredDungeonEnemySprite};

// R286: boss motion is exclusively a cosmetic interpretation of the
// existing attack clock. The collision cell, health bar and warning stay put.
// R295: actual radial attacks drive a separate, short recoil animation.
// No timers or transient rendering state are written into saved encounters.
const r295BossBurstMotion=new WeakMap();
function r295RecordBossBurst(boss,phase,now){
  if(!boss||typeof boss!=="object"||!Number.isFinite(now))return false;
  const tier=Math.max(1,Math.min(3,Math.floor(Number(phase)||1)));
  r295BossBurstMotion.set(boss,{at:now,duration:360+tier*60,tier});return true;
}
if(typeof window!=="undefined")window.CCGRecordBossBurst=r295RecordBossBurst;
function r295BossBurstPose(e,now,still){
  const event=r295BossBurstMotion.get(e);if(!event)return null;
  const age=now-event.at;if(age<0||age>=event.duration)return null;
  const progress=age/event.duration;
  // Radial attacks expand from the centre, never lunge in one direction.
  const recoil=progress<.20?progress/.20:Math.max(0,1-(progress-.20)/.80);
  const strength=.045+event.tier*.018;
  return {state:"attack",progress:still?.5:progress,x:0,y:still?0:-recoil*event.tier,
    scaleX:still?1:1+strength*recoil,scaleY:still?1:1-strength*recoil*.75,
    lean:0,breath:0,jaw:still?2:Math.round(recoil*(2+event.tier))};
}
function r286BossPresentation(e,now,still){
  const base={x:0,y:0,scaleX:1,scaleY:1,lean:0,breath:0,jaw:0,state:"idle"};
  const age=now-Number(e?._attackAnimAt||-Infinity),duration=Math.max(180,Number(e?._attackAnimMs||360));
  const d=e?.facing||{},dx=Math.sign(Number(d.x)||0),dy=Math.sign(Number(d.y)||0);
  if(Number(e?.hitStunMs||0)>0){
    const index=Math.floor(Math.max(0,Number(e.hitStunMs))/70)%4,offset=still?0:[-3,-1,1,0][index];
    return {...base,state:"hurt",x:dx*offset,y:dy*offset,scaleX:still?1:1.035,scaleY:still?1:.965};
  }
  const burst=typeof r295BossBurstPose==="function"?r295BossBurstPose(e,now,still):null;
  if(burst)return {...base,...burst};
  if(age>=0&&age<duration){
    const progress=Math.max(0,Math.min(1,age/duration));
    if(still)return {...base,state:"attack",jaw:2,progress:.5};
    const frame=Math.min(5,Math.floor(progress*6)),p=ENEMY_ATTACK_RENDER_FRAMES[frame],lunge=p.lunge*1.5;
    return {...base,state:"attack",progress,x:dx*lunge,y:dy*lunge+p.bob,scaleX:p.scaleX,scaleY:p.scaleY,lean:p.lean*dx,jaw:[0,1,3,5,3,0][frame]};
  }
  // Use the real interpolation state where available, not a continuously
  // running combat animation while the boss stands in place.
  if(r291EnemyWalking(e)){
    if(still)return {...base,state:"move",progress:0};
    const progress=((Math.max(0,now)/520+enemySpriteSeed(e)%11*.13)%1),step=Math.sin(progress*Math.PI*4);
    return {...base,state:"move",progress,y:Math.abs(step)*-1.6,scaleX:1+step*.009,scaleY:1-step*.015};
  }
  if(still)return base;
  const phase=Math.max(0,now)/260+enemySpriteSeed(e)%19,breath=Math.sin(phase);
  return {...base,breath,scaleX:1+breath*.018,scaleY:1-breath*.012};
}
// Original 0x72 v1.7 monster rectangles, from the pinned tile_list_v1.7.
// The sheet supplies idle and run, not attack frames; combat motion remains
// a bounded transform of the original art driven by authoritative timestamps.
function r286BossArtistCell(floor,pose,now,still){
  const row=floor>=15?428:floor>=10?380:332;
  const moving=pose.state==="attack"||pose.state==="move";
  // Authored run cells are synchronized to the authoritative attack interval
  // instead of the unrelated global clock. This is not a dedicated attack sheet.
  const frame=still?(pose.state==="attack"?2:0):moving&&Number.isFinite(pose.progress)?Math.min(3,Math.max(0,Math.floor(pose.progress*4))):Math.floor(Math.max(0,Number(now)||0)/(moving?95:180))%4;
  return {x:(moving?144:16)+frame*32,y:row,w:32,h:36};
}
function r286DrawBossArtist(e,floor,pose,now,still){
  const art=typeof lostSizzlerPixelAssets!=="undefined"?lostSizzlerPixelAssets.npcArtistR286:null;
  if(!art?.complete||art.naturalWidth!==512||art.naturalHeight!==512)return false;
  const cell=r286BossArtistCell(floor,pose,now,still),face=Number(e?.facing?.x)<0?-1:1;
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;ctx.scale(face,1);
    if(Number(e?.flash||0)>0&&!still)ctx.filter="brightness(1.35)";
    ctx.drawImage(art,cell.x,cell.y,cell.w,cell.h,-44,-72,88,99);
    return true;
  }catch(_){return false}finally{ctx.restore()}
}
// R380: original boss anatomy, hand-authored pixel-grid geometry. Dedicated
// attack cells follow the existing combat pose, never a new gameplay clock.
const R380_BOSS_PALETTES=Object.freeze({
  maw:["#161c21","#303b37","#4c5843","#7c8960","#b6bc8b","#dbc6a1","#a8e39c","#e8f5c6","#624331","#95734a"],
  furnace:["#211922","#49303a","#7d4136","#b4613c","#e6a057","#f2c58d","#ffad45","#fff1b0","#564a48","#9f8d73"],
  archivist:["#1d1527","#402538","#773449","#ae5366","#d58c96","#e6c9aa","#d865c5","#f8e0f0","#4c4869","#a189c4"]
});
// R398: cosmetic damage stages follow actual remaining health, never a new combat clock.
function r398BossDamageBand(e){
  const hp=Number(e?.hp),max=Number(e?.maxHp);
  if(!Number.isFinite(hp)||!Number.isFinite(max)||max<=0)return 0;
  const ratio=Math.max(0,Math.min(1,hp/max));
  return ratio<=.33?2:ratio<=.66?1:0;
}
function r380BossCell(floor,state,frame,damageBand=0){
  const kind=floor>=15?"archivist":floor>=10?"furnace":"maw",pal=R380_BOSS_PALETTES[kind],width=48,height=54,colours=["",...pal],pixels=new Uint8Array(width*height),f=Math.max(0,Math.min(3,Math.floor(Number(frame)||0)));
  const put=(x,y,c)=>{if(x>=0&&x<width&&y>=0&&y<height)pixels[y*width+x]=c};
  const rect=(x,y,w,h,c)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)put(i,j,c)};
  const poly=(pts,c)=>{for(let y=0;y<height;y++)for(let x=0;x<width;x++){let inside=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a[1]>y+.5)!==(b[1]>y+.5)&&x+.5<(b[0]-a[0])*(y+.5-a[1])/(b[1]-a[1])+a[0])inside=!inside}if(inside)put(x,y,c)}};
  const attack=state==="attack",move=state==="move",hurt=state==="hurt",stride=move?[0,2,0,-2][f]:0,bob=state==="idle"?f%2:0,recoil=hurt?[1,2,1,0][f]:0,y=bob+recoil,reach=attack?[0,3,6,2][f]:0;
  if(kind==="maw"){
    // Armoured burrowing beast: overlapping carapace, four clawed feet,
    // articulated mandibles and a cavernous central mouth.
    for(const [x,dy] of [[7,stride],[32,-stride]]){
      poly([[x,33+y],[x+9,34+y],[x+12,42+dy],[x+9,49+dy],[x,49+dy],[x-3,44+dy]],1);
      rect(x,38+y,7,6,3);rect(x,46+dy,9,2,5);for(let i=0;i<3;i++)rect(x+i*3,48+dy,2,2,6);
    }
    poly([[9,10+y],[18,4+y],[32,5+y],[40,13+y],[43,25+y],[39,39+y],[30,46+y],[17,45+y],[8,38+y],[4,25+y]],1);
    poly([[11,12+y],[19,7+y],[30,7+y],[37,14+y],[39,25+y],[35,37+y],[29,42+y],[18,41+y],[11,36+y],[8,23+y]],3);
    for(let i=0;i<4;i++){
      const yy=9+y+i*6;poly([[12+i,yy],[23,yy-3],[35-i,yy],[34-i,yy+4],[23,yy+1],[13+i,yy+4]],2);
      rect(17+i,yy,10-i,2,4);rect(29-i,yy+1,3,1,5);
    }
    poly([[15,22+y],[32,22+y],[35,31+y],[31,40+y+Math.floor(reach/2)],[18,40+y+Math.floor(reach/2)],[13,32+y]],1);
    rect(18,25+y,12,9+Math.floor(reach/2),2);
    for(let i=0;i<4;i++){rect(17+i*4,24+y,2,4,6);rect(18+i*4,35+y+Math.floor(reach/2),2,3,6)}
    rect(19,30+y,10,3,1);
    for(const dir of [-1,1]){
      const x=24+dir*(11+reach),tip=24+dir*(17+Math.floor(reach/2));
      poly([[24+dir*7,20+y],[x,20+y],[tip,29+y],[tip,35+y],[x,39+y],[24+dir*8,33+y]],1);
      poly([[24+dir*9,22+y],[x,23+y],[tip-dir*2,30+y],[x,35+y],[24+dir*10,31+y]],4);
      rect(Math.min(x,tip),31+y,Math.abs(x-tip)+1,2,5);
      rect(dir<0?13:31,17+y,4,3,7);put(dir<0?14:32,18+y,8);
    }
  }else if(kind==="furnace"){
    // Furnace abomination: squat foundry golem, furnace grille, riveted
    // shoulder plates and piston fists which wind up independently.
    for(const [x,dy] of [[10,stride],[28,-stride]]){rect(x,39+y,10,10+dy,1);rect(x+1,40+y,8,6+dy,3);rect(x-2,48+dy,13,3,1);rect(x,48+dy,8,1,5)}
    poly([[11,12+y],[19,7+y],[31,7+y],[38,13+y],[40,32+y],[35,43+y],[12,43+y],[7,32+y]],1);
    rect(13,15+y,22,24,3);rect(15,15+y,18,3,5);rect(12,36+y,24,5,9);
    for(let i=0;i<3;i++){rect(15,20+y+i*5,18,3,2);rect(16,20+y+i*5,16,1,4)}
    rect(17,22+y,14,13,1);rect(19,24+y,10,9,attack&&reach>=3?7:4);
    for(let i=0;i<3;i++)rect(20+i*4,24+y,2,9,2);
    if(attack){rect(20,25+y,8,2,8);rect(21,31+y,6,1,6)}
    poly([[17,4+y],[29,4+y],[33,10+y],[30,16+y],[18,16+y],[15,10+y]],1);
    rect(18,6+y,12,8,3);rect(19,6+y,10,2,5);rect(19,10+y,10,3,1);
    rect(20,11+y,3,1,7);rect(26,11+y,3,1,7);
    for(const dir of [-1,1]){
      const x=dir<0?3:35,armY=20+y-(dir>0?reach:Math.floor(reach/2));
      rect(x,12+y,10,11,1);rect(x+1,13+y,8,7,9);rect(x+2,13+y,6,2,10);
      rect(x+2,armY,6,12,2);rect(x+3,armY+2,3,8,5);
      rect(x-1,armY+10,12,10,1);rect(x,armY+11,10,7,3);
      for(let i=0;i<3;i++)rect(x+1+i*3,armY+12,2,3,4);
      rect(x+1,15+y,2,2,10);rect(x+7,15+y,2,2,10);
    }
    for(const x of [11,35]){rect(x,7+y,3,6,9);rect(x,6+y,3,2,10)}
  }else{
    // Blood Archivist: tall crowned occult keeper, segmented mantle,
    // runic chest armour, clawed hands and a distinct floating codex.
    poly([[13,19+y],[35,19+y],[41,27+y],[43,45+y],[38,50],[29,45],[24,52],[19,46],[8,50],[5,42+y],[8,28+y]],1);
    poly([[15,21+y],[33,21+y],[36,30+y],[38,45],[30,42],[24,48],[18,43],[11,46],[12,33+y]],3);
    for(const dir of [-1,1]){
      const x=24+dir*11;poly([[24+dir*6,21+y],[x,23+y],[24+dir*15,40+y],[24+dir*11,43],[24+dir*5,32+y]],2);
      rect(dir<0?13:32,25+y,3,13,4);
    }
    rect(19,25+y,10,15,9);rect(20,26+y,8,2,10);rect(21,29+y,6,9,2);
    rect(23,29+y,2,7,7);rect(21,32+y,6,2,7);put(24,33+y,8);
    poly([[15,9+y],[20,5+y],[29,5+y],[34,10+y],[31,19+y],[25,23+y],[18,19+y]],1);
    rect(19,9+y,10,10,5);rect(20,9+y,8,3,6);rect(19,13+y,10,3,1);
    rect(20,14+y,3,1,7);rect(26,14+y,3,1,7);rect(22,18+y,4,2,2);
    poly([[14,10+y],[13,3+y],[19,7+y],[24,0+y],[29,7+y],[35,3+y],[33,11+y]],1);
    poly([[15,9+y],[15,5+y],[20,9+y],[24,2+y],[29,9+y],[33,5+y],[32,10+y]],10);
    rect(23,6+y,2,4,7);
    for(const dir of [-1,1]){
      const x=24+dir*(15+Math.floor(reach/2)),yy=29+y-reach+(move?dir*stride:0);
      poly([[24+dir*8,22+y],[x,yy],[x+dir*3,yy+7],[x,yy+10],[24+dir*9,32+y]],1);
      rect(dir<0?x:x-3,yy+3,4,5,5);for(let i=0;i<3;i++)put(x+dir*i,yy+8+i%2,6);
    }
    // Codex opens on the existing attack frame, never a simulated projectile.
    const by=32+y-reach;
    poly([[16,by],[23,by-2],[24,by],[25,by],[32,by-2],[32,by+7],[25,by+9],[23,by+9],[16,by+7]],1);
    rect(17,by+1,6,6,6);rect(25,by+1,6,6,5);rect(23,by,2,8,9);
    for(let i=0;i<2;i++){rect(18,by+2+i*2,4,1,attack?7:3);rect(26,by+2+i*2,4,1,attack?7:3)}
    rect(12+stride,49,7,2,2);rect(29-stride,49,7,2,2);
  }
  // Distinct chipped surfaces and fissures. Keep every mark inside opaque
  // body pixels so the original pose, attack silhouette and hitbox stay intact.
  const band=damageBand===2?2:damageBand===1?1:0;
  if(band){
    const mark=(x,yy,c)=>{const py=yy+y;if(x>=0&&x<width&&py>=0&&py<height&&pixels[py*width+x]>1)put(x,py,c)};
    const cracks=kind==="maw"
      ? [[[17,9],[18,10],[18,11],[19,12],[20,12],[21,13]],[[30,14],[29,15],[29,16],[28,17],[27,17]],[[12,26],[13,27],[13,28],[14,29]]]
      :kind==="furnace"
      ? [[[15,16],[16,17],[16,18],[17,19]],[[32,34],[31,35],[30,35],[29,36],[29,37]],[[7,14],[8,15],[9,15],[10,16]]]
      : [[[17,24],[18,25],[18,26],[17,27],[16,28]],[[31,26],[30,27],[30,28],[31,29],[32,30]],[[13,38],[14,39],[15,39],[16,40]]];
    for(let i=0;i<(band===1?1:cracks.length);i++)for(const [x,yy] of cracks[i]){
      mark(x,yy,1);
      mark(x+1,yy,kind==="furnace"?7:kind==="archivist"?4:5);
    }
  }
  return {kind,width,height,pixels,colours};
}
const r380BossCells=new Map();
function r380BossCanvas(floor,state,frame,damageBand=0){
  const band=damageBand===2?2:damageBand===1?1:0;
  const kind=floor>=15?"archivist":floor>=10?"furnace":"maw",key=[kind,state,frame,band].join(":");
  if(r380BossCells.has(key))return r380BossCells.get(key);
  if(typeof document==="undefined")return null;
  const cell=r380BossCell(floor,state,frame,band),image=document.createElement("canvas");
  image.width=cell.width;image.height=cell.height;const c=image.getContext("2d");if(!c)return null;
  for(let y=0;y<cell.height;y++)for(let x=0;x<cell.width;x++){const i=cell.pixels[y*cell.width+x];if(i){c.fillStyle=cell.colours[i];c.fillRect(x,y,1,1)}}
  r380BossCells.set(key,image);return image;
}
function r380BossFrame(pose,now,still){
  const state=["idle","move","attack","hurt"].includes(pose?.state)?pose.state:"idle";
  const frame=still?(state==="attack"?2:state==="hurt"?1:0):state==="attack"||state==="move"?Math.max(0,Math.min(3,Math.floor((Number(pose.progress)||0)*4))):Math.floor(Math.max(0,Number(now)||0)/(state==="hurt"?70:240))%4;
  return {state,frame};
}
function r380DrawBossArt(e,floor,pose,now,still){
  const {state,frame}=r380BossFrame(pose,now,still),image=r380BossCanvas(floor,state,frame,r398BossDamageBand(e));
  if(!image)return false;
  ctx.save();try{ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;ctx.scale(Number(e?.facing?.x)<0?-1:1,1);
    if(Number(e?.flash||0)>0&&!still)ctx.filter="brightness(1.35)";
    ctx.drawImage(image,-44,-72,88,99);return true;
  }catch(_){return false}finally{ctx.restore()}
}
function drawGrotesqueBossSprite(e,cx,cy){
  if(!e?.r114GrotesqueBoss)return false;
  const floor=Math.max(1,Number(e.r114BossFloor||run?.floor||1)),late=floor>=15,mid=floor>=10,scale=late?1.18:mid?1.08:1;
  const body=late?"#54162d":mid?"#5b2630":"#3f4b35",flesh=late?"#a33a52":mid?"#a64f39":"#71864c",dark=late?"#260814":mid?"#28100f":"#172014",glow=late?P.red:mid?P.orange:P.green;
  const still=(typeof dungeonReducedMotion==="function"&&dungeonReducedMotion())||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich"),pose=r286BossPresentation(e,performance.now(),still);
  ctx.save();ctx.translate(Math.round(cx+pose.x),Math.round(cy+4+pose.y));ctx.scale(scale,scale);ctx.imageSmoothingEnabled=false;
  ctx.translate(0,27);ctx.rotate(pose.lean);ctx.scale(pose.scaleX,pose.scaleY);ctx.translate(0,-27);
  // Replace the flat coloured oval with a subdued tier-specific contact
  // halo; gradient support is optional in isolated/low capability contexts.
  const rgb=late?"181,46,69":mid?"177,100,51":"104,135,73";
  const aura=typeof ctx.createRadialGradient==="function"?ctx.createRadialGradient(0,12,0,0,12,48):null;
  ctx.shadowBlur=0;
  if(aura?.addColorStop){
    aura.addColorStop(0,"rgba("+rgb+",.22)");aura.addColorStop(.52,"rgba("+rgb+",.09)");aura.addColorStop(1,"rgba("+rgb+",0)");
    ctx.fillStyle=aura;ctx.fillRect(-48,-36,96,96);
  }
  ctx.fillStyle="rgba(0,0,0,.29)";ctx.beginPath();ctx.ellipse(0,27,42,11,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="rgba(0,0,0,.48)";ctx.beginPath();ctx.ellipse(0,27,32,6,0,0,Math.PI*2);ctx.fill();
  const artistDrawn=r380DrawBossArt(e,floor,pose,performance.now(),still)||r286DrawBossArtist(e,floor,pose,performance.now(),still);
  if(!artistDrawn){
  ctx.fillStyle=dark;ctx.fillRect(-31,-12,62,39);ctx.fillRect(-39,-3,12,27);ctx.fillRect(27,-3,12,27);
  ctx.fillStyle=body;ctx.fillRect(-34,-19,68,40);ctx.fillRect(-26,-29,52,16);ctx.fillRect(-42,-2,16,20);ctx.fillRect(26,-2,16,20);
  ctx.fillStyle=flesh;ctx.fillRect(-25,-24,50,12);ctx.fillRect(-30,-8,60,21);ctx.fillRect(-36,1,12,17);ctx.fillRect(24,1,12,17);
  // Layered plates and folds retain the original silhouette and palette.
  ctx.fillStyle=dark;ctx.fillRect(-30,-17,60,3);ctx.fillRect(-30,15,60,4);
  ctx.strokeStyle=flesh;ctx.lineWidth=2;
  for(const dir of [-1,1]){
    ctx.beginPath();ctx.moveTo(dir*9,-26);ctx.lineTo(dir*22,-20);ctx.lineTo(dir*29,-10);ctx.stroke();
    ctx.beginPath();ctx.moveTo(dir*22,9);ctx.lineTo(dir*31,15);ctx.lineTo(dir*35,8);ctx.stroke();
    ctx.fillStyle=dark;ctx.fillRect(dir<0?-37:31,5,6,3);
  }
  ctx.fillStyle=dark;ctx.fillRect(-20,-7,40,15+pose.jaw);ctx.fillStyle="#080709";ctx.fillRect(-17,-3,34,11+pose.jaw);
  ctx.fillStyle="#efe7c8";for(let x=-14;x<=10;x+=8){ctx.fillRect(x,-2,4,5);ctx.fillRect(x+3,4+pose.jaw,4,4)}
  ctx.fillStyle=flesh;ctx.fillRect(-16,8+pose.jaw,32,2);
  ctx.fillStyle=glow;ctx.fillRect(-18,-20,8,6);ctx.fillRect(10,-20,8,6);ctx.fillStyle="#fff4cf";ctx.fillRect(-16,-19,3,3);ctx.fillRect(12,-19,3,3);
  ctx.fillStyle=dark;
  for(const x of [-37,-27,27,37]){ctx.fillRect(x,-28,6,14);ctx.fillRect(x+(x<0?-4:4),-34,4,10)}
  if(mid){ctx.fillStyle=glow;ctx.fillRect(-4,-31,8,17);ctx.fillRect(-31,12,8,4);ctx.fillRect(23,12,8,4)}
  if(late){
    ctx.strokeStyle=glow;ctx.lineWidth=4;for(const dir of [-1,1]){ctx.beginPath();ctx.moveTo(dir*28,12);ctx.lineTo(dir*46,22);ctx.lineTo(dir*52,8);ctx.stroke();ctx.beginPath();ctx.moveTo(dir*22,17);ctx.lineTo(dir*39,34);ctx.stroke()}
    ctx.fillStyle=P.red;ctx.fillRect(-5,14,10,8)
  }
  if((e.flash||0)>0&&!still){ctx.globalAlpha=.18;ctx.fillStyle="#ffffff";ctx.fillRect(-42,-34,84,68)}
  }
  ctx.restore();
  const pct=Math.max(0,Math.min(1,Number(e.hp||0)/Math.max(1,Number(e.maxHp||1)))),w=96,x=Math.round(cx-w/2),y=Math.round(cy-(artistDrawn?83:48)*scale);
  ctx.save();ctx.fillStyle="#13070c";ctx.fillRect(x,y,w,7);ctx.strokeStyle=glow;ctx.lineWidth=1;ctx.strokeRect(x,y,w,7);ctx.fillStyle=glow;ctx.fillRect(x+1,y+1,Math.round((w-2)*pct),5);ctx.restore();
  return true
}

// R131: the charge warning is an attack tell, not part of any one sprite atlas.
// Draw it after whichever enemy sprite wins the render fallback chain.
function drawEnemyChargeTelegraph(e,cx,cy){
  if(!(Number(e?.chargeTelegraphMs)>0))return false;
  const target=e?.chargeTarget;
  let vx=Number(target?.x)-Number(e?.x),vy=Number(target?.y)-Number(e?.y);
  if(!Number.isFinite(vx)||!Number.isFinite(vy)||(!vx&&!vy)){
    vx=Number(e?.facing?.x)||0;vy=Number(e?.facing?.y)||0;
    if(!vx&&!vy)vx=1;
  }
  const length=Math.hypot(vx,vy)||1,ux=vx/length,uy=vy/length,radius=Math.max(19,Math.round(C.tile*.45));
  // R402: indicate all three cells of the committed Vanguard charge.
  // The original arrow remains for every other charger and named enemy.
  if(e.r402ChargeDir){
    const d=e.r402ChargeDir,t=C.tile;
    ctx.save();try{
      ctx.lineWidth=2;ctx.strokeStyle="#ffbd68";ctx.fillStyle="rgba(255,109,53,.16)";
      for(let i=1;i<=3;i++){
        const x=cx+d.x*t*i-t*.40,y=cy+d.y*t*i-t*.40;
        ctx.fillRect(x,y,t*.80,t*.80);ctx.strokeRect(x,y,t*.80,t*.80);
      }
    }finally{ctx.restore()}
  }
  const tipX=cx+ux*(radius+10),tipY=cy+uy*(radius+10);
  const baseX=cx+ux*(radius-7),baseY=cy+uy*(radius-7);
  ctx.save();ctx.imageSmoothingEnabled=false;
  // Fixed contrast (no flashing): equally visible with reduced motion or severe quality.
  ctx.strokeStyle="#18090c";ctx.lineWidth=5;ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle="#ffd36b";ctx.lineWidth=3;ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.moveTo(tipX,tipY);ctx.lineTo(baseX-uy*8,baseY+ux*8);ctx.lineTo(baseX+uy*8,baseY-ux*8);ctx.closePath();
  ctx.strokeStyle="#18090c";ctx.lineWidth=3;ctx.stroke();ctx.fillStyle="#ff633f";ctx.fill();
  ctx.restore();return true
}
// A read-only tell for the authoritative arena burst countdown. The
// ordinary AI's independent melee/ranged attacks are not predicted here.
// Show the actual four/eight grid directions without suggesting an exact
// future impact tile (the boss may move before the burst).
function drawGuardianBurstWarning(e,cx,cy){
  // Standalone sprite renderers may not have an encounter host in scope.
  const fight=typeof host==="undefined"?null:host?.r114BossFight,remaining=Number(fight?.attackMs);
  if(!e?.alive||!fight?.triggered||fight.cleared||fight.bossId!==e.id||
     !Number.isFinite(remaining)||remaining<=0||remaining>650)return false;
  const ratio=Math.max(0,Number(e.hp||0)/Math.max(1,Number(e.maxHp||1))),phase=ratio<=.30?3:ratio<=.65?2:1;
  const dirs=phase>=2?[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]:[[1,0],[-1,0],[0,1],[0,-1]];
  const finalElement=phase===3&&fight.floor===15?(Math.max(0,Math.floor(Number(fight.r344BurstIndex)||0))%2?"FIRE":"SHOCK"):"";
  const radius=Math.max(20,C.tile*.65),colour=finalElement==="SHOCK"?"#b5d9ff":phase===3?"#ff795d":"#ffd36b";
  ctx.save();ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.lineCap="round";ctx.globalCompositeOperation="source-over";
  // Fixed, non-flashing outline and ticks are independent of FX quality.
  ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);
  ctx.strokeStyle="#18090c";ctx.lineWidth=5;ctx.stroke();
  ctx.strokeStyle=colour;ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();
  for(const [dx,dy] of dirs){
    const n=Math.hypot(dx,dy),ux=dx/n,uy=dy/n;
    ctx.moveTo(cx+ux*(radius+3),cy+uy*(radius+3));ctx.lineTo(cx+ux*(radius+11),cy+uy*(radius+11));
  }
  ctx.strokeStyle="#18090c";ctx.lineWidth=5;ctx.stroke();
  ctx.strokeStyle=colour;ctx.lineWidth=3;ctx.stroke();
  ctx.restore();
  if(finalElement&&typeof label==="function")label(finalElement+" BURST — MOVE",{x:cx-C.tile*.5,y:cy+radius+12},colour);
  return true;
}
// Large bosses have a different silhouette from one-tile enemies. Place
// identity outside the body, and keep it inside the logical camera bounds.
function r286BossNameRect(cx,cy,width,bounds,scale){
  const pad=3,w=Math.min(236,Math.max(1,Math.floor(width)),Math.max(1,bounds.w-pad*2)),h=20;
  const left=bounds.x+pad,right=bounds.x+bounds.w-pad,top=bounds.y+pad,bottom=bounds.y+bounds.h-pad;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const x=clamp(Math.round(cx-w/2),left,Math.max(left,right-w));
  const below=Math.round(cy+48*scale),above=Math.round(cy-101*scale-h);
  if(below+h<=bottom&&below>=top)return {x,y:below,w,h};
  if(above>=top&&above+h<=bottom)return {x,y:above,w,h};
  const sideY=clamp(Math.round(cy-h/2),top,Math.max(top,bottom-h));
  const rightSide=Math.round(cx+62*scale),leftSide=Math.round(cx-62*scale-w);
  if(rightSide>=left&&rightSide+w<=right)return {x:rightSide,y:sideY,w,h};
  if(leftSide>=left&&leftSide+w<=right)return {x:leftSide,y:sideY,w,h};
  return null; // do not cover the boss if the camera cannot fit an unobscured name
}
function r286DrawBossName(e,s,name,col){
  const floor=Math.max(1,Number(e.r114BossFloor||run?.floor||1)),scale=floor>=15?1.18:floor>=10?1.08:1;
  const cx=s.x+C.tile/2,cy=s.y+C.tile/2;
  const status=e.hitStunMs>0?" — STUNNED":e.aiState==="chase"?" !":e.aiState==="search"?" ?":"";
  ctx.save();try{
    ctx.font='bold 13px Consolas, "Courier New"';
    const text=String(name)+status,rect=r286BossNameRect(cx,cy,ctx.measureText(text).width+16,view,scale);
    if(!rect)return false;
    if(typeof r286ReserveMobileLabel==="function")r286ReserveMobileLabel(rect);
    ctx.shadowBlur=0;ctx.fillStyle="rgba(5,3,8,.92)";ctx.fillRect(rect.x,rect.y,rect.w,rect.h);
    ctx.strokeStyle=col;ctx.lineWidth=1;ctx.strokeRect(rect.x+.5,rect.y+.5,rect.w-1,rect.h-1);
    ctx.fillStyle=col;ctx.textAlign="center";ctx.fillText(text,rect.x+rect.w/2,rect.y+14,Math.max(1,rect.w-8));
    return true;
  }finally{ctx.restore()}
}
function r302DrawShield(e,cx,cy){
  if(!r302ShieldActor(e)||!(e.r302ShieldCharges>0))return;
  const t=C.tile,fx=Number(e.facing?.x)||0,fy=Number(e.facing?.y)||0;
  ctx.save();try{
    ctx.translate(cx+fx*t*.27,cy+fy*t*.20+t*.10);
    ctx.lineWidth=Math.max(1,t*.045);ctx.shadowBlur=0;
    ctx.fillStyle="#252a34";ctx.strokeStyle="#d4b67b";
    ctx.beginPath();ctx.moveTo(-t*.20,-t*.23);ctx.lineTo(t*.20,-t*.23);ctx.lineTo(t*.17,t*.11);ctx.lineTo(0,t*.28);ctx.lineTo(-t*.17,t*.11);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.strokeStyle="#7e8e9f";ctx.beginPath();ctx.moveTo(0,-t*.19);ctx.lineTo(0,t*.21);ctx.moveTo(-t*.15,-t*.03);ctx.lineTo(t*.15,-t*.03);ctx.stroke();
    ctx.fillStyle="#f2dc98";for(let i=0;i<Math.min(3,e.r302ShieldCharges);i++)ctx.fillRect(-t*.10+i*t*.075,-t*.13,t*.045,t*.045);
  }finally{ctx.restore()}
}
function r335DrawRalliedEnemy(e,cx,cy){
  if(!(e?.r335RallyMs>0))return;
  const t=C.tile;ctx.save();try{
    ctx.shadowBlur=0;ctx.strokeStyle="#e5bd70";ctx.lineWidth=Math.max(1,t*.045);
    // Static paired chevrons remain legible at reduced motion and low quality.
    for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(cx+side*t*.44,cy+t*.21);ctx.lineTo(cx+side*t*.34,cy+t*.10);ctx.lineTo(cx+side*t*.44,cy-t*.01);ctx.stroke()}
  }finally{ctx.restore()}
}
function r343DrawCookWarning(e,cx,cy){
  if(e?.kind!=="cook"||!(e.r343HealMs>0))return;
  const t=C.tile,progress=Math.max(0,Math.min(1,1-e.r343HealMs/1050));
  ctx.save();try{
    ctx.shadowBlur=0;ctx.fillStyle="#b6d1a1";ctx.fillRect(cx-t*.04,cy-t*.48,t*.08,t*.22);ctx.fillRect(cx-t*.11,cy-t*.41,t*.22,t*.08);
    ctx.fillStyle="#252a29";ctx.fillRect(cx-t*.31,cy+t*.43,t*.62,Math.max(3,t*.07));
    ctx.fillStyle="#9fca91";ctx.fillRect(cx-t*.30,cy+t*.44,t*.60*progress,Math.max(2,t*.05));
  }finally{ctx.restore()}
}
function r337DrawSkirmisherAim(e,cx,cy){
  if(e?.kind!=="ranger"||!(e.r337AimMs>0)||!e.r337AimDir)return;
  const d=e.r337AimDir,t=C.tile,progress=Math.max(0,Math.min(1,1-e.r337AimMs/850));
  ctx.save();try{
    ctx.shadowBlur=0;ctx.strokeStyle="#f2c37f";ctx.fillStyle="#f2c37f";ctx.lineWidth=Math.max(1,t*.045);
    ctx.beginPath();ctx.moveTo(cx+d.x*t*.35,cy+d.y*t*.35);ctx.lineTo(cx+d.x*t*1.12,cy+d.y*t*1.12);ctx.stroke();
    const x=cx+d.x*t*1.12,y=cy+d.y*t*1.12,s={x:-d.y,y:d.x};
    ctx.beginPath();ctx.moveTo(x-d.x*t*.23+s.x*t*.14,y-d.y*t*.23+s.y*t*.14);ctx.lineTo(x,y);ctx.lineTo(x-d.x*t*.23-s.x*t*.14,y-d.y*t*.23-s.y*t*.14);ctx.stroke();
    ctx.fillRect(cx-t*.30,cy+t*.43,t*.60*progress,Math.max(2,t*.055));
  }finally{ctx.restore()}
}
function r334DrawAlarmWarning(e,cx,cy){
  if(e?.kind!=="scout"||!(e.r334AlarmMs>0))return;
  const t=C.tile,progress=Math.max(0,Math.min(1,1-e.r334AlarmMs/1000));
  ctx.save();try{
    ctx.shadowBlur=0;ctx.strokeStyle="#e5bd70";ctx.lineWidth=Math.max(1,t*.045);
    for(const radius of [.25,.38]){ctx.beginPath();ctx.arc(cx,cy-t*.20,t*radius,-Math.PI*.85,-Math.PI*.15);ctx.stroke()}
    ctx.fillStyle="#272329";ctx.fillRect(cx-t*.31,cy+t*.43,t*.62,Math.max(3,t*.07));
    ctx.fillStyle="#e5bd70";ctx.fillRect(cx-t*.30,cy+t*.44,t*.60*progress,Math.max(2,t*.05));
  }finally{ctx.restore()}
}
function r303DrawMageWarning(e,cx,cy){
  if(e?.kind!=="hexMage"||!(e.r303CastMs>0)||!e.r303CastDir)return;
  const d=e.r303CastDir,t=C.tile,side={x:-d.y,y:d.x},progress=Math.max(0,Math.min(1,1-e.r303CastMs/950));
  ctx.save();try{
    ctx.shadowBlur=0;ctx.strokeStyle="#c9adff";ctx.fillStyle="#c9adff";
    ctx.lineWidth=Math.max(1,t*.045);ctx.globalAlpha*=.85;
    for(const off of [-1,0,1]){const x=d.x+side.x*off,y=d.y+side.y*off;ctx.beginPath();ctx.moveTo(cx+x*t*.28,cy+y*t*.28);ctx.lineTo(cx+x*t*.85,cy+y*t*.85);ctx.stroke()}
    ctx.fillRect(cx-t*.30,cy+t*.42,t*.60*progress,Math.max(2,t*.055));
  }finally{ctx.restore()}
}
function r306DrawBerserkerWarning(e,cx,cy){
  if(e?.kind!=="berserker"||!(e.r306SweepMs>0)||!e.r306SweepDir)return;
  const d=e.r306SweepDir,t=C.tile,side={x:-d.y,y:d.x},rage=e.hp<=e.maxHp/2;
  ctx.save();try{
    ctx.shadowBlur=0;ctx.strokeStyle=rage?"#ff835c":"#e8ba72";ctx.lineWidth=Math.max(1,t*.04);
    for(const n of [-1,0,1]){
      const x=e.x+d.x+n*side.x,y=e.y+d.y+n*side.y;
      if(world.map?.[y]?.[x]!==0||!visibleTo(focus,x,y))continue;
      const p=ws(x,y);ctx.globalAlpha*=.85;ctx.strokeRect(p.x+3,p.y+3,t-6,t-6);
      ctx.globalAlpha/=.85;
    }
    ctx.fillStyle=rage?"#ff835c":"#e8ba72";ctx.fillRect(cx-t*.3,cy+t*.43,t*.6*Math.max(0,Math.min(1,1-e.r306SweepMs/e.r306SweepDuration)),Math.max(2,t*.055));
  }finally{ctx.restore()}
}
function r320DrawBombardierWarnings(){
  const t=C.tile;
  for(const e of host.enemies||[]){
    if(!e.alive||e.kind!=="bombardier"||!(e.r320FuseMs>0))continue;
    for(const q of e.r320Cells||[]){
      if(!tileInRenderView(q.x,q.y,1)||!visibleTo(focus,q.x,q.y))continue;
      const s=ws(q.x,q.y),center=q.x===e.r320Target?.x&&q.y===e.r320Target?.y,progress=Math.max(0,Math.min(1,1-e.r320FuseMs/1200));
      ctx.save();ctx.fillStyle=center?"rgba(177,60,29,.40)":"rgba(174,99,36,.22)";ctx.fillRect(s.x+2,s.y+2,t-4,t-4);
      ctx.strokeStyle=center?"#ffb472":"#bc884d";ctx.lineWidth=2;ctx.strokeRect(s.x+3,s.y+3,t-6,t-6);
      ctx.beginPath();ctx.moveTo(s.x+t*.24,s.y+t*.24);ctx.lineTo(s.x+t*.76,s.y+t*.76);ctx.moveTo(s.x+t*.76,s.y+t*.24);ctx.lineTo(s.x+t*.24,s.y+t*.76);ctx.stroke();
      ctx.fillStyle="#f9c784";ctx.fillRect(s.x+4,s.y+t-6,(t-8)*progress,3);ctx.restore();
    }
  }
}
// R480: show only the engine's saved footprint, even in reduced motion.
// R481: show saved attack tiles, landing marker and lingering cloud.
// Geometry and warning/active distinction remain visible with reduced motion.
// R482: dormant wake progress is not a damage tile. Bite and shot
// warnings draw the saved, exact footprint without animation flashing.
// R483: feed mark is green and not a damaging footprint. The cross and
// sting use the exact frozen warning tiles, even at reduced-motion quality.
// R484: green ward circles are non-damaging; the amber dash warning
// becomes a clearly different red/orange fire zone, only on vacated cells.
function r484DrawSpeciesWarnings(){
  // Each warning has a shape as well as a colour. Never show cells beyond
  // the normal visibility check, including the second pulse.
  const marks=r484DrawSpeciesWarnings.marks||(r484DrawSpeciesWarnings.marks={
    emberback:["#ffab53","rgba(203,61,26,.4)"],
    glasswing:["#9affff","rgba(38,163,173,.4)"],
    marshal:["#ff9288","rgba(161,52,35,.45)"],
    oracle:["#caff6c","rgba(74,145,39,.44)"],
    stormhart:["#ffe690","rgba(97,83,195,.48)"]
  });
  const t=C.tile;
  for(const e of host.enemies||[]){
    if(!e.alive||(!e.r500Miniboss&&!e.r492Bellkeeper&&!e.r492AshenDuelist&&!["runeSiphon","wardingAcolyte","ashSalamander","frostWeaver","lanternRevenant"].includes(e.kind)))continue;
    const fire=e.kind==="ashSalamander"&&e.r484TrailMs>0,warning=e.r484WindupMs>0;if(!fire&&!warning)continue;
    const ward=e.kind==="wardingAcolyte"&&Array.isArray(e.r484WardTargets),siphon=e.kind==="runeSiphon",frost=e.kind==="frostWeaver",lantern=e.kind==="lanternRevenant";
    const cue=marks[e.r500Miniboss];
    const color=cue?cue[0]:e.r500Miniboss==="briar"?"#b4f183":e.r500Miniboss==="tide"?"#75eaff":e.r500Miniboss==="reaper"?"#f2b0ff":e.r492AshenDuelist?"#ffb896":lantern?"#ffe0a2":frost?"#a8edff":fire?"#ffaf63":ward?"#c8efb0":siphon?"#d5b7f7":"#f3cd83";
    const progress=Math.max(0,Math.min(1,fire?e.r484TrailMs/Math.max(1,e.r484TrailDuration):1-e.r484WindupMs/Math.max(1,e.r484WindupDuration)));
    for(const q of (fire?e.r484TrailCells:e.r484Cells)||[]){
      if(!tileInRenderView(q.x,q.y,1)||!visibleTo(focus,q.x,q.y))continue;
      const p=ws(q.x,q.y),cx=p.x+t*.5,cy=p.y+t*.5;ctx.save();try{
        ctx.shadowBlur=0;ctx.fillStyle=cue?cue[1]:e.r500Miniboss==="briar"?"rgba(72,150,55,.36)":e.r500Miniboss==="tide"?"rgba(30,126,202,.38)":e.r500Miniboss==="reaper"?"rgba(138,58,176,.4)":e.r492AshenDuelist?"rgba(177,68,42,.37)":lantern?"rgba(169,111,42,.36)":frost?"rgba(49,139,192,.35)":fire?"rgba(201,80,30,.53)":ward?"rgba(87,143,74,.27)":siphon?"rgba(128,76,172,.35)":"rgba(166,107,48,.31)";
        ctx.fillRect(p.x+2,p.y+2,t-4,t-4);ctx.strokeStyle=color;ctx.lineWidth=fire?3:2;ctx.strokeRect(p.x+3,p.y+3,t-6,t-6);
        ctx.beginPath();
        if(e.r500Miniboss==="emberback"){
          for(const sign of [-1,1]){
            ctx.moveTo(cx-t*.19,cy+sign*t*.19);ctx.lineTo(cx+t*.19,cy-sign*t*.19);
          }
        }else if(e.r500Miniboss==="glasswing"){
          for(const sign of [-1,1]){
            ctx.moveTo(cx+sign*t*.19,cy-t*.16);ctx.lineTo(cx+sign*t*.05,cy);ctx.lineTo(cx+sign*t*.19,cy+t*.16);
          }
        }else if(e.r500Miniboss==="marshal"){
          const span=e.r500Return ? .22 : .12;
          for(const offset of [-.08,.08]){
            ctx.moveTo(cx-t*span,cy+t*offset);ctx.lineTo(cx,cy+t*(offset-.1));ctx.lineTo(cx+t*span,cy+t*offset);
            ctx.lineTo(cx,cy+t*(offset+.1));ctx.lineTo(cx-t*span,cy+t*offset);
          }
        }else if(e.r500Miniboss==="oracle"){
          ctx.fillStyle=color;ctx.fillRect(cx-t*.16,cy-t*.16,t*.16,t*.16);ctx.fillRect(cx,cy,t*.16,t*.16);
        }else if(e.r500Miniboss==="stormhart"){
          ctx.moveTo(cx+t*.09,cy-t*.22);ctx.lineTo(cx-t*.1,cy);ctx.lineTo(cx+t*.1,cy);ctx.lineTo(cx-t*.09,cy+t*.22);
        }else if(e.r500Miniboss==="briar"){
          ctx.moveTo(cx-t*.2,cy+t*.16);ctx.lineTo(cx-t*.11,cy-t*.16);ctx.lineTo(cx,cy+t*.09);ctx.lineTo(cx+t*.11,cy-t*.16);ctx.lineTo(cx+t*.2,cy+t*.16);
        }else if(e.r500Miniboss==="tide"){
          for(const dy of [-.09,.09]){ctx.moveTo(cx-t*.2,cy+t*dy);ctx.lineTo(cx-t*.08,cy+t*(dy-.07));ctx.lineTo(cx+t*.08,cy+t*(dy+.07));ctx.lineTo(cx+t*.2,cy+t*dy)}
        }else if(e.r500Miniboss==="reaper"){
          ctx.moveTo(cx-t*.2,cy+t*.2);ctx.lineTo(cx+t*.18,cy-t*.18);ctx.lineTo(cx-t*.08,cy-t*.18);
          if(e.r500Return){ctx.moveTo(cx-t*.18,cy-t*.18);ctx.lineTo(cx+t*.18,cy+t*.18)}
        }else if(ward){ctx.moveTo(cx-t*.2,cy-t*.16);ctx.lineTo(cx+t*.2,cy-t*.16);ctx.lineTo(cx+t*.17,cy+t*.04);ctx.lineTo(cx,cy+t*.21);ctx.lineTo(cx-t*.17,cy+t*.04);ctx.lineTo(cx-t*.2,cy-t*.16)}
        else if(fire){ctx.moveTo(cx-t*.21,cy+t*.15);ctx.lineTo(cx-t*.13,cy-t*.08);ctx.lineTo(cx-t*.03,cy+t*.05);ctx.lineTo(cx+t*.07,cy-t*.2);ctx.lineTo(cx+t*.21,cy+t*.15)}
        else if(siphon){ctx.moveTo(cx-t*.17,cy-t*.2);ctx.lineTo(cx+t*.17,cy-t*.2);ctx.lineTo(cx-t*.13,cy+t*.2);ctx.lineTo(cx+t*.17,cy+t*.2)}
        else if(lantern){const a=t*.19;ctx.moveTo(cx-a,cy-a);ctx.lineTo(cx+a,cy-a);ctx.lineTo(cx+a,cy+a);ctx.lineTo(cx-a,cy+a);ctx.lineTo(cx-a,cy-a);ctx.moveTo(cx,cy-a*.8);ctx.lineTo(cx,cy+a*.8)}
        else if(frost){const a=t*.21;if(e.r492FrostPhase==="core"){ctx.moveTo(cx,cy-a);ctx.lineTo(cx+a,cy);ctx.lineTo(cx,cy+a);ctx.lineTo(cx-a,cy);ctx.lineTo(cx,cy-a)}else{ctx.moveTo(cx-a,cy);ctx.lineTo(cx+a,cy);ctx.moveTo(cx,cy-a);ctx.lineTo(cx,cy+a);ctx.moveTo(cx-a*.65,cy-a*.65);ctx.lineTo(cx+a*.65,cy+a*.65);ctx.moveTo(cx+a*.65,cy-a*.65);ctx.lineTo(cx-a*.65,cy+a*.65)}}
        else if((e.kind==="ashSalamander"||e.r492AshenDuelist)&&e.r484Dir){const d=e.r484Dir;ctx.moveTo(cx-d.x*t*.18-d.y*t*.19,cy-d.y*t*.18+d.x*t*.19);ctx.lineTo(cx+d.x*t*.18,cy+d.y*t*.18);ctx.lineTo(cx-d.x*t*.18+d.y*t*.19,cy-d.y*t*.18-d.x*t*.19)}
        else{ctx.moveTo(cx-t*.18,cy-t*.19);ctx.lineTo(cx,cy+t*.18);ctx.lineTo(cx+t*.18,cy-t*.19)}
        ctx.stroke();ctx.fillStyle=color;ctx.fillRect(p.x+4,p.y+t-6,(t-8)*progress,3);
      }finally{ctx.restore()}
    }
  }
}
function r483DrawSpeciesWarnings(){
  const t=C.tile;
  for(const e of host.enemies||[]){
    if(!e.alive||!(e.r483WindupMs>0)||!["carrionRat","stormIdol","copperScorpion"].includes(e.kind))continue;
    const feeding=e.kind==="carrionRat"&&e.r483FeedId,storm=e.kind==="stormIdol",color=feeding?"#9bdf9e":storm?"#93e7fc":"#f1c181";
    const progress=Math.max(0,Math.min(1,1-e.r483WindupMs/Math.max(1,e.r483WindupDuration)));
    for(const q of e.r483Cells||[]){
      if(!tileInRenderView(q.x,q.y,1)||!visibleTo(focus,q.x,q.y))continue;
      const p=ws(q.x,q.y),cx=p.x+t*.5,cy=p.y+t*.5;
      ctx.save();try{
        ctx.shadowBlur=0;ctx.fillStyle=feeding?"rgba(89,145,78,.30)":storm?"rgba(52,145,188,.34)":"rgba(157,95,48,.35)";
        ctx.fillRect(p.x+2,p.y+2,t-4,t-4);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(p.x+3,p.y+3,t-6,t-6);
        ctx.beginPath();
        if(feeding){ctx.moveTo(cx-t*.16,cy);ctx.lineTo(cx+t*.16,cy);ctx.moveTo(cx,cy-t*.16);ctx.lineTo(cx,cy+t*.16)}
        else if(storm){ctx.moveTo(cx+t*.05,cy-t*.24);ctx.lineTo(cx-t*.15,cy+t*.02);ctx.lineTo(cx+t*.12,cy+t*.02);ctx.lineTo(cx-t*.06,cy+t*.24)}
        else{ctx.moveTo(cx-t*.18,cy-t*.16);ctx.lineTo(cx,cy+t*.2);ctx.lineTo(cx+t*.18,cy-t*.16)}
        ctx.stroke();ctx.fillStyle=color;ctx.fillRect(p.x+4,p.y+t-6,(t-8)*progress,3);
      }finally{ctx.restore()}
    }
  }
}
function r482DrawSpeciesWarnings(){
  const t=C.tile;
  for(const e of host.enemies||[]){
    if(!e.alive||!["cofferMimic","boneHound","shellbackBeetle"].includes(e.kind))continue;
    const waking=e.kind==="cofferMimic"&&e.r482WakeMs>0;
    if(waking&&tileInRenderView(e.x,e.y,1)&&visibleTo(focus,e.x,e.y)){
      const p=ws(e.x,e.y);ctx.save();try{ctx.strokeStyle="#f0ca82";ctx.lineWidth=2;ctx.strokeRect(p.x+3,p.y+3,t-6,t-6);ctx.fillStyle="#f0ca82";ctx.fillRect(p.x+4,p.y+t-6,(t-8)*Math.max(0,Math.min(1,1-e.r482WakeMs/Math.max(1,e.r482WakeDuration))),3)}finally{ctx.restore()}
    }
    if(!(e.r482WindupMs>0))continue;
    const shell=e.kind==="shellbackBeetle",color=shell?"#c5ef9d":e.kind==="boneHound"?"#ead4a6":"#f0ca82";
    for(const q of e.r482Cells||[]){
      if(!tileInRenderView(q.x,q.y,1)||!visibleTo(focus,q.x,q.y))continue;
      const p=ws(q.x,q.y),cx=p.x+t*.5,cy=p.y+t*.5;
      ctx.save();try{
        ctx.shadowBlur=0;ctx.fillStyle=shell?"rgba(102,154,65,.31)":"rgba(162,103,54,.30)";ctx.fillRect(p.x+2,p.y+2,t-4,t-4);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(p.x+3,p.y+3,t-6,t-6);
        ctx.beginPath();
        if(shell&&e.r482Dir){const d=e.r482Dir;ctx.moveTo(cx-d.x*t*.23,cy-d.y*t*.23);ctx.lineTo(cx+d.x*t*.21,cy+d.y*t*.21);ctx.lineTo(cx+d.x*t*.02-d.y*t*.15,cy+d.y*t*.02+d.x*t*.15);ctx.moveTo(cx+d.x*t*.21,cy+d.y*t*.21);ctx.lineTo(cx+d.x*t*.02+d.y*t*.15,cy+d.y*t*.02-d.x*t*.15)}
        else{ctx.moveTo(cx-t*.2,cy-t*.15);ctx.lineTo(cx,cy+t*.17);ctx.lineTo(cx+t*.2,cy-t*.15)}
        ctx.stroke();ctx.fillStyle=color;ctx.fillRect(p.x+4,p.y+t-6,(t-8)*Math.max(0,Math.min(1,1-e.r482WindupMs/Math.max(1,e.r482WindupDuration))),3);
      }finally{ctx.restore()}
    }
  }
}
function r481DrawSpeciesWarnings(){
  const t=C.tile;
  for(const e of host.enemies||[]){
    const cloud=e.kind==="sporecap"&&e.r481CloudMs>0,warning=e.r481WindupMs>0;
    if(!e.alive||(!cloud&&!warning)||!["caveToad","bloodLeech","sporecap"].includes(e.kind))continue;
    const color=e.kind==="caveToad"?"#e0c888":e.kind==="bloodLeech"?"#ed9a9b":"#bfe0ab";
    const cells=cloud?e.r481CloudCells:e.r481Cells,progress=cloud?e.r481CloudMs/Math.max(1,e.r481CloudDuration):1-e.r481WindupMs/Math.max(1,e.r481WindupDuration);
    const draw=(q,landing=false)=>{
      if(!q||!tileInRenderView(q.x,q.y,1)||!visibleTo(focus,q.x,q.y))return;
      const p=ws(q.x,q.y),cx=p.x+t*.5,cy=p.y+t*.5;
      ctx.save();try{
        ctx.shadowBlur=0;ctx.fillStyle=cloud?"rgba(111,145,79,.55)":e.kind==="bloodLeech"?"rgba(173,55,64,.30)":"rgba(145,126,69,.30)";
        ctx.fillRect(p.x+2,p.y+2,t-4,t-4);ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=landing?3:2;
        ctx.strokeRect(p.x+3,p.y+3,t-6,t-6);ctx.beginPath();
        if(landing){ctx.arc(cx,cy,t*.29,0,Math.PI*2);ctx.moveTo(cx-t*.16,cy);ctx.lineTo(cx+t*.16,cy);ctx.moveTo(cx,cy-t*.16);ctx.lineTo(cx,cy+t*.16)}
        else if(e.kind==="bloodLeech"){ctx.moveTo(cx-t*.22,cy-t*.16);ctx.lineTo(cx,cy+t*.19);ctx.lineTo(cx+t*.22,cy-t*.16)}
        else if(e.kind==="sporecap"){for(const [dx,dy] of [[-.13,-.13],[.16,.03],[-.06,.19]]){ctx.moveTo(cx+t*dx+t*.055,cy+t*dy);ctx.arc(cx+t*dx,cy+t*dy,t*.055,0,Math.PI*2)}}
        else{ctx.moveTo(cx-t*.22,cy-t*.22);ctx.lineTo(cx+t*.22,cy+t*.22);ctx.moveTo(cx+t*.22,cy-t*.22);ctx.lineTo(cx-t*.22,cy+t*.22)}
        ctx.stroke();ctx.fillRect(p.x+4,p.y+t-6,(t-8)*Math.max(0,Math.min(1,progress)),3);
      }finally{ctx.restore()}
    };
    for(const q of cells||[])draw(q);
    if(e.kind==="caveToad"&&warning)draw(e.r481Landing,true);
  }
}
function r480DrawSpeciesWarnings(){
  const t=C.tile;
  for(const e of host.enemies||[]){
    if(!e.alive||!(e.r480WindupMs>0)||!["stoneGolem","graveMoth"].includes(e.kind))continue;
    const stone=e.kind==="stoneGolem",progress=Math.max(0,Math.min(1,1-e.r480WindupMs/Math.max(1,e.r480WindupDuration)));
    for(const q of e.r480Cells||[]){
      if(!tileInRenderView(q.x,q.y,1)||!visibleTo(focus,q.x,q.y))continue;
      const s=ws(q.x,q.y),cx=s.x+t*.5,cy=s.y+t*.5;
      ctx.save();try{
        ctx.shadowBlur=0;ctx.fillStyle=stone?"rgba(186,105,41,.35)":"rgba(80,139,114,.35)";ctx.fillRect(s.x+2,s.y+2,t-4,t-4);
        ctx.strokeStyle=stone?"#ffc285":"#c5f1c4";ctx.lineWidth=Math.max(1,t*.055);ctx.strokeRect(s.x+3,s.y+3,t-6,t-6);
        ctx.beginPath();
        if(stone){ctx.moveTo(cx-t*.29,cy-t*.26);ctx.lineTo(cx-t*.04,cy-t*.04);ctx.lineTo(cx-t*.15,cy+t*.05);ctx.lineTo(cx+t*.27,cy+t*.26);ctx.moveTo(cx-t*.04,cy-t*.04);ctx.lineTo(cx+t*.25,cy-t*.16)}
        else{ctx.arc(cx,cy,t*.25,0,Math.PI*2);ctx.moveTo(cx-t*.12,cy);ctx.lineTo(cx+t*.12,cy);ctx.moveTo(cx,cy-t*.12);ctx.lineTo(cx,cy+t*.12)}
        ctx.stroke();ctx.fillStyle=stone?"#ffc285":"#c5f1c4";ctx.fillRect(s.x+4,s.y+t-6,(t-8)*progress,3);
      }finally{ctx.restore()}
    }
  }
}
function r327DrawWraithWarnings(){
  const t=C.tile;
  for(const e of host.enemies||[]){
    const q=e.r327BlinkTarget;if(!e.alive||!(e.r327BlinkMs>0)||!q||!tileInRenderView(q.x,q.y,1)||!visibleTo(focus,q.x,q.y))continue;
    const s=ws(q.x,q.y),cx=s.x+t*.5,cy=s.y+t*.5;
    ctx.save();try{
      ctx.shadowBlur=0;ctx.fillStyle="rgba(77,46,112,.30)";ctx.fillRect(s.x+2,s.y+2,t-4,t-4);
      ctx.strokeStyle="#bd9be8";ctx.lineWidth=Math.max(1,t*.055);ctx.beginPath();ctx.ellipse(cx,cy,t*.34,t*.27,0,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.moveTo(cx-t*.14,cy);ctx.lineTo(cx+t*.14,cy);ctx.moveTo(cx,cy-t*.14);ctx.lineTo(cx,cy+t*.14);ctx.stroke();
      ctx.fillStyle="#dab9ff";ctx.fillRect(s.x+t*.15,s.y+t*.83,t*.7*Math.max(0,Math.min(1,1-e.r327BlinkMs/1100)),Math.max(1,t*.055));
    }finally{ctx.restore()}
  }
}
function r327DrawWraithCrest(e,cx,cy){
  if(e.r299Role!=="wraith"||e.kind!=="ghost"||e.follower)return;
  const t=C.tile;ctx.save();try{
    ctx.strokeStyle="#c6a5eb";ctx.lineWidth=Math.max(1,t*.035);ctx.beginPath();ctx.moveTo(cx-t*.13,cy-t*.28);ctx.lineTo(cx,cy-t*.39);ctx.lineTo(cx+t*.13,cy-t*.28);ctx.stroke();
    ctx.fillStyle="#9275b5";ctx.fillRect(cx-t*.04,cy-t*.34,t*.08,t*.08);
  }finally{ctx.restore()}
}
// Hand-drawn silhouettes with separate weapon poses. Compile horizontal
// colour runs once so the renderer does not parse sprite rows per frame.
const r500ChampionArt=(()=>{
  function sprite(palette,rows){
    const bands=[];
    rows.forEach((row,y)=>{
      for(let x=0;x<row.length;){
        const ink=row[x];let end=x+1;
        while(row[end]===ink)end++;
        if(ink!==".")bands.push([x-8,y-10,end-x,palette[ink]]);
        x=end;
      }
    });
    return bands;
  }
  return {
    emberback:sprite(["#160f1e","#352139","#56334a","#962e2e","#eb4b22","#ff9b30","#ffe676","#fffff1"],[
      ".................",
      ".................",
      ".................",
      "........0........",
      "....0..050..0....",
      "...04004660440...",
      "..0154014414510..",
      "..0421456541240..",
      ".014510444015410.",
      ".042241222142240.",
      ".011114101411110.",
      "01321000300012310",
      "03100355455300130",
      "01003362626330010",
      ".002431111134200.",
      ".010124444421010.",
      "02320222222202320",
      "02110100000101120",
      "056510.....015650",
      ".0000.......0000."
    ]),
    glasswing:sprite(["#10142d","#272650","#514b9d","#1693a7","#56c9d9","#b6ffff","#f576ca","#fff7d8"],[
      ".......0.0.......",
      "......04.40......",
      ".00...02.20...00.",
      ".0540..010..0450.",
      ".04340.171.04340.",
      ".043340020043340.",
      ".034201555102430.",
      "..0420167610240..",
      "..0321026201230..",
      "...01210701210...",
      "....061020160....",
      "...04201710240...",
      "..0343016103430..",
      "..0424012104240..",
      "..0423015103240..",
      "...03001210030...",
      "...00..010..00...",
      ".......060.......",
      "........0........",
      "................."
    ]),
    marshal:sprite(["#121522","#242335","#3e465c","#66788c","#b4c7d3","#e3eff6","#b9783d","#ff482b"],[
      "........0........",
      ".......060.......",
      "....000030000....",
      "...03444344330...",
      "...04335543320...",
      "..0322255522220..",
      "..0443333333340..",
      "..0217706077120..",
      "...01306060310...",
      ".000020313020000.",
      "02443026662034420",
      "04332401110423340",
      "02221036463012220",
      ".001234666432100.",
      "..0121304031210..",
      "...01236663210...",
      "....034101430....",
      "...02430.03420...",
      "..034420.024430..",
      "..000000.000000.."
    ]),
    oracle:sprite(["#0e1623","#232338","#493f6b","#25654f","#60ac50","#afe068","#ffdf72","#f7ffdb"],[
      "........00.......",
      "......02260......",
      ".....021620......",
      "....02221220.....",
      "...0121121220....",
      "...01000100010...",
      "..0106760676010..",
      "..0130603060310..",
      "..0234445444320..",
      "...03431113430...",
      "....013444310....",
      "...02601110620...",
      "..0212615162120..",
      "..0120167610210..",
      ".012021050120210.",
      ".011206010602110.",
      ".021061222160120.",
      "01201612221160210",
      "01206121112160210",
      ".000000000000000."
    ]),
    stormhart:sprite(["#100e22","#281f41","#423252","#80503e","#bd8055","#fac667","#fff3b7","#81f6ff"],[
      ".................",
      ".................",
      ".................",
      ".................",
      ".....0.....0.....",
      ".000054000450000.",
      ".034405474504430.",
      "..0034117114300..",
      "....017313710....",
      ".....0334330.....",
      ".....0456540.....",
      ".....0311130.....",
      "....041272140....",
      "...05421612450...",
      "...04307170340...",
      "..0343106013430..",
      "..0430101010340..",
      "..0510.000.0150..",
      ".0430..010..0340.",
      ".000...050...000."
    ]),
    briar:sprite(["#141727","#293832","#346345","#65ab54","#c6e975","#804539","#ff698a","#ffe684"],[
      "..0.....0.....0..",
      ".030.0.040.0.030.",
      ".023030343030320.",
      "..0232326232320..",
      "...01666766610...",
      "....020000020....",
      "...02107070120...",
      "...02100000120...",
      "..0322100012230..",
      ".042301565103240.",
      "..0301257521030..",
      "..010213632010...",
      "...00125552100...",
      "....023171320....",
      "...03221512230...",
      "..0322133312230..",
      ".032213272312230.",
      "03221232023212230",
      ".010230...032010.",
      "..000.......000.."
    ]),
    tide:sprite(["#101527","#19305a","#246883","#39b7c3","#bffaff","#996331","#ffc266","#fff4ba"],[
      ".......060.......",
      "....00.070.00....",
      "...03606760630...",
      "...01365656310...",
      "....026676620....",
      "..0002006002000..",
      ".036021464120630.",
      "03660210601206630",
      "03220611111602230",
      "02110666566601120",
      "00100223632200100",
      ".010012373210010.",
      ".060012343210060.",
      ".030066555660030.",
      "..0012266622100..",
      "...02122122120...",
      "...01021012010...",
      "..0122000002210..",
      "..05550...05550..",
      "..00000...00000.."
    ]),
    reaper:sprite(["#140f27","#312345","#553379","#9465bf","#e8b6ff","#a49281","#eadabc","#fff7dc"],[
      ".......000.......",
      ".....0023200.....",
      "....023333320....",
      "...02320001220...",
      "...03257776510...",
      "...02260060610...",
      "...01263030610...",
      "....015606510....",
      "..0001255521000..",
      ".067502141205760.",
      ".055010242010550.",
      "..0101656561010..",
      "...00105650100...",
      "....023010320....",
      "....016565610....",
      "...02211011220...",
      "..0232100012320..",
      "..03210...01230..",
      ".02100.....00120.",
      ".00...........00."
    ])
  };
})();
function r500DrawChampion(e,cx,cy){
  const type=e.r500Miniboss;if(!type)return false;
  const bands=r500ChampionArt[type];if(!Array.isArray(bands))return false;
  const t=C.tile/20,left=e.facing?.x<0,raised=e.r484WindupMs>0;
  const px=(x,y,w,h,c)=>{
    const a=left?1-x-w:x;
    ctx.fillStyle=c;ctx.fillRect(Math.round(cx+a*t),Math.round(cy+y*t),Math.ceil(w*t),Math.ceil(h*t));
  };
  ctx.save();try{
    ctx.shadowBlur=0;
    for(const [x,y,width,ink] of bands)px(x,y,width,1,ink);
    const lift=raised?-3:0;
    if(type==="briar"){
      // Thorned vines curl up on both sides as the row takes root.
      for(const side of [-1,1]){
        const x=side*7;
        px(x,1+lift,1,5-lift,"#53904f");px(x+side,1+lift,1,2,"#a8da62");
        px(x-1,lift,3,2,"#b73961");px(x,lift-1,1,2,raised?"#fffaa2":"#ff7999");
      }
    }else if(type==="tide"){
      // A gilded trident and a round sea-glass shield.
      px(8,-4+lift,1,12,"#ac7a42");px(6,-4+lift,5,1,"#ffc266");
      for(const x of [6,8,10])px(x,(x===8?-8:-7)+lift,1,x===8?4:3,raised?"#e6ffff":"#57d6e5");
      px(7,1+lift,3,2,"#c18b41");px(-9,-1,6,6,"#84603b");px(-8,-2,4,8,"#ffc266");
      px(-8,0,4,4,"#19305a");px(-7,1,2,2,raised?"#ffffff":"#39b7c3");
    }else if(type==="emberback"){
      for(const side of [-1,1]){
        px(side*5-1,-4,3,2,"#ea5027");px(side*5,-5+lift,1,2-lift,raised?"#fffca6":"#ff9b30");
      }
      if(raised){px(-2,-8,5,1,"#ffb52f");px(-1,-10,2,3,"#fff79b")}
    }else if(type==="glasswing"){
      for(const side of [-1,1]){
        const x=7*side;
        px(x-1,-6+lift,3,4-lift,"#1693a7");px(x,-7+lift,1,4,raised?"#faffff":"#56c9d9");
        px(x-1,-3+lift,2,2,"#f576ca");px(side*5,3,1,2,raised?"#ffffff":"#b6ffff");
      }
    }else if(type==="marshal"){
      for(const side of [-1,1]){
        for(let j=0;j<4;j++){
          const x=side*(7+(j%2)),y=2+j*2+lift;
          px(x-1,y,3,2,"#546478");px(x,y,1,1,"#e3eff6");
        }
        px(side*8-2,6+lift,5,3,"#343143");px(side*8-1,5+lift,3,5,"#66788c");
        px(side*8,6+lift,1,2,raised?"#ff482b":"#b4c7d3");
      }
    }else if(type==="oracle"){
      const y=-4+lift;
      px(7,y,1,9-y,"#cc915a");px(6,2,3,2,"#60ac50");
      px(5,y-1,5,3,"#ffe898");px(6,y-2,3,5,"#60ac50");
      px(6,y-1,3,3,"#25654f");px(7,y-1,1,2,raised?"#ffffff":"#afe068");
      if(raised){px(-9,-2,3,3,"#37af62");px(-8,-1,1,1,"#f7ffdb")}
    }else if(type==="stormhart"){
      for(const side of [-1,1]){
        const gold=raised?"#a9ffff":"#fac667";
        px(side*3,-6,1,3,gold);px(side*5-2,-7,5,2,gold);
        for(const x of [4,7,9]){
          const top=(x===4?-10:-9)+(raised?-1:0);
          px(side*x,top,1,-6-top,gold);px(side*x,top,1,1,"#fff3b7");
        }
        px(side*8,-8,1,2,gold);
        if(raised)px(side*6,-10,1,1,"#fff3b7");
      }
    }else{
      const y=raised?-11:-9;
      px(8,y+1,1,8-y,"#a49281");px(7,1,3,2,"#eadabc");
      px(4,y,6,1,"#fff7dc");px(2,y+1,6,1,"#eadabc");px(1,y+2,3,1,"#a49281");
      px(0,y+3,2,1,"#eadabc");px(7,y+1,2,2,raised?"#ffaffc":"#9465bf");
    }
  }finally{ctx.restore()}
  return true;
}
function r492DrawDuelist(e,cx,cy){
  if(!e.r492AshenDuelist)return false;
  const t=C.tile/20,px=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(cx+x*t),Math.round(cy+y*t),Math.ceil(w*t),Math.ceil(h*t))};
  const side=e.facing?.x<0?-1:1,raised=e.r484WindupMs>0;
  ctx.save();try{
    ctx.shadowBlur=0;
    // Ash-grey hood, crimson mantle, narrow dark cuirass, and long rapier.
    px(-5,-10,10,5,"#433a43");px(-4,-11,8,2,"#918388");px(-4,-8,8,4,"#6b6066");px(-3,-7,6,2,"#211d26");
    px(-2,-7,1,1,"#ffe0a8");px(1,-7,1,1,"#ffe0a8");px(-6,-4,12,9,"#702c35");px(-4,-3,8,8,"#35303a");px(-3,-2,6,5,"#998a83");
    px(-5,3,10,2,"#59373b");px(-4,5,3,4,"#40333a");px(1,5,3,4,"#40333a");px(-5,9,4,1,"#1f1b25");px(1,9,4,1,"#1f1b25");
    px(side*6-2,-2,4,3,"#bd8262");
    const hx=side*7,hy=raised?-3:2;px(hx-1,hy-2,2,6,"#ba9159");px(hx-2,hy,4,1,"#e3c98c");
    px(side>0?hx+1:hx-8,hy,8,1,"#eee0cd");px(side>0?hx+6:hx-8,hy,2,1,"#fff4e7");
    if(raised)px(-2,-10,4,1,"#ef976a");
  }finally{ctx.restore()}return true;
}
// Original complete pixel silhouette: iron bell helm, bronze hammer and
// layered dark plate. No armour overlay or dependency on a generic knight.
function r492DrawBellkeeper(e,cx,cy){
  if(!e.r492Bellkeeper)return false;
  const t=C.tile/20,px=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(cx+x*t),Math.round(cy+y*t),Math.ceil(w*t),Math.ceil(h*t))};
  ctx.save();try{
    ctx.shadowBlur=0;px(-6,-9,12,6,"#25252d");px(-4,-11,8,2,"#aa8351");px(-5,-9,10,4,"#b69968");px(-6,-6,12,2,"#725638");px(-3,-7,6,2,"#251c1c");px(-2,-7,1,1,"#f3d390");px(1,-7,1,1,"#f3d390");
    px(-7,-3,14,8,"#292631");px(-5,-3,10,7,"#807c70");px(-3,-2,6,5,"#b6ac83");px(-2,-1,4,3,"#514a46");px(-7,-2,3,5,"#a49975");px(4,-2,3,5,"#a49975");
    px(-5,5,4,4,"#49444a");px(1,5,4,4,"#49444a");px(-6,8,5,2,"#28232b");px(1,8,5,2,"#28232b");
    const side=e.facing?.x<0?-1:1,raised=e.r484WindupMs>0,hx=side*8;px(hx-1,raised?-10:-4,2,10,"#886543");px(hx-3,raised?-11:-5,6,4,"#4d4650");px(hx-3,raised?-11:-5,6,1,"#d0b685");
    if(raised)px(-4,-10,8,1,"#ffcf73");
  }finally{ctx.restore()}return true;
}
function drawEnemy(e){
  if(!e.alive||!tileInRenderView(e.x,e.y,3)||!visibleTo(focus,e.x,e.y))return;const s=enemyScreen(e),f=e.follower,isDeathStalker=Boolean(e.deathStalker&&e.voidStalker),wardBroken=Boolean(e.v142WardBroken&&e.v142WardState!=="defeated"),cx=s.x+C.tile/2,cy=s.y+C.tile/2;
  if(f){const r=(C.enemy.followerLightRadius||5)*C.tile,g=ctx.createRadialGradient(cx,cy,8,cx,cy,r);g.addColorStop(0,"rgba(255,213,112,.13)");g.addColorStop(.45,"rgba(255,160,70,.05)");g.addColorStop(1,"rgba(255,140,50,0)");ctx.fillStyle=g;ctx.fillRect(s.x-r,s.y-r,r*2,r*2)}
  if(isDeathStalker||e.exitWarden){
    // Local state-coloured contact light; no changes to ward or hit logic.
    const rgb=isDeathStalker?(wardBroken?"168,105,235":"206,52,78"):"201,167,96";
    if(typeof ctx.createRadialGradient==="function"){
      const aura=ctx.createRadialGradient(cx,cy+C.tile*.20,2,cx,cy+C.tile*.20,C.tile*.72);
      if(aura?.addColorStop){aura.addColorStop(0,"rgba("+rgb+",.19)");aura.addColorStop(.55,"rgba("+rgb+",.07)");aura.addColorStop(1,"rgba("+rgb+",0)");ctx.fillStyle=aura;ctx.fillRect(cx-C.tile,cy-C.tile,C.tile*2,C.tile*2)}
    }
  }r291ActorContact(s,C.tile,Boolean(isDeathStalker||e.champion||e.guardian||e.exitWarden),e.kind==="ghost");if(!r500DrawChampion(e,cx,cy)&&!r492DrawDuelist(e,cx,cy)&&!r492DrawBellkeeper(e,cx,cy)&&!drawGrotesqueBossSprite(e,cx,cy)&&!drawPunyEnemySprite(e,cx,cy)&&!drawAuthoredDungeonEnemySprite(e,cx,cy))drawPixelEnemySprite(e,cx,cy);r327DrawWraithCrest(e,cx,cy);r302DrawShield(e,cx,cy);r335DrawRalliedEnemy(e,cx,cy);r334DrawAlarmWarning(e,cx,cy);r337DrawSkirmisherAim(e,cx,cy);r343DrawCookWarning(e,cx,cy);r303DrawMageWarning(e,cx,cy);r306DrawBerserkerWarning(e,cx,cy);drawEnemyChargeTelegraph(e,cx,cy);drawGuardianBurstWarning(e,cx,cy);
  const identityName=window.CCGDungeonEnemyIdentity?.label?.(e,{floor:Number(run?.floor||e.v142Floor||1),guardianName:"FLOOR GUARDIAN"});const name=e.r114BossName||(e.kind==="ranger"&&e.r299Role==="skirmisher"&&!e.follower?"SKIRMISHER":null)||(e.kind==="scout"&&e.r299Role==="alarm"&&!e.follower?"ALARM SCOUT":null)||(e.kind==="ghost"&&e.r299Role==="wraith"&&!e.follower?"WRAITH":null)||(e.kind==="bombardier"&&!e.follower?"BOMBARDIER":null)||(e.kind==="berserker"&&!e.follower?"BERSERKER":null)||(e.kind==="hexMage"&&!e.follower?"HEX MAGE":null)||(r302ShieldActor(e)?"SHIELD KNIGHT":null)||identityName||e.r114Archetype||(e.exitWarden?"SIGIL WARDEN":e.guardian?"FLOOR GUARDIAN":isDeathStalker?"DEATH STALKER":e.champion?e.championName:e.treasureGoblin?"TREASURE GOBLIN":f?.name||({spider:"Dustweb Spider",skeleton:"Crypt Skeleton",knight:"Archive Knight",scout:"Dungeon Scout",hunter:"Relic Hunter",ambusher:"Shadow Ambusher",guard:"Iron Guard",ghost:"Dungeon Wraith",charger:"Charger",ranger:"Ranger",root:"Root Crawler",cook:"Orc Scavenger",firebreather:"Firebreather"}[e.kind]||"Enemy"));
  if(e.r114GrotesqueBoss){r286DrawBossName(e,s,name,P.red);return}
  label(isDeathStalker?`${name} — ${wardBroken?"VULNERABLE":"INDESTRUCTIBLE"}`:name,s,isDeathStalker?(wardBroken?P.purple:P.red):e.exitWarden?P.gold:e.guardian?P.red:e.champion?P.cyan:f?P.gold:P.white);if(!isDeathStalker||wardBroken)drawTransientHealth(e,s,wardBroken?P.purple:f?P.gold:P.white);
  if((e.hitStunMs||0)>0){ctx.font='bold 9px "Courier New"';ctx.textAlign="center";ctx.fillStyle=P.cyan;ctx.fillText("STUNNED",cx,s.y-25)}else if(e.aiState==="chase"||e.aiState==="search"){ctx.font='bold 14px "Courier New"';ctx.textAlign="center";ctx.fillStyle=e.aiState==="chase"?P.red:P.gold;ctx.fillText(e.aiState==="chase"?"!":"?",cx,s.y-25)}
  if(e.champion||e.guardian){const pct=Math.max(0,e.hp/e.maxHp);ctx.fillStyle="#1a0b12";ctx.fillRect(s.x+3,s.y+C.tile+2,C.tile-6,3);ctx.fillStyle=e.guardian?P.red:P.cyan;ctx.fillRect(s.x+3,s.y+C.tile+2,(C.tile-6)*pct,3)}
}
// Original 0x72 necromancer frames beneath Count Veyr's own emblems.
// R295 Count Veyr: drain animation follows the real score/XP drain event.
// Keep this state cosmetic and independent of saved encounters.
const r295CountDrainMotion=new WeakMap();
function r295RecordCountDrain(count,now){
  if(!count||typeof count!=="object"||!Number.isFinite(now))return false;
  r295CountDrainMotion.set(count,now);return true;
}
if(typeof window!=="undefined")window.CCGRecordCountDrain=r295RecordCountDrain;
function r295CountDrainPose(count,now,still){
  const at=r295CountDrainMotion.get(count),age=now-at;
  if(!Number.isFinite(age)||age<0||age>=460)return null;
  const p=age/460,energy=p<.18?p/.18:Math.max(0,1-(p-.18)/.82);
  return {progress:p,energy:still?.66:energy,radius:still?23:18+p*13,scale:still?1:1+energy*.045};
}
function r295DrawCountDrain(ctx,pose,col,still){
  if(!pose)return false;
  ctx.save();try{
    ctx.shadowBlur=0;ctx.strokeStyle=col;ctx.lineWidth=1.4;
    ctx.globalAlpha=.22+.56*pose.energy;
    // Broken hourglass arcs, not a filled flash obscuring the original sprite.
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+.18+(still?0:pose.progress*.32);
      ctx.beginPath();ctx.ellipse(0,14,pose.radius,pose.radius*.33,0,a,a+.82);ctx.stroke();
    }
    if(!still)for(let i=0;i<4;i++){
      const a=i*Math.PI/2+pose.progress*.72;
      const x=Math.cos(a)*pose.radius,y=14+Math.sin(a)*pose.radius*.33;
      ctx.fillStyle=col;ctx.fillRect(Math.round(x),Math.round(y),2,2);
    }
    return true;
  }finally{ctx.restore()}
}
function r286CountArtistCell(now,still){
  return {x:368+(still?0:Math.floor(Math.max(0,Number(now)||0)/180)%4)*16,y:225,w:16,h:23};
}
function r286DrawCountArtist(now,still){
  const art=typeof lostSizzlerPixelAssets!=="undefined"?lostSizzlerPixelAssets.npcArtistR286:null;
  if(!art?.complete||art.naturalWidth!==512||art.naturalHeight!==512)return false;
  const cell=r286CountArtistCell(now,still);
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    ctx.drawImage(art,cell.x,cell.y,cell.w,cell.h,-20,-36,40,57.5);
    return true;
  }catch(_){return false}finally{ctx.restore()}
}
// The artist silhouette is enlarged around its original ground contact.
function r286CountCaptionAnchors(q,bounds,tile){
  const cy=q.y+tile/2,below=cy+53,above=cy-77;
  const top=Number(bounds?.y),bottom=top+Number(bounds?.h);
  const useAbove=Number.isFinite(bottom)&&below>bottom-3&&above-21>=top+3;
  return {name:{x:q.x,y:useAbove?above:below},health:{x:q.x,y:useAbove?cy+75:cy-47}};
}
function drawStalker(){
  const s=host.stalker;
  if(!s?.awake||!visibleTo(focus,s.x,s.y))return;
  const severe=dungeonRenderSevere();
  const still=severe||dungeonReducedMotion()||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich");
  const t=still?0:performance.now()/260;
  const pulse=.68+.32*Math.sin(t),hem=still?0:Math.sin(t*.85)*2,fold=still?0:Math.sin(t*.65+1)*1.5;
  const q=ws(s.x,s.y),cx=q.x+C.tile/2,cy=q.y+C.tile/2;
  const v=s.vulnerableMs>0||Boolean(s.v142WardBroken&&s.v142WardState!=="defeated");
  const col=v?P.purple:"#ff314f",drain=typeof r295CountDrainPose==="function"?r295CountDrainPose(s,performance.now(),still):null;
  ctx.save();ctx.translate(cx,cy+Math.sin(t*.55)*2);ctx.imageSmoothingEnabled=false;
  ctx.fillStyle="rgba(0,0,0,.28)";ctx.beginPath();ctx.ellipse(0,18,25,8,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="rgba(0,0,0,.48)";ctx.beginPath();ctx.ellipse(0,18,18,4,0,0,Math.PI*2);ctx.fill();ctx.translate(0,21);ctx.scale(1.4*(drain?.scale||1),1.4*(drain?.scale||1));ctx.translate(0,-21);ctx.shadowColor=col;ctx.shadowBlur=0;
  if(drain&&!severe)r295DrawCountDrain(ctx,drain,col,still);
  // Orbiting clock fragments reinforce Count Veyr's unnatural persistence.
  if(!severe){
    ctx.save();try{
      ctx.globalAlpha=.30+.12*pulse;ctx.strokeStyle=col;ctx.lineWidth=1.1;ctx.shadowBlur=0;ctx.translate(0,15);ctx.scale(1,.36);ctx.rotate(t*.12);
      // Etched clock-ring segments and elongated hour marks rather than squares.
      for(let n=0;n<12;n++){const a=n*Math.PI/6;ctx.beginPath();ctx.moveTo(Math.cos(a)*21,Math.sin(a)*21);ctx.lineTo(Math.cos(a)*(n%3===0?27:24),Math.sin(a)*(n%3===0?27:24));ctx.stroke()}
      for(let n=0;n<4;n++){ctx.beginPath();ctx.arc(0,0,25,n*Math.PI/2+.10,n*Math.PI/2+1.31);ctx.stroke()}
    }finally{ctx.restore()}
  }
  // High-collared cloak with split tails and armoured shoulders.
  ctx.fillStyle="#100d17";ctx.beginPath();ctx.moveTo(-18,17);ctx.lineTo(-15,-5);ctx.lineTo(-10,-15);ctx.lineTo(0,-9);ctx.lineTo(10,-15);ctx.lineTo(15,-5);ctx.lineTo(18,17+hem);ctx.lineTo(10,12+fold);ctx.lineTo(5,20-hem);ctx.lineTo(0,13);ctx.lineTo(-6,21+hem);ctx.lineTo(-11,12-fold);ctx.closePath();ctx.fill();ctx.strokeStyle=v?"#9651d5":"#783b53";ctx.lineWidth=2;ctx.stroke();
  for(const dir of [-1,1]){
    ctx.strokeStyle=v?"#66507a":"#55394b";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(dir*9,-4);ctx.quadraticCurveTo(dir*(13+fold),7,dir*8,17+dir*hem);ctx.stroke();
    ctx.strokeStyle=dir<0?"#8b687e":"#392c45";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(dir*13,-5);ctx.quadraticCurveTo(dir*(17+fold),6,dir*12,13+dir*hem);ctx.stroke();
  }
  const artistDrawn=r286DrawCountArtist(still?0:t*260,still);
  if(!artistDrawn){
  px(0,0,-20,-5,8,10,"#2b1324");px(0,0,12,-5,8,10,"#2b1324");px(0,0,-18,-7,6,4,col);px(0,0,12,-7,6,4,col);px(0,0,-12,-16,24,8,"#160a16");px(0,0,-9,-20,18,12,"#eee6ef");px(0,0,-7,-17,14,6,"#b8aebb");px(0,0,-6,-15,4,3,col);px(0,0,2,-15,4,3,col);px(0,0,-5,-14,2,1,"#fff");px(0,0,3,-14,2,1,"#fff");
  }
  // Crown and chest hourglass.
  ctx.save();if(artistDrawn)ctx.translate(0,6);
  ctx.fillStyle="#7e6432";ctx.beginPath();ctx.moveTo(-9,-21);ctx.lineTo(-7,-28);ctx.lineTo(-2,-23);ctx.lineTo(0,-30);ctx.lineTo(3,-23);ctx.lineTo(8,-28);ctx.lineTo(9,-21);ctx.closePath();ctx.fill();ctx.strokeStyle=P.gold;ctx.lineWidth=1;ctx.stroke();ctx.restore();// Place the timepiece beside the cloak, not across the artist's body.
  const emblemX=artistDrawn?20:0;
  ctx.save();ctx.translate(emblemX,artistDrawn?5:0);if(artistDrawn)ctx.scale(.62,.62);
  px(0,0,-5,-2,10,13,"#211226");ctx.strokeStyle=col;ctx.strokeRect(-5,-2,10,13);ctx.beginPath();ctx.moveTo(-3,0);ctx.lineTo(3,0);ctx.lineTo(-3,9);ctx.lineTo(3,9);ctx.closePath();ctx.stroke();px(0,0,-1,4,2,3,P.gold);ctx.restore();
  if(!severe){
    for(let n=0;n<8;n++){const a=t*.45+n*.91,r=23+n%3*2;ctx.globalAlpha=.22+.28*((n+Math.floor(t))%3)/2;px(0,0,Math.cos(a)*r,13+Math.sin(a*1.2)*7,1+n%2,1+n%2,n%2?col:"#d9c3f0")}
    ctx.globalAlpha=1;
  }
  if(v){ctx.save();try{ctx.globalAlpha=.45+.3*pulse;ctx.strokeStyle=P.purple;ctx.shadowColor=P.purple;ctx.shadowBlur=still?0:4;ctx.lineWidth=2;ctx.rotate(-t*.3);ctx.beginPath();ctx.ellipse(0,15,25,8,0,0,Math.PI*2);ctx.stroke()}finally{ctx.restore()}}ctx.restore();
  // Keep the name and transient health clear of the expanded artist silhouette.
  const anchors=r286CountCaptionAnchors(q,typeof view==="undefined"?null:view,C.tile);
  if(typeof r286ReserveMobileLabel==="function")r286ReserveMobileLabel({x:cx-36,y:cy-74,w:72,h:100});
  label(v?`${C.stalker.name.toUpperCase()} — VULNERABLE`:C.stalker.name.toUpperCase(),anchors.name,v?P.purple:P.red);
  if(v)drawTransientHealth(s,anchors.health,P.purple)
}
function drawPlayerResources(p,s,col,kind){if(kind==="remote"||!p||!(p.ammoFlashMs>0))return;ctx.save();ctx.font='bold 13px Consolas, "Courier New"';ctx.textAlign="center";ctx.fillStyle=P.gold;ctx.shadowColor="#000";ctx.shadowBlur=4;ctx.fillText(`AMMO ${Math.max(0,p.mana)}`,s.x+C.tile/2,s.y-30);ctx.restore()}
// Visual identity follows the existing firearm evolution and named variants.
// This renderer never modifies ammo, damage, tier, attack timing or inventory.
function r286WeaponPresentation(p,now){
  const w=p?.weapon||{},tier=Math.max(1,Math.min(6,Math.floor(Number(w.evolutionTier||p?.weaponEvolutionTier)||1))),raw=String(w.patternOverride||w.id||"pulse"),pattern=["pulse","spread","fire","shock","pierce","repeater"].includes(raw)?raw:"pulse";
  const meleeAge=now-Number(p?._meleeSwingAt||-Infinity),melee=meleeAge>=0&&meleeAge<Math.max(1,Number(p?._meleeSwingMs||260));
  const age=now-Number(p?._fireAnimAt||-Infinity),duration=Math.max(120,Number(p?._fireAnimMs||180)),firing=age>=0&&age<duration,frame=firing?Math.min(4,Math.floor(age/duration*5)):4;
  const gun=Boolean(!melee&&p?.firearmUnlocked&&p?.weapon&&(Number(p?.mana||0)>0||firing));
  return {gun,melee,firing,frame,tier,pattern,refinement:Math.max(0,Math.min(3,Math.floor(Number(w.refinement)||0))),accent:pattern==="fire"?"#e98d4c":pattern==="shock"?"#9bdcff":pattern==="pierce"?"#c4b8ef":pattern==="repeater"?"#d0bb91":tier>=6?"#e5c96e":tier>=4?"#cf86ab":"#83ced2"};
}
function r291MuzzleFx(reach,visual,still){
  if(!visual.firing||visual.frame>2)return false;
  const {pattern,accent,frame}=visual,x=reach+1,extent=[7,5,3][frame],spread=pattern==="spread"?1.5:pattern==="pierce"?.55:1;
  ctx.save();try{
    const inherited=ctx.globalAlpha;
    ctx.shadowBlur=0;ctx.globalCompositeOperation="source-over";
    if(still){
      ctx.fillStyle=accent;ctx.fillRect(x,-1,3,2);return true;
    }
    // Short, tile-relative muzzle signature. Never creates a gameplay projectile.
    const alpha=[.92,.66,.35][frame];
    ctx.globalAlpha=inherited*alpha;ctx.fillStyle=accent;
    if(pattern==="shock"){
      ctx.strokeStyle=accent;ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+2,-3);ctx.lineTo(x+4,2);ctx.lineTo(x+extent,0);ctx.stroke();
      ctx.beginPath();ctx.moveTo(x,-1);ctx.lineTo(x+3,-5+frame);ctx.moveTo(x,1);ctx.lineTo(x+3,5-frame);ctx.stroke();
    }else{
      const height=(pattern==="fire"?3.9:2.7)*spread*(1-frame*.19);
      ctx.beginPath();ctx.moveTo(x,-1.2);ctx.lineTo(x+extent*.40,-height);ctx.lineTo(x+extent,0);ctx.lineTo(x+extent*.40,height);ctx.lineTo(x,1.2);ctx.closePath();ctx.fill();
      if(pattern==="spread")for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(x,side*2);ctx.lineTo(x+extent*.75,side*(height+2));ctx.lineTo(x+extent*.42,side*2);ctx.closePath();ctx.fill()}
    }
    ctx.globalAlpha=inherited*alpha*.95;ctx.fillStyle="#fff0c7";ctx.fillRect(x,-.8,Math.max(1,extent*.46),1.6);
    if(frame===2&&pattern!=="shock"){ctx.globalAlpha=inherited*.18;ctx.fillStyle=pattern==="fire"?"#c38e60":"#968c80";ctx.beginPath();ctx.ellipse(x+extent+1,-1,2.5,1.5,0,0,Math.PI*2);ctx.fill()}
    return true;
  }finally{ctx.restore()}
}
function r286DrawFirearm(p,cx,cy,d,visual,still){
  const dx=Math.sign(Number(d?.x)||0),dy=Math.sign(Number(d?.y)||0),angle=Math.atan2(dy,dx||(!dy?1:0)),{tier,pattern,accent,refinement,frame,firing}=visual;
  const recoil=still?0:firing?[0,3,2,1,0][frame]:0,reach=pattern==="pierce"?17:pattern==="fire"?15:pattern==="repeater"?14:12+(tier>=3?2:0);
  ctx.save();try{
    ctx.translate(Math.round(cx),Math.round(cy));ctx.rotate(angle);ctx.scale(C.tile/42,C.tile/42);ctx.translate(5-recoil,0);ctx.shadowBlur=0;ctx.imageSmoothingEnabled=false;
    // Dark metal outline, raised receiver, grip, chamber and tier-specific fittings.
    ctx.fillStyle="#24262b";ctx.fillRect(-4,-4,reach+5,8);ctx.fillRect(-2,2,5,6);
    ctx.fillStyle="#68737c";ctx.fillRect(-2,-3,reach-1,6);
    ctx.fillStyle="#a5adb0";ctx.fillRect(-1,-3,reach-3,1);
    ctx.fillStyle="#353a42";ctx.fillRect(1,2,Math.max(4,reach-4),2);
    ctx.fillStyle="#49392b";ctx.fillRect(-1,3,3,4);
    ctx.fillStyle=accent;ctx.fillRect(2,-1,Math.max(3,reach-7),2);
    ctx.fillStyle="#d1d7d6";ctx.fillRect(reach-2,-2,3,4);
    if(pattern==="spread"){
      ctx.fillStyle="#343840";ctx.fillRect(5,-5,reach-4,2);ctx.fillRect(5,3,reach-4,2);ctx.fillStyle=accent;ctx.fillRect(reach-2,-5,2,2);ctx.fillRect(reach-2,3,2,2);
    }else if(pattern==="shock"){
      ctx.strokeStyle=accent;ctx.lineWidth=1;ctx.strokeRect(5,-4,6,8);ctx.strokeRect(7,-5,3,10);
    }else if(pattern==="fire"){
      ctx.fillStyle="#b58a54";ctx.fillRect(5,-4,7,1);ctx.fillRect(5,3,7,1);
    }else if(pattern==="pierce"){
      ctx.fillStyle="#bac4d0";ctx.fillRect(7,-2,reach-7,1);
    }else if(pattern==="repeater"){
      ctx.fillStyle="#8d8274";ctx.fillRect(3,4,4,4);
    }
    if(tier>=3){ctx.fillStyle="#b1b4ad";ctx.fillRect(0,-5,5,2)}
    for(let i=0;i<refinement;i++){ctx.fillStyle=accent;ctx.fillRect(1+i*2,-4,1,1)}
    r291MuzzleFx(reach,visual,still);
  }finally{ctx.restore()}
}
function r291MeleePresentation(p,now,still){
  const age=now-Number(p?._meleeSwingAt||-Infinity),duration=Math.max(1,Number(p?._meleeSwingMs||260));
  if(!(age>=0&&age<duration)||Number(p?.hitStunMs||0)>0)return null;
  const dir=p?._meleeSwingDir||p?.dir||{},dx=Number(dir.x)||0,dy=Number(dir.y)||0,base=Math.atan2(dy,dx||(!dy?1:0));
  const progress=age/duration,ease=1-Math.pow(1-progress,3);
  return {base,progress,angle:base+(still?.15:-1.02+ease*1.92),active:!still&&progress>=.12&&progress<=.84};
}
function r291DrawAuthoredMeleeSweep(p,cx,cy,now,still){
  const v=r291MeleePresentation(p,now,still);if(!v?.active)return false;
  const t=C.tile,r=t*.53,tail=Math.max(v.base-1.02,v.angle-.83),head=v.angle;
  if(head<=tail)return false;
  const strength=Math.sin(Math.PI*v.progress),col=p?._meleeSwingColour||p?.meleeWeapon?.colour||P.gold;
  ctx.save();try{
    ctx.shadowBlur=0;ctx.lineCap="round";ctx.globalCompositeOperation="source-over";
    const inherited=ctx.globalAlpha;
    for(const [width,alpha,colour,rad] of [[.10,.18,col,r],[.047,.64,col,r],[.023,.65,"#eee8d9",r+t*.012]]){
      ctx.globalAlpha=inherited*strength*alpha;ctx.strokeStyle=colour;ctx.lineWidth=Math.max(1,t*width);
      ctx.beginPath();ctx.arc(cx,cy,rad,tail,head);ctx.stroke();
    }
    return true;
  }finally{ctx.restore()}
}
function drawPlayerWeapon(p,cx,cy,d){
  const clock=performance.now(),still=(typeof dungeonReducedMotion==="function"&&dungeonReducedMotion())||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich"),visual=r286WeaponPresentation(p,clock);
  if(visual.gun){r286DrawFirearm(p,cx,cy,d,visual,still);return}
  const now=clock,swingMs=Math.max(1,Number(p?._meleeSwingMs||260)),age=now-Number(p?._meleeSwingAt||-Infinity),active=age>=0&&age<swingMs,dir=active&&p?._meleeSwingDir?p._meleeSwingDir:d,base=Math.atan2(Number(dir.y)||0,Number(dir.x)||(!(Number(dir.y)||0)?1:0)),progress=active?Math.max(0,Math.min(1,age/swingMs)):1,eased=1-Math.pow(1-progress,3),swing=active?(still?.15:-1.02+eased*1.92):-.08,angle=base+swing,bladeCol=p?._meleeSwingColour||p?.meleeWeapon?.colour||P.gold;
  const handX=cx+(dir.x||0)*6-(dir.y||0)*3,handY=cy+(dir.y||0)*6+(dir.x||0)*3;
  ctx.save();ctx.translate(handX,handY);
  if(active&&!still){
    ctx.save();ctx.globalAlpha=.18+.22*(1-progress);ctx.strokeStyle=bladeCol;ctx.shadowColor=bladeCol;ctx.shadowBlur=12;ctx.lineWidth=5;ctx.lineCap="round";ctx.beginPath();ctx.arc(0,0,23,base-1.02,angle,false);ctx.stroke();ctx.restore();
  }
  ctx.rotate(angle);ctx.shadowColor=bladeCol;ctx.shadowBlur=still?0:active?12:5;
  ctx.fillStyle="#4d2e1f";ctx.fillRect(-6,-2,8,4);
  ctx.fillStyle="#c99a42";ctx.fillRect(0,-6,3,12);ctx.fillStyle="#f0c85c";ctx.fillRect(1,-5,1,10);
  const grad=ctx.createLinearGradient(3,-4,24,4);grad.addColorStop(0,"#7e8795");grad.addColorStop(.35,"#f7fbff");grad.addColorStop(.72,bladeCol);grad.addColorStop(1,"#c8d2dd");ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(3,-4);ctx.lineTo(21,-3);ctx.lineTo(27,0);ctx.lineTo(21,3);ctx.lineTo(3,4);ctx.closePath();ctx.fill();
  ctx.strokeStyle="#eff8ff";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(5,-2);ctx.lineTo(22,-1);ctx.stroke();ctx.fillStyle=bladeCol;ctx.globalAlpha=.75;ctx.fillRect(4,2,16,1);ctx.restore();
}
const PLAYER_WALK_RENDER_SEQUENCE=Object.freeze([
  Object.freeze({column:1,x:-1,y:0,label:"left-plant"}),
  Object.freeze({column:1,x:-2,y:-1,label:"left-rise"}),
  Object.freeze({column:0,x:0,y:-2,label:"centre-cross-a"}),
  Object.freeze({column:2,x:1,y:-1,label:"right-plant"}),
  Object.freeze({column:2,x:2,y:0,label:"right-drive"}),
  Object.freeze({column:0,x:0,y:-1,label:"centre-cross-b"}),
  Object.freeze({column:1,x:-1,y:-2,label:"left-return"}),
  Object.freeze({column:0,x:0,y:0,label:"settle"})
]);
const PLAYER_MELEE_RENDER_SEQUENCE=Object.freeze([
  Object.freeze({column:0,x:0,y:0,label:"ready"}),
  Object.freeze({column:3,x:-1,y:-1,label:"wind-up"}),
  Object.freeze({column:3,x:-2,y:-2,label:"draw"}),
  Object.freeze({column:4,x:1,y:-2,label:"cut-a"}),
  Object.freeze({column:4,x:2,y:-1,label:"impact"}),
  Object.freeze({column:4,x:1,y:0,label:"follow-through"}),
  Object.freeze({column:3,x:0,y:-1,label:"recover-a"}),
  Object.freeze({column:0,x:0,y:0,label:"recover-b"})
]);
function playerAnimationPose(p,moving,now=performance.now()){
  const hurt=Number(p?.hitStunMs||0)>0;
  if(hurt){const frame=Math.floor(Math.max(0,Number(p.hitStunMs||0))/45)%4;return{state:"hurt",frame,column:5,x:[-1,1,-1,0][frame],y:[0,-1,0,0][frame]}}
  const swingMs=Math.max(1,Number(p?._meleeSwingMs||260)),swingAge=now-Number(p?._meleeSwingAt||-Infinity);
  if(swingAge>=0&&swingAge<swingMs){const progress=Math.max(0,Math.min(.999999,swingAge/swingMs)),frame=Math.min(PLAYER_MELEE_RENDER_SEQUENCE.length-1,Math.floor(progress*PLAYER_MELEE_RENDER_SEQUENCE.length));return{state:"melee",frame,...PLAYER_MELEE_RENDER_SEQUENCE[frame]}}
  const fireMs=Math.max(120,Number(p?._fireAnimMs||180)),fireAge=now-Number(p?._fireAnimAt||-Infinity);
  if(fireAge>=0&&fireAge<fireMs){const progress=Math.max(0,Math.min(.999999,fireAge/fireMs)),frame=Math.min(4,Math.floor(progress*5)),d=p?.dir||{x:1,y:0},recoil=[0,2,2,1,0][frame];return{state:"fire",frame,column:0,x:-Number(d.x||0)*recoil,y:-Number(d.y||0)*recoil-(frame===1?1:0)}}
  if(moving){const seed=String(p?.id||p?.name||"player").length%PLAYER_WALK_RENDER_SEQUENCE.length,frame=(Math.floor(now/76)+seed)%PLAYER_WALK_RENDER_SEQUENCE.length;return{state:"move",frame,...PLAYER_WALK_RENDER_SEQUENCE[frame]}}
  const frame=Math.floor(now/220)%6;return{state:"idle",frame,column:0,x:0,y:[0,0,-1,0,0,0][frame]}
}
const PUNY_PLAYER_MELEE_COLUMNS=Object.freeze([4,4,5,6,7,7,6,5]);
const PUNY_PLAYER_HURT_COLUMNS=Object.freeze([18,19,20,19]);
function punyPlayerCell(pose,d,now){
  const row=d?.y>0?0:d?.x>0?2:d?.y<0?4:6;
  if(pose?.state==="move")return{row,column:2+(Math.floor(now/125)%2)};
  if(pose?.state==="melee")return{row,column:PUNY_PLAYER_MELEE_COLUMNS[Math.max(0,Number(pose.frame)||0)%PUNY_PLAYER_MELEE_COLUMNS.length]};
  if(pose?.state==="hurt")return{row,column:PUNY_PLAYER_HURT_COLUMNS[Math.max(0,Number(pose.frame)||0)%PUNY_PLAYER_HURT_COLUMNS.length]};
  // FIRE keeps the body in the idle pair because the actual firearm is drawn
  // separately by Dungeon Carnage. This avoids displaying Puny's bow/staff art.
  return{row,column:Math.floor(now/240)%2}
}
function playerEquipmentPresentation(p){
  const armour=Math.max(0,Math.min(12,Number(p?.armor)||0)),rawArmour=Number(p?.armor),valid=Number.isFinite(rawArmour),reinforced=valid&&rawArmour>12,tier=!valid?0:armour>=10?4:armour>=7?3:armour>=4?2:armour>0?1:0;
  const sigil=Boolean(p?.sigilReveal||p?.sigilWard||p?.sigilBind||p?.sigilBanish);
  const relics=Array.isArray(p?.relics)?p.relics.length:0;
  return{armour:valid?armour:0,tier,sigil,relics,reinforced}
}
function drawPlayerEquipmentOverlay(p,cx,cy,d){
  const gear=playerEquipmentPresentation(p);if(!gear.tier&&!gear.sigil&&!gear.relics)return;
  const metal=gear.tier>=3?"#9aa3ad":gear.tier===2?"#77818b":"#606a73",edge=gear.tier>=4?P.cyan:"#c7ced4",facingX=Math.sign(Number(d?.x)||0);
  ctx.save();ctx.imageSmoothingEnabled=false;
  // R71 equipment presentation: preserve the CCG sprite silhouette. Equipment
  // adds fitted pixel accents only; higher tiers add detail, never body bulk.
  if(gear.tier>=1){
    ctx.fillStyle=metal;
    ctx.fillRect(cx-10,cy-3,2,4);ctx.fillRect(cx+8,cy-3,2,4);
    ctx.fillStyle=edge;ctx.fillRect(cx-10,cy-3,2,1);ctx.fillRect(cx+8,cy-3,2,1);
    ctx.fillStyle="#3d444b";ctx.fillRect(cx-4,cy+4,8,1)
  }
  if(gear.tier>=2){
    ctx.fillStyle=metal;ctx.fillRect(cx-4,cy-2,8,2);
    ctx.fillStyle=edge;ctx.fillRect(cx-3,cy-2,6,1);
    ctx.fillStyle="#303840";ctx.fillRect(cx-1,cy,2,2)
  }
  if(gear.tier>=3){
    ctx.fillStyle=metal;ctx.fillRect(cx-4,cy-12,8,2);
    ctx.fillRect(cx-8,cy-6,3,2);ctx.fillRect(cx+5,cy-6,3,2);
    ctx.fillStyle="#252c32";ctx.fillRect(cx-2,cy-11,4,1);
    ctx.fillStyle=edge;ctx.fillRect(cx-2,cy-12,4,1);
    ctx.fillStyle=metal;ctx.fillRect(cx-7,cy+10,4,2);ctx.fillRect(cx+3,cy+10,4,2)
  }
  if(gear.tier>=4){
    ctx.fillStyle=P.cyan;ctx.globalAlpha=.78;
    ctx.fillRect(cx-3,cy+1,1,2);ctx.fillRect(cx+2,cy+1,1,2);
    if(facingX)ctx.fillRect(cx+(facingX>0?8:-9),cy-2,1,2);
    if(gear.reinforced){ctx.fillStyle=P.gold;ctx.fillRect(cx-4,cy-2,1,2);ctx.fillRect(cx+3,cy-2,1,2)}
    ctx.globalAlpha=1
  }
  if(gear.sigil){
    ctx.fillStyle=P.purple;ctx.globalAlpha=.9;
    ctx.fillRect(cx+4,cy+4,2,2);ctx.fillRect(cx+5,cy+3,1,4);
    ctx.globalAlpha=1
  }
  if(gear.relics){
    ctx.fillStyle=P.gold;ctx.globalAlpha=.82;
    ctx.fillRect(cx-7,cy+5,2,2);
    if(gear.relics>1)ctx.fillRect(cx-8,cy+4,1,1);
    if(gear.relics>2)ctx.fillRect(cx-6,cy+7,1,1);
    ctx.globalAlpha=1
  }
  ctx.restore()
}
// Keep existing combat timestamps and sprite columns; reduce only cosmetic
// offsets and frame cycling when motion or rendering quality is constrained.
function r286PlayerPresentationPose(p,moving,now,still){
  const pose=playerAnimationPose(p,moving,now);
  if(!still)return pose;
  const fixed=pose.state==="melee"?{...PLAYER_MELEE_RENDER_SEQUENCE[4],frame:4}:pose.state==="hurt"?{column:5,frame:1}:pose.state==="move"?{column:1,frame:0}:{column:0,frame:0};
  return {...pose,...fixed,x:0,y:0};
}
function r291CarriedTorchOrigin(cx,cy,d,tile){
 const dx=Math.sign(Number(d?.x)||0),dy=Math.sign(Number(d?.y)||0),scale=tile/42;
 const x=Math.round(cx+(-dy*12-dx*5)*scale),y=Math.round(cy+(dx*12-dy*5)*scale);
 return {x,y,flameX:x,flameY:y-7*scale,scale};
}
function r291TorchSeed(p){
 const id=String(p?.id??"player");let hash=2166136261;
 for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619);
 return hash>>>0;
}
function r286DrawCarriedTorch(p,cx,cy,d,now,still){
  if(!(p?.torchMs>0))return false;
  const origin=r291CarriedTorchOrigin(cx,cy,d,C.tile),tx=origin.x,ty=origin.y;
  ctx.save();try{
    ctx.translate(tx,ty);ctx.scale(origin.scale,origin.scale);
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    ctx.fillStyle="#39291c";ctx.fillRect(-2,-1,4,13);
    ctx.fillStyle="#956738";ctx.fillRect(-1,0,2,11);
    ctx.fillStyle="#c9a16a";ctx.fillRect(-2,-2,4,3);
    const frame=r248WebHazardFrame(true,still?0:now,0,still);
    if(!r248WebDrawHazardArt(frame,0,-7,17)){
      const sway=still?0:Math.round(Math.sin(now/95));
      ctx.fillStyle="#bc4827";ctx.beginPath();ctx.moveTo(-4,-2);ctx.quadraticCurveTo(-6,-8,sway,-15);ctx.quadraticCurveTo(6,-8,4,-2);ctx.closePath();ctx.fill();
      ctx.fillStyle="#ffd36a";ctx.fillRect(-1,-9,3,7);
    }
    return true;
  }finally{ctx.restore()}
}
function drawPlayer(p,kind="p1"){
  const now=performance.now(),s=ws(p.rx,p.ry),col=kind==="p2"?P.green:kind==="remote"?P.cyan:P.gold,moving=Math.abs((p.x??p.rx)-p.rx)+Math.abs((p.y??p.ry)-p.ry)>.025,reduced=typeof dungeonReducedMotion==="function"&&dungeonReducedMotion(),still=reduced||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich");
  let pose=r286PlayerPresentationPose(p,moving,now,still);
  // Adaptive quality used to freeze the gait along with cosmetic motion.
  // Preserve two contrasting planted-foot frames (no extra bob/torch animation)
  // in compact/lean quality; explicit reduced-motion preference still wins.
  const compactWalk=!reduced&&still&&pose.state==="move";
  if(compactWalk){const frame=Math.floor(now/125)%2?4:0;pose={...pose,...PLAYER_WALK_RENDER_SEQUENCE[frame],frame,x:0,y:0}}
  const actorStill=still&&!compactWalk,phase=now/105+(String(p.id||kind).length%7),step=compactWalk?(pose.frame===4?2:-2):moving&&!still?Math.sin(phase)*3:0,bob=Number(pose.y||0),cx=s.x+C.tile/2+Number(pose.x||0),cy=s.y+C.tile/2+bob,d=p.dir||{x:1,y:0};ctx.save();ctx.imageSmoothingEnabled=false;
  r291ActorContact(s,C.tile);if(p.r315SmokeMs>0){ctx.save();ctx.fillStyle="rgba(163,169,174,.24)";for(const [x,y,r] of [[-.28,.12,.23],[.23,.16,.25],[0,-.13,.29]]){ctx.beginPath();ctx.arc(cx+x*C.tile,cy+y*C.tile,r*C.tile,0,Math.PI*2);ctx.fill()}ctx.restore()}ctx.shadowColor=col;ctx.shadowBlur=p.torchMs>0?13:6;
  // Whole-actor artwork: one prepared, bounded-cache sprite draw. Preserve
  // an explicitly owner-selected legacy sheet and other arcade game modes.
  const playerArt=window.CCGDungeonPlayerFrameArt,customSheet=Boolean(window.CCG_ASSET_OVERRIDES?.images?.visuals?.playerSheet);
  const specialPlayerMode=String(window.CCGLostSizzlerSpecialModes?.active?.type||document.body?.dataset?.specialMode||"");
  const weaponVisual=r286WeaponPresentation(p,now);
  const prepared=(!customSheet&&!specialPlayerMode)?playerArt?.draw?.(ctx,p,{cx,cy,tile:C.tile,pose,visual:weaponVisual,now,still:actorStill,freezeFlame:compactWalk}):null;
  if(prepared){
    if(pose.state==="melee")r291DrawAuthoredMeleeSweep(p,cx,cy,now,still);
    if(pose.state==="fire"&&prepared.muzzle&&weaponVisual.firing){
      ctx.save();try{
        ctx.translate(prepared.muzzle.x,prepared.muzzle.y);ctx.rotate(prepared.muzzle.angle);ctx.scale(C.tile/42,C.tile/42);
        r291MuzzleFx(-1,weaponVisual,still);
      }finally{ctx.restore()}
    }
  }else{
    // Legacy path only if new art is unavailable, explicit replacement sheet
    // is selected, or another arcade mode is active. No overlay on new art.
    playerArt?.forget?.(p);
  const replacement=lostSizzlerPixelAssets.playerReplacement,punyReady=replacement?.complete&&replacement.naturalWidth>=768&&replacement.naturalHeight>=256,sheet=punyReady?replacement:lostSizzlerPixelAssets.explorer,swingActive=pose.state==="melee",hurt=pose.state==="hurt";
  if(punyReady){const cell=punyPlayerCell(pose,d,actorStill?0:now);ctx.drawImage(sheet,cell.column*32,cell.row*32,32,32,Math.round(s.x+Number(pose.x||0)),Math.round(s.y+bob),C.tile,C.tile);if(!hurt&&!swingActive)drawPlayerWeapon(p,cx,cy,d);}else if(sheet?.complete&&sheet.naturalWidth>=192){const row=d.y>0?0:d.x>0?1:d.y<0?2:3,column=Math.max(0,Math.min(5,Number(pose.column)||0));ctx.drawImage(sheet,column*32,row*32,32,32,Math.round(s.x+Number(pose.x||0)),Math.round(s.y+bob),C.tile,C.tile);if(!hurt&&!swingActive)drawPlayerWeapon(p,cx,cy,d);}else{
    // Fallback uses the same eight-stage movement/attack offsets as the sheet.
    px(cx,cy,-8,-15,16,3,"#21182a");px(cx,cy,-7,-12,14,7,"#c49372");px(cx,cy,-6,-13,12,3,"#392641");px(cx,cy,-5,-9,2,2,"#1a111b");px(cx,cy,3,-9,2,2,"#1a111b");
    px(cx,cy,-11,-6-step*.25,4,15,"#32233d");px(cx,cy,7,-6+step*.25,4,15,"#32233d");px(cx,cy,-9,-6,18,17,"#56366e");px(cx,cy,-8,-5,4,13,"#79509b");px(cx,cy,4,-5,4,13,"#79509b");
    px(cx,cy,-12,-4-step*.25,4,7,"#a5863d");px(cx,cy,8,-4+step*.25,4,7,"#a5863d");px(cx,cy,-8+step,10,6,7,"#25202b");px(cx,cy,2-step,10,6,7,"#25202b");px(cx,cy,-9+step,15,7,3,"#111015");px(cx,cy,2-step,15,7,3,"#111015");px(cx,cy,-5,-2,10,8,"#17101e");ctx.strokeStyle=col;ctx.lineWidth=1;ctx.strokeRect(cx-5,cy-2,10,8);ctx.fillStyle=col;ctx.font='bold 6px "Courier New"';ctx.textAlign="center";ctx.fillText("CCG",cx,cy+4);drawPlayerWeapon(p,cx,cy,d);
  }
  if(swingActive&&!hurt&&(punyReady||sheet?.complete&&sheet.naturalWidth>=192))r291DrawAuthoredMeleeSweep(p,cx,cy,now,still);
  drawPlayerEquipmentOverlay(p,cx,cy,d,{step,still,pose:pose.state});
  r286DrawCarriedTorch(p,cx,cy,d,now,still);
  }
  if(pose.state==="hurt"){ctx.fillStyle=P.cyan;ctx.fillRect(cx-12,cy-19,4,3);ctx.fillRect(cx+8,cy-18,4,3)}ctx.restore();if(kind==="remote")label(p.name,{x:s.x,y:s.y-2},col);drawTransientHealth(p,s,col);drawPlayerResources(p,s,col,kind)
}
// R208: reuse the existing licensed, owner-selectable R118 torch frames.
function drawDungeonWallTorchR208(s,h,now,animateFx,severe){
  // Preserve original artist silhouettes on slower devices; only animation is reduced.
  if(severe)animateFx=false;
  const frames=lostSizzlerPixelAssets.torchSconceFrames;
  if(!frames||frames.length!==4||!frames.every(image=>image?.complete&&image.naturalWidth>0&&image.naturalHeight>0))return false;
  const phase=(h>>>0)%4,frame=frames[animateFx?(Math.floor(Math.max(0,now)/120)+phase)%4:phase];
  const size=C.tile,fit=dungeonAssetFitRect(frame,s.x+size*.24,s.y-size*.20,size*.52,size*.88,true);
  if(!fit)return false;
  try{ctx.drawImage(frame,fit.x,fit.y,fit.w,fit.h);return true}catch(_){return false}
}
// R375: static inlaid emerald healing tile, rendered in every quality tier.
function drawSanctuaryPads(){
  for(const pad of world.sanctuaryPads||[]){
    if(!tileInRenderView(pad.x,pad.y,1)||!visibleTo(focus,pad.x,pad.y))continue;
    const s=ws(pad.x,pad.y),t=C.tile,unit=t/16;
    ctx.save();try{
      ctx.fillStyle="#17352d";ctx.fillRect(s.x+unit,s.y+unit,t-2*unit,t-2*unit);
      ctx.fillStyle="#53745a";ctx.fillRect(s.x+2*unit,s.y+2*unit,t-4*unit,t-4*unit);
      ctx.fillStyle="#183f30";ctx.fillRect(s.x+3*unit,s.y+3*unit,t-6*unit,t-6*unit);
      ctx.fillStyle="#81dca0";ctx.fillRect(s.x+7*unit,s.y+4*unit,2*unit,8*unit);ctx.fillRect(s.x+4*unit,s.y+7*unit,8*unit,2*unit);
      ctx.fillStyle="#d1f5ba";ctx.fillRect(s.x+7*unit,s.y+4*unit,unit,8*unit);
      ctx.fillStyle="#a7b88a";for(const [x,y] of [[2,2],[13,2],[2,13],[13,13]])ctx.fillRect(s.x+x*unit,s.y+y*unit,unit,unit);
    }finally{ctx.restore()}
  }
}
function drawWallLights(){return drawDungeonWallLightsR208()}
// Stable canonical owner: later V135 and V141 atlas wrappers must delegate here.
function drawDungeonWallLightsR208(){
  const quality=dungeonRenderQuality(),richFx=quality==="rich",animateFx=richFx&&!dungeonReducedMotion(),severe=quality==="severe",now=performance.now();
  for(const l of world.wallLights||[]){
    if(!tileInRenderView(l.x,l.y,4))continue;
    if(!visibleTo(focus,l.x,l.y)&&md(focus,l)>12)continue;
    const s=ws(l.x,l.y),phase=animateFx?now/90+l.x*2.7+l.y:(l.x*2.7+l.y),f=animateFx?4+Math.sin(phase)*1.25:4,cx=s.x+C.tile/2;
    ctx.save();ctx.imageSmoothingEnabled=false;
    // A static soot-darkened stone niche and warm mortar glint add depth.
    // Both are fixed pixels so reduced-motion players retain the same detail.
    const niche=C.tile;
    ctx.fillStyle="rgba(18,10,14,.33)";ctx.fillRect(cx-niche*.26,s.y+niche*.12,niche*.52,niche*.41);
    ctx.fillStyle="rgba(146,79,42,.24)";ctx.fillRect(cx-niche*.19,s.y+niche*.17,niche*.38,Math.max(1,Math.round(niche*.07)));
    const lightHash=tileHash(l.x,l.y,0),lightRoom=world.rooms?.[W.roomAt(world,l.x,l.y)];
    const lantern=(lightHash>>>0)%3===0&&["IRON_KEEP","MOSS_CRYPT","BLOOD_CITADEL","SPIDER_NEST","ZZAP_LIBRARY"].includes(lightRoom?.theme);
    const lanternDrawn=lantern&&r269DrawDecorLight(s,lightHash,now,animateFx,richFx,true,true);
    const torchDrawn=!lanternDrawn&&drawDungeonWallTorchR208(s,lightHash,now,animateFx,severe);
    // A licensed ornate candle is preferable to a geometric flame if torch art is unavailable.
    const candleDrawn=!lanternDrawn&&!torchDrawn&&r269DrawDecorLight(s,lightHash,now,animateFx,richFx,false,true);
    if(!lanternDrawn&&!torchDrawn&&!candleDrawn){
    ctx.fillStyle="#241712";ctx.fillRect(cx-7,s.y+13,14,4);ctx.fillRect(cx-3,s.y+10,6,17);
    ctx.fillStyle="#8b6031";ctx.fillRect(cx-5,s.y+14,10,2);ctx.fillRect(cx-2,s.y+11,4,14);
    ctx.fillStyle="#d2a35a";ctx.fillRect(cx-1,s.y+12,2,10);
    ctx.shadowColor=P.orange;ctx.shadowBlur=richFx?18:severe?0:7;
    ctx.fillStyle="#d54b27";ctx.beginPath();ctx.moveTo(cx,s.y+12);ctx.quadraticCurveTo(cx-f,s.y+3,cx,s.y-8);ctx.quadraticCurveTo(cx+f,s.y+3,cx,s.y+12);ctx.fill();
    ctx.fillStyle=P.orange;ctx.beginPath();ctx.moveTo(cx-3,s.y+10);ctx.quadraticCurveTo(cx-2,s.y+3,cx,s.y-4);ctx.quadraticCurveTo(cx+3,s.y+3,cx+3,s.y+10);ctx.fill();
    ctx.fillStyle=P.gold;ctx.fillRect(cx-1,s.y+1,2,6);
    }
    ctx.shadowBlur=0;
    if(torchDrawn&&richFx)r290FixtureGlow(cx,s.y+C.tile*.11,C.tile,phase,animateFx,.52,r291FlamePulse(now,lightHash,animateFx));
    if(!lanternDrawn&&!candleDrawn&&animateFx)for(let n=0;n<3;n++){const e=r291WallEmber(now,lightHash,n,C.tile);ctx.globalAlpha=e.alpha;ctx.fillStyle=n%2?P.gold:P.orange;ctx.fillRect(Math.round(cx+e.x),Math.round(s.y+e.y),e.size,e.size)}
    ctx.restore();
  }
}
function dungeonAssetFitRect(image,x,y,width,height,alignBottom=false){
  const sw=Number(image?.naturalWidth),sh=Number(image?.naturalHeight);
  if(!(sw>0&&sh>0&&width>0&&height>0))return null;
  const scale=Math.min(width/sw,height/sh),w=Math.max(1,Math.round(sw*scale)),h=Math.max(1,Math.round(sh*scale));
  return {x:Math.round(x+(width-w)/2),y:Math.round(y+(alignBottom?height-h:(height-h)/2)),w,h};
}
// R204 original transparent, tile-sized props. Geometry remains entirely in
// the existing world/host owners. Never add furniture from the art renderer.
function drawDungeonPremiumFurniture(d,q,h){
  if(Number(run?.floor||1)!==1||dungeonRenderSevere())return false;
  const room=world.rooms?.[W.roomAt(world,d.x,d.y)];
  if(room&&(room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall))return false;
  const art=lostSizzlerPixelAssets.premiumThresholdFurniture;
  if(!art?.complete||art.naturalWidth!==420||art.naturalHeight!==42)return false;
  let cell=-1;
  switch(d.type){
    case "crate":cell=(h>>>0)%2;break;
    case "barrel":cell=2+(h>>>0)%2;break;
    case "bookcase":cell=4;break;
    case "shelf":cell=5;break;
    case "table":cell=6;break;
    case "desk":case "readingDesk":cell=7;break;
    case "bench":cell=8;break;
    case "roundChair":cell=9;break;
    default:return false;
  }
  try{ctx.drawImage(art,cell*42,0,42,42,Math.round(q.x),Math.round(q.y),C.tile,C.tile);return true}
  catch(_){return false}
}
// R208: render existing world landmarks, never add or move a collision object.
const dungeonLandmarkCellsR208=Object.freeze({obelisk:0,statue:1,pedestal:2,reactor:3,coil:4,arch:5,shield:6,pool:7});
function drawDungeonLandmarkR208(d,q){
  if(dungeonRenderSevere()||!Object.hasOwn(dungeonLandmarkCellsR208,d.type))return false;
  const room=world.rooms?.[W.roomAt(world,d.x,d.y)];
  if(room&&(room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall))return false;
  const art=lostSizzlerPixelAssets.premiumLandmarksR208;
  if(!art?.complete||art.naturalWidth!==336||art.naturalHeight!==42)return false;
  try{ctx.drawImage(art,dungeonLandmarkCellsR208[d.type]*42,0,42,42,Math.round(q.x),Math.round(q.y),C.tile,C.tile);return true}catch(_){return false}
}
// R210: existing furniture only; campaign material adaptations of original R204 art.
let r210FurnitureRasterSource=null,r210FurnitureRaster=null;
function rasterDungeonBiomeFurnitureR210(art){
  if(r210FurnitureRasterSource===art)return r210FurnitureRaster;
  if(r210FurnitureRaster){r210FurnitureRaster.width=0;r210FurnitureRaster.height=0}
  r210FurnitureRasterSource=art;r210FurnitureRaster=null;
  try{
    const atlas=document.createElement("canvas");atlas.width=420;atlas.height=588;
    const g=atlas.getContext("2d");if(!g)return null;
    g.imageSmoothingEnabled=false;g.drawImage(art,0,0,420,588);r210FurnitureRaster=atlas;
  }catch(_){}
  return r210FurnitureRaster
}
function drawDungeonBiomeFurnitureR210(d,q,h){
  const floor=Number(run?.floor||1);
  if(!Number.isInteger(floor)||floor<2||floor>15||dungeonRenderSevere())return false;
  let cell=-1;
  switch(d.type){
    case "crate":cell=(h>>>0)%2;break;
    case "barrel":cell=2+(h>>>0)%2;break;
    case "bookcase":cell=4;break;
    case "shelf":cell=5;break;
    case "table":cell=6;break;
    case "desk":case "readingDesk":cell=7;break;
    case "bench":cell=8;break;
    case "roundChair":cell=9;break;
    default:return false;
  }
  const room=world.rooms?.[W.roomAt(world,d.x,d.y)];
  if(room&&(room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall))return false;
  const art=lostSizzlerPixelAssets.premiumBiomeFurnitureR210;
  if(!art?.complete||art.naturalWidth!==420||art.naturalHeight!==588)return false;
  const atlas=rasterDungeonBiomeFurnitureR210(art);if(!atlas)return false;
  try{ctx.drawImage(atlas,cell*42,(floor-2)*42,42,42,Math.round(q.x),Math.round(q.y),C.tile,C.tile);return true}catch(_){return false}
}
// R241: larger artist-created monuments where the visible room can accommodate them.
function r290ArchitectureFootprint(d,dx,dy,room){
  const x=d.x+dx,y=d.y+dy;
  // R346: architectural scale depends only on authored room geometry.
  // Fog, camera position, doors and destructible neighbours cannot resize it.
  return room>=0&&world.map?.[y]?.[x]===0&&W.roomAt(world,x,y)===room;
}
function r290DrawStonePlinth(q,t,large,kind){
  const cx=q.x+t*.5,base=q.y+t-2,w=t*(large?.43:.33),depth=t*.12;
  const pillar=kind==="pillar",palette=pillar?["#302a2b","#514740","#73665a","#a39581","#252329"]:["#292d32","#42484d","#626a6e","#899396","#22262c"];
  ctx.save();try{
    ctx.shadowBlur=0;
    ctx.fillStyle="rgba(11,8,12,.38)";ctx.beginPath();ctx.ellipse(cx,base-t*.025,w+t*.05,depth,0,0,Math.PI*2);ctx.fill();
    // Three stepped courses, with bevelled shoulders and masonry seams. Keep
    // the stone within the original footprint; the artist column sits above it.
    const courses=[[1,.00,.075],[.88,.065,.075],[.71,.13,.08]];
    for(const [scale,lift,height] of courses){
      const half=w*scale,left=Math.round(cx-half),right=Math.round(cx+half),top=Math.round(base-t*(lift+height)),bottom=Math.round(base-t*lift),lip=Math.max(1,Math.round(t*.026)),width=right-left;
      ctx.fillStyle=palette[0];ctx.fillRect(left,top,width,Math.max(1,bottom-top));
      ctx.fillStyle=palette[1];ctx.fillRect(left+lip,top,width-lip*2,Math.max(1,bottom-top-lip));
      ctx.fillStyle=palette[3];ctx.fillRect(left+lip,top,Math.max(1,width-lip*2),lip);
      ctx.fillStyle=palette[4];ctx.fillRect(left,bottom-lip,width,lip);
      ctx.fillStyle=palette[2];ctx.fillRect(left,top+lip,lip,Math.max(1,bottom-top-lip));
      if(width>=16&&bottom-top>=3){
        const seam=Math.round(left+width*(scale===1?.32:.65));
        ctx.fillStyle=palette[0];ctx.fillRect(seam,top+lip,1,Math.max(1,bottom-top-lip*2));
      }
    }
  }finally{ctx.restore()}
}
// R239: preserve original artist column proportions and its one-tile footprint.
function r241MonumentRect(q,t,large){
  const size=Math.max(1,Math.round(t*(large?1.55:.94)));
  return {x:Math.round(q.x+(t-size)/2),y:Math.round(q.y+t-2-size),w:size,h:size};
}
function drawR241Monument(d,q,h,art=lostSizzlerPixelAssets.enemyCreatureAtlas){
  if(d.type!=="statue")return false;
  const room=W.roomAt(world,d.x,d.y),theme=world.rooms?.[room]?.theme;
  // Existing saves keep every blocker; surplus statues become shield
  // memorials rather than repeating the same human-shaped monument.
  const first=(world.decor||[]).find(o=>o.type==="statue"&&W.roomAt(world,o.x,o.y)===room);
  let large=room>=0&&(!first||first===d);
  for(let dy=-1;dy<=0&&large;dy++)for(let dx=-1;dx<=1;dx++){
    if(dx===0&&dy===0)continue;
    if(!r290ArchitectureFootprint(d,dx,dy,room)){large=false;break}
  }
  const rect=r241MonumentRect(q,C.tile,large),sentinel=!first||first===d;
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;r290DrawStonePlinth(q,C.tile,large,"statue");
    // Carved knight or crypt guardian from the existing creature art.
    if(sentinel&&art?.complete&&art.naturalWidth===320&&art.naturalHeight===320){
      ctx.save();try{ctx.filter="grayscale(1) sepia(.18) contrast(.84) brightness(.86)";
        const row=theme==="MOSS_CRYPT"||theme==="HIGH_SCORE_CRYPT"?1:2;
        ctx.drawImage(art,1,row*64+1,62,62,rect.x,rect.y,rect.w,rect.h);return true;
      }catch(_){}finally{ctx.restore()}
    }
    // Stone shield relief: remains a visible, solid architectural marker,
    // even when the artist sheet cannot decode or the room has extra statues.
    const t=C.tile,cx=q.x+t*.5,top=q.y+t*.12,w=t*.29,base=q.y+t*.74;
    ctx.fillStyle="#3e454a";ctx.beginPath();ctx.moveTo(cx-w,top);ctx.lineTo(cx+w,top);ctx.lineTo(cx+w*.82,base-t*.13);ctx.lineTo(cx,base);ctx.lineTo(cx-w*.82,base-t*.13);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#8b9291";ctx.lineWidth=Math.max(1,t*.045);ctx.stroke();
    ctx.fillStyle="#929997";ctx.fillRect(cx-t*.025,top+t*.09,t*.05,t*.34);ctx.fillRect(cx-t*.12,top+t*.19,t*.24,t*.05);
    return true;
  }finally{ctx.restore()}
}
// R239: preserve original artist column proportions and its one-tile footprint.
function r239PillarRect(q,t,tall){
  const width=Math.max(1,Math.round(t*(tall?.84:.39))),height=Math.max(1,Math.round(width*35/16));
  return {x:Math.round(q.x+(t-width)/2),y:Math.round(q.y+t-3-height),w:width,h:height};
}
function drawR239Pillar(d,q,art){
  if(d.type!=="pillar")return false;
  const t=C.tile,tall=true,rect=r239PillarRect(q,t,tall);
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    r290DrawStonePlinth(q,t,tall,"pillar");
    if(art?.complete&&art.naturalWidth===16&&art.naturalHeight===48){
      try{ctx.drawImage(art,0,4,16,35,rect.x,rect.y,rect.w,rect.h);return true}catch(_){}
    }
    // Matching full-height stone fallback while the artwork is unavailable.
    const {x,y,w,h}=rect;
    const part=(colour,dx,dy,dw,dh)=>{ctx.fillStyle=colour;ctx.fillRect(Math.round(x+w*dx),Math.round(y+h*dy),Math.max(1,Math.round(w*dw)),Math.max(1,Math.round(h*dh)))};
    part("#252329",.10,.06,.80,.92);part("#514740",.19,.10,.62,.80);
    part("#73665a",.22,.12,.18,.76);part("#302a2b",.62,.12,.18,.76);
    for(const at of [.28,.48,.68,.84]){part("#302a2b",.16,at,.68,.025);part("#a39581",.20,at+.025,.60,.012)}
    for(const at of [0,.86]){part("#302a2b",0,at,1,.14);part("#73665a",.04,at+.02,.92,.09);part("#a39581",.06,at+.02,.88,.025)}
    return true;
  }finally{ctx.restore()}
}
// Authentic DawnLike intact ceramic/barrel sprites and persistent non-solid wreckage.
function r286SceneryArtKey(d,h){
  if(!d||(d.type!=="pot"&&!d.v286SceneryOnly))return null;
  if(d.type==="pot")return d.destroyed?((h>>>0)%2?"shards-a":"shards-b"):((h>>>0)%2?"pot":"ornate-pot");
  if(d.type==="barrel")return d.destroyed?"broken-barrel":"closed-barrel";
  if(d.type==="crate")return d.destroyed?"crate-wreckage":"crate-original";
  return null;
}
// R293: collapsed boards from the already licensed original crate rectangle.
// Render on the original debris cell only; collision/loot remain authoritative.
function r293DrawCrateBoards(q,h,sheet){
  if(!sheet?.complete||sheet.naturalWidth!==512||sheet.naturalHeight!==512)return false;
  const t=C.tile,cx=q.x+t*.5,cy=q.y+t*.79,flip=(h>>>0)%2?-1:1,variant=((h>>>0)>>>1)%3;
  const panels=[
    [-.17,-.10,.52,.19,-.20,2,7,12,5],
    [.18,-.04,.40,.15,.32,2,13,12,5],
    [-.22,.08,.34,.13,.18,1,18,11,5],
    [.10,-.25,.28,.14,-.62,3,3,10,5]
  ];
  ctx.save();try{
    ctx.beginPath();ctx.rect(q.x,q.y,t,t);ctx.clip();ctx.shadowBlur=0;ctx.imageSmoothingEnabled=false;
    for(const [dx,dy,dw,dh,angle,sx,sy,sw,sh] of panels){
      const x=cx+flip*t*(dx+(variant-1)*.018),y=cy+t*dy,w=Math.max(2,Math.round(t*dw)),height=Math.max(2,Math.round(t*dh));
      ctx.save();try{
        ctx.translate(Math.round(x),Math.round(y));ctx.rotate(flip*(angle+(variant-1)*.045));
        ctx.fillStyle="rgba(8,6,9,.35)";ctx.fillRect(-w/2+1,-height/2+2,w,height);
        ctx.drawImage(sheet,288+sx,408+sy,sw,sh,-w/2,-height/2,w,height);
        ctx.fillStyle="rgba(199,159,103,.50)";ctx.fillRect(-w/2,-height/2,w,Math.max(1,Math.round(t*.024)));
        ctx.fillStyle="#343137";ctx.fillRect(-w/2+1,-height/2+1,1,1);
        ctx.fillRect(w/2-2,-height/2+1,1,1);
      }finally{ctx.restore()}
    }
    // Stable chips scattered around the collapsed boards.
    for(let n=0;n<5;n++){
      const u=((h>>>0)+n*43)%89/89,x=cx+flip*t*(u-.5)*.71,y=cy+t*(.13+(n%2)*.045);
      ctx.fillStyle=n%2?"#9b774f":"#55402f";ctx.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(t*.055)),Math.max(1,Math.round(t*.025)));
    }
    return true;
  }catch(_){return false}finally{ctx.restore()}
}
function drawR286SceneryArt(d,q,h,assets=lostSizzlerPixelAssets.sceneryR286){
  const key=r286SceneryArtKey(d,h);if(!key)return false;
  const art=assets?.[key],t=C.tile,size=Math.max(1,Math.round(t*(d.destroyed?(d.type==="barrel"?.84:.80):.92)));
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    if(d.destroyed){
      // Preserve the artist fragments at near-full opacity over a low contact shadow.
      // No tall silhouette or collision state is restored by this debris pass.
      ctx.fillStyle="rgba(9,7,12,.29)";ctx.beginPath();ctx.ellipse(q.x+t*.5,q.y+t*.85,t*.34,t*.085,0,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha*=key==="crate-wreckage"?.98:.94;
    }
    // The original CC0 0x72 crate has a 16x24 source rectangle at (288,408).
    // Draw it foot-aligned, with a full-cell blocking footprint already owned by
    // the native scenery record. Never modify collision or interaction state here.
    if(key==="crate-original"){
      const sheet=typeof lostSizzlerPixelAssets!=="undefined"?lostSizzlerPixelAssets.npcArtistR286:null;
      if(sheet?.complete&&sheet.naturalWidth===512&&sheet.naturalHeight===512){
        try{const width=Math.max(1,Math.round(t*.82)),height=Math.round(width*1.5);ctx.drawImage(sheet,288,408,16,24,Math.round(q.x+(t-width)/2),Math.round(q.y+t-height-2),width,height);return true}catch(_){}
      }
      return false; // Existing intact crate artwork remains the fallback.
    }
    if(key==="crate-wreckage"){
      const original=typeof lostSizzlerPixelAssets!=="undefined"?lostSizzlerPixelAssets.npcArtistR286:null;
      if(r293DrawCrateBoards(q,h,original))return true;
      // Reuse timber fragments of the licensed DawnLike wreckage, not its
      // entire barrel silhouette. A low debris footprint remains non-solid.
      const timber=assets?.["broken-barrel"],cx=q.x+t/2,base=q.y+t-4;
      if(timber?.complete&&timber.naturalWidth===16&&timber.naturalHeight===16){
        try{
          // Three stable arrangements, from the same original timber pixels.
          const patterns=[
            [[2,5,3,6,-.43,-.42,.34,.40],[7,10,4,4,-.19,-.22,.44,.22],[10,6,3,5,.15,-.38,.30,.35]],
            [[2,5,3,6,.06,-.43,.34,.40],[7,10,4,4,-.39,-.23,.44,.22],[10,6,3,5,-.32,-.45,.30,.35]],
            [[2,5,3,6,-.37,-.41,.34,.40],[7,10,4,4,-.10,-.24,.44,.22],[10,6,3,5,.13,-.45,.30,.35]]
          ];
          const pieces=patterns[(h>>>0)%patterns.length];
          for(const [sx,sy,sw,sh,dx,dy,dw,dh] of pieces)ctx.drawImage(timber,sx,sy,sw,sh,Math.round(cx+t*dx),Math.round(base+t*dy),Math.max(1,Math.round(t*dw)),Math.max(1,Math.round(t*dh)));
          return true
        }catch(_){}
      }
    }
    if(art?.complete&&art.naturalWidth===16&&art.naturalHeight===16){
      try{ctx.drawImage(art,Math.round(q.x+(t-size)/2),Math.round(q.y+t-size-2),size,size);return true}catch(_){}
    }
    if(d.destroyed){
      // Visible non-solid remains even if original sprites fail to decode.
      const cx=q.x+t/2,base=q.y+t-4;
      ctx.fillStyle=d.type==="pot"?"#795441":"#65452e";
      ctx.fillRect(Math.round(cx-t*.25),Math.round(base-t*.12),Math.max(1,Math.round(t*.43)),Math.max(1,Math.round(t*.09)));
      ctx.fillStyle=d.type==="pot"?"#b48b63":"#a7794c";
      ctx.fillRect(Math.round(cx-t*.15),Math.round(base-t*.25),Math.max(1,Math.round(t*.11)),Math.max(1,Math.round(t*.16)));
      ctx.fillRect(Math.round(cx+t*.13),Math.round(base-t*.18),Math.max(1,Math.round(t*.12)),Math.max(1,Math.round(t*.08)));
      return true
    }
    if(d.type!=="pot")return false;
    // An unloaded/failed ceramic must remain visibly solid.
    const cx=q.x+t/2,base=q.y+t-4;ctx.fillStyle="#795441";ctx.beginPath();ctx.ellipse(cx,base-t*.28,t*.26,t*.29,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#b48b63";ctx.beginPath();ctx.ellipse(cx,base-t*.51,t*.17,t*.06,0,0,Math.PI*2);ctx.fill();return true;
  }finally{ctx.restore()}
}
function r289ShadowRay(x0,y0,x1,y1,open){
  const steps=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))*4;
  let px=x0,py=y0;
  for(let n=1;n<=steps;n++){
    const x=Math.round(x0+(x1-x0)*n/steps),y=Math.round(y0+(y1-y0)*n/steps);
    if(x!==px&&y!==py&&(!open(x,py)||!open(px,y)))return false;
    if(!open(x,y))return false;
    px=x;py=y;
  }
  return true;
}
function r289ShadowPlan(d,lights,open,sourceOpen){
  const tall=["pillar","statue","obelisk","bookcase","shelf","rack"].includes(d.type);
  const short=["crate","barrel","table","desk","bench","counter","readingDesk"].includes(d.type);
  if(!tall&&!short)return null;
  let source=null,best=Infinity;
  for(const l of lights){
    const dx=d.x-l.x,dy=d.y-l.y,dist=dx*dx+dy*dy;
    if(dist<1||dist>25||dist>=best)continue;
    // A wall-mounted fixture is allowed to occupy its own solid source tile only.
    if(!r289ShadowRay(l.x,l.y,d.x,d.y,(x,y)=>(x===l.x&&y===l.y)||(x===d.x&&y===d.y)||sourceOpen(x,y)))continue;
    best=dist;source=l;
  }
  if(!source)return null;
  const distance=Math.sqrt(best),dx=(d.x-source.x)/distance,dy=(d.y-source.y)/distance;
  const length=Math.min(tall?1.78:.94,(tall?1.16:.66)+distance*.095);
  const cells=[];
  for(let y=d.y-2;y<=d.y+2;y++)for(let x=d.x-2;x<=d.x+2;x++){
    const a=x-d.x,b=y-d.y,forward=a*dx+b*dy,side=Math.abs(a*dy-b*dx);
    if(forward<-.55||forward>length+.66||side>.88||!open(x,y))continue;
    if(!r289ShadowRay(d.x,d.y,x,y,open))continue;
    cells.push([x,y]);
  }
  return cells.length?{dx,dy,length,width:tall?.27:.30,alpha:tall?.30:.23,cells}:null;
}
function drawR289SceneryShadows(){
  if(dungeonRenderQuality()!=="rich"||typeof ctx.createLinearGradient!=="function")return;
  const lights=[...(world.wallLights||[]),...(world.fireplaces||[])].filter(l=>tileInRenderView(l.x,l.y,7)&&visibleTo(focus,l.x,l.y));
  if(!lights.length)return;
  const doors=new Set((host.doors||[]).filter(d=>!d.open).map(d=>d.x+","+d.y));
  const active=new Set((host.blockingDecor||[]).map(d=>d.id));
  const blocked=new Set((world.decor||[]).filter(d=>d.blocking&&!d.destroyed&&(d.structural||active.has(d.id))).map(d=>d.x+","+d.y));
  const roomId=(x,y)=>W.roomAt(world,x,y);
  let drawn=0;
  for(const d of world.decor||[]){
    if(drawn>=12)break;
    if(!d.blocking||d.destroyed||(!d.structural&&!active.has(d.id))||!tileInRenderView(d.x,d.y,2)||!visibleTo(focus,d.x,d.y))continue;
    const id=roomId(d.x,d.y),room=world.rooms?.[id];
    if(!room||room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall)continue;
    const floor=(x,y)=>world.map?.[y]?.[x]===0&&!doors.has(x+","+y)&&visibleTo(focus,x,y)&&roomId(x,y)===id;
    const open=(x,y)=>floor(x,y)&&(!blocked.has(x+","+y)||(x===d.x&&y===d.y));
    const plan=r289ShadowPlan(d,lights,open,open);
    if(!plan)continue;
    const t=C.tile,q=ws(d.x,d.y),cx=q.x+t*.5,cy=q.y+t*.68,dx=plan.dx,dy=plan.dy,px=-dy,py=dx;
    const length=plan.length*t,ex=cx+dx*length,ey=cy+dy*length;
    ctx.save();try{
      ctx.beginPath();for(const [x,y] of plan.cells){const s=ws(x,y);ctx.rect(s.x,s.y,t,t)}ctx.clip();
      ctx.globalCompositeOperation="source-over";ctx.shadowBlur=0;
      const gradient=ctx.createLinearGradient(cx,cy,ex,ey);
      gradient.addColorStop(0,"rgba(9,8,13,"+plan.alpha+")");gradient.addColorStop(.45,"rgba(9,8,13,"+plan.alpha*.65+")");gradient.addColorStop(1,"rgba(9,8,13,0)");
      ctx.fillStyle=gradient;
      // A broad, fading footprint, under terrain objects and actors.
      for(const scale of [1,.66]){
        const w=t*plan.width*scale,tip=w*.55;
        ctx.beginPath();ctx.moveTo(cx+px*w,cy+py*w);ctx.lineTo(ex+px*tip,ey+py*tip);ctx.lineTo(ex-px*tip,ey-py*tip);ctx.lineTo(cx-px*w,cy-py*w);ctx.closePath();ctx.fill();
      }
      drawn++;
    }catch(_){}finally{ctx.restore()}
  }
}
// R294: ordinary wooden containers use the same original-art wreckage
// as objective scenery, including real broken barrel silhouettes.
function r294DrawNativeWoodWreckage(d,q,h,assets=lostSizzlerPixelAssets.sceneryR286){
  if(!d?.destroyed||!d.blocking||d.structural||!["crate","barrel"].includes(d.type))return false;
  return drawR286SceneryArt({type:d.type,destroyed:true,v286SceneryOnly:true},q,h,assets);
}
function r294DrawWoodDamage(d,blocker,q,h){
  if(!d||!blocker||d.destroyed||blocker.structural||!["crate","barrel"].includes(d.type))return false;
  const hp=Number(blocker.hp),max=Number(blocker.maxHp);
  if(!Number.isFinite(hp)||!Number.isFinite(max)||hp<=0||max<=0||hp>=max)return false;
  const t=C.tile,damage=1-hp/max,flip=(h>>>0)%2?-1:1,cx=q.x+t*.5,cy=q.y+t*.56;
  // Split planks and curved barrel staves use distinct stable material profiles.
  const barrel=d.type==="barrel",variant=((h>>>0)>>>1)%3,offset=(variant-1)*.035;
  const path=barrel?[[-.13+offset,-.24],[-.10+offset,-.12],[-.12+offset,.025],[-.075+offset,.14],[-.09+offset,.25]]:
    [[-.21+offset,-.24],[-.055+offset,-.095],[-.12+offset,.025],[.07+offset,.13],[.04+offset,.28]];
  const branch=barrel?[[-.12+offset,.025],[.02+offset,.06],[.10+offset,.02],[.17+offset,.09]]:
    [[-.12+offset,.025],[.19+offset,-.035],[.27+offset,.065]];
  const x=v=>cx+v*t*flip,y=v=>cy+v*t;
  ctx.save();try{
    ctx.beginPath();ctx.rect(q.x,q.y,t,t);ctx.clip();ctx.shadowBlur=0;ctx.globalAlpha=.90;ctx.lineWidth=Math.max(1,t*(barrel?.043:.047));ctx.strokeStyle="#312018";
    ctx.beginPath();path.forEach(([a,b],i)=>i?ctx.lineTo(x(a),y(b)):ctx.moveTo(x(a),y(b)));ctx.stroke();
    ctx.strokeStyle="#c29a62";ctx.lineWidth=Math.max(.6,t*.019);ctx.globalAlpha=.7;
    ctx.beginPath();path.forEach(([a,b],i)=>i?ctx.lineTo(x(a)+flip*Math.max(.5,t*.023),y(b)):ctx.moveTo(x(a)+flip*Math.max(.5,t*.023),y(b)));ctx.stroke();
    if(damage>=.5){
      ctx.strokeStyle="#38251c";ctx.lineWidth=Math.max(1,t*.034);ctx.beginPath();branch.forEach(([a,b],i)=>i?ctx.lineTo(x(a),y(b)):ctx.moveTo(x(a),y(b)));ctx.stroke();
      if(barrel){
        // A short exposed iron hoop edge, without additive glow.
        ctx.fillStyle="#302a25";ctx.fillRect(Math.round(x(.12)-t*.036),Math.round(y(.135)),Math.max(1,Math.round(t*.072)),Math.max(1,Math.round(t*.065)));
        ctx.fillStyle="#91887a";ctx.fillRect(Math.round(x(.12)-t*.036),Math.round(y(.135)),Math.max(1,Math.round(t*.072)),Math.max(1,Math.round(t*.022)));
      }else{
        ctx.fillStyle="#a5774a";ctx.fillRect(Math.round(x(.10)-t*.04),Math.round(y(.19)),Math.max(1,Math.round(t*.08)),Math.max(1,Math.round(t*.035)));
      }
    }
    return true;
  }finally{ctx.restore()}
}
function r290DrawFurnitureWreckage(d,q,h,assets=lostSizzlerPixelAssets.sceneryR286){
  if(!d?.destroyed||!d.blocking||d.structural)return false;
  const types=["rack","display","bookcase","shelf","tapeStack","slotRack","cabinet","table","desk","readingDesk","driveBench","bench","counter","roundChair","crate","barrel","bin","chestPile"];
  if(!types.includes(d.type))return false;
  const t=C.tile,art=assets?.["broken-barrel"],cx=q.x+t*.5,cy=q.y+t*.86;
  const tall=["rack","bookcase","shelf","tapeStack","slotRack","cabinet","display"].includes(d.type);
  const seating=["bench","roundChair"].includes(d.type),box=["crate","barrel","bin","chestPile"].includes(d.type);
  const flip=(h>>>0)%2?-1:1,variation=((h>>>0)>>>3)%3;
  const px=v=>Math.max(1,Math.round(t*v));
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    ctx.beginPath();ctx.rect(q.x,q.y,t,t);ctx.clip();
    ctx.fillStyle="rgba(9,7,12,.30)";ctx.beginPath();ctx.ellipse(cx,cy,t*.39,t*.09,0,0,Math.PI*2);ctx.fill();
    // Distinct collapsed silhouettes using only pixels from the licensed timber
    // asset: tall shelving, seats, container fragments and broken worktops.
    const pieces=tall?[[7,10,4,4,-.40,-.26,.48,.20],[2,5,3,6,.08,-.46,.29,.37],[10,6,3,5,-.30,-.43,.27,.30],[7,10,4,4,.04,-.15,.34,.14]]:
      seating?[[7,10,4,4,-.37,-.24,.70,.15],[2,5,3,6,-.32,-.13,.16,.21],[10,6,3,5,.19,-.25,.18,.28]]:
      box?[[2,5,3,6,-.38,-.38,.27,.31],[7,10,4,4,-.18,-.20,.45,.19],[10,6,3,5,.14,-.40,.22,.29]]:
      [[7,10,4,4,-.39,-.24,.65,.20],[2,5,3,6,.12,-.34,.21,.29],[10,6,3,5,-.25,-.39,.18,.25],[7,10,4,4,-.04,-.10,.29,.12]];
    // Smaller splinters lie behind the principal wreckage, not across adjacent
    // walkable cells. Variation is stable across frames and save/reload.
    const scatter=[[2,6,2,3,-.40,-.08,.10,.10],[10,7,2,2,.28,-.08,.12,.08],[7,10,2,2,-.07,-.47,.10,.09]];
    const ready=art?.complete&&art.naturalWidth===16&&art.naturalHeight===16;
    for(const [sx,sy,sw,sh,dx,dy,dw,dh] of [...scatter,...pieces]){
      const drift=(variation-1)*.018;
      const x=Math.round(cx+t*(flip>0?dx+drift:-dx-dw-drift)),y=Math.round(cy+t*dy),w=px(dw),height=px(dh);
      ctx.fillStyle="rgba(8,6,8,.28)";ctx.fillRect(x+1,y+Math.max(1,height-1),w,Math.max(1,px(.035)));
      if(ready)try{ctx.drawImage(art,sx,sy,sw,sh,x,y,w,height);continue}catch(_){}
      ctx.fillStyle="#735033";ctx.fillRect(x,y,w,height);
      ctx.fillStyle="#b78a5a";ctx.fillRect(x,y,w,Math.min(height,px(.035)));
    }
    return true;
  }finally{ctx.restore()}
}
// Legacy type IDs may still be present in saved worlds. Project them onto
// medieval art without changing their HP, collision, identity or save record.
function r455RpgFurnitureType(type){
  return ({terminal:"readingDesk",console:"bookcase",oven:"barrel",reactor:"obelisk",coil:"pedestal",speaker:"bookcase",driveBench:"bench",tapeStack:"shelf",slotRack:"rack"})[type]||type;
}
function drawFurniture(){
  for(const original of world.decor||[]){
    const type=r455RpgFurnitureType(original.type),d=type===original.type?original:{...original,type};
    if(["cable","pipe","lightBar"].includes(d.type)&&!d.blocking)continue;
    if(d.destroyed||d.blocking&&!d.structural&&!(host.blockingDecor||[]).some(b=>b.id===d.id)){
      if(d.destroyed&&tileInRenderView(d.x,d.y,2)&&visibleTo(focus,d.x,d.y)){
        const q=ws(d.x,d.y),h=tileHash(d.x,d.y,d.variant||0),room=world.rooms?.[W.roomAt(world,d.x,d.y)];
        if((d.v286SceneryOnly||d.type==="pot")&&drawR286SceneryArt(d,q,h)){}
        else if(r294DrawNativeWoodWreckage(d,q,h)){}
        else if(room&&!room.sanctuary&&!room.traderRoom&&!room.sigilRoom&&!room.voidRoom&&!room.grandHall&&!room.dedicatedHazard&&!room.memoryPuzzleRoom&&!room.sequenceTorchRoom&&!room.weightBridgeRoom)r290DrawFurnitureWreckage(d,q,h);
      }
      continue
    }if(!tileInRenderView(d.x,d.y,2)||!visibleTo(focus,d.x,d.y))continue;const q=ws(d.x,d.y),th=W.themeAt(world,d.x,d.y),dark="#241c2c",wood="#6f482b",woodHi="#a66a37",metal="#65707a",glow=th.accent,h=tileHash(d.x,d.y,d.variant||0),pulse=dungeonReducedMotion()?.82:.65+.35*Math.sin(performance.now()/240+(h%19));ctx.save();ctx.globalAlpha=.98;ctx.imageSmoothingEnabled=false;ctx.fillStyle="rgba(0,0,0,.34)";ctx.beginPath();ctx.ellipse(q.x+C.tile/2,q.y+C.tile-4,d.blocking?17:13,4,0,0,Math.PI*2);ctx.fill();
    if(d.type==="candleSconce"&&!d.blocking){
      const roomId=W.roomAt(world,d.x,d.y),room=world.rooms?.[roomId];
      if(room&&!room.sanctuary){
        const lights=world.wallLights||[],hearths=world.fireplaces||[],doors=host.doors||[];
        const eligible=o=>o.type==="candleSconce"&&!o.blocking&&!o.destroyed&&W.roomAt(world,o.x,o.y)===roomId&&!doors.some(door=>Math.abs(door.x-o.x)+Math.abs(door.y-o.y)<=2)&&[[0,-1],[0,1],[-1,0],[1,0]].some(([dx,dy])=>world.map?.[o.y+dy]?.[o.x+dx]===1);
        const first=(world.decor||[]).find(eligible);
        if(room.dedicatedHazard||room.sigilRoom||room.voidRoom||lights.some(l=>l.roomId===roomId)||hearths.some(l=>l.roomId===roomId)||first!==d){ctx.restore();continue}
      }
    }
    const propArt=d.type==="crate"?lostSizzlerPixelAssets.propCrate
      :d.type==="barrel"?lostSizzlerPixelAssets.propBarrel
      :["bookcase","shelf"].includes(d.type)?lostSizzlerPixelAssets.propBookcase
      :d.type==="pillar"?lostSizzlerPixelAssets.propPillar:null;
    const fireplaceFrames=lostSizzlerPixelAssets.fireplaceFrames||[],torchSconceFrames=lostSizzlerPixelAssets.torchSconceFrames||[];
    const premiumFurniture=drawR286SceneryArt(d,q,h)||drawR239Pillar(d,q,propArt)||drawR241Monument(d,q,h)||(d.type==="candleSconce"&&r269DrawDecorLight(q,h,performance.now(),!dungeonReducedMotion()&&dungeonRenderRichFx(),dungeonRenderRichFx(),true))||drawDungeonPremiumFurniture(d,q,h)||drawDungeonLandmarkR208(d,q)||drawDungeonBiomeFurnitureR210(d,q,h);
    if(premiumFurniture){/* Authored silhouette already includes material detail. */}
    else if(propArt?.complete&&propArt.naturalWidth){
      ctx.save();ctx.imageSmoothingEnabled=false;ctx.shadowColor="rgba(0,0,0,.52)";ctx.shadowBlur=5;
      if(d.type==="pillar"){
        // The plinth fills the existing blocking tile even though this 16x48
        // source column renders narrowly. Keep the collision footprint legible.
        ctx.save();ctx.shadowBlur=0;ctx.fillStyle="#493d41";ctx.fillRect(q.x+4,q.y+C.tile-9,C.tile-8,7);
        ctx.fillStyle="#a99789";ctx.fillRect(q.x+5,q.y+C.tile-9,C.tile-10,2);ctx.restore();
      }
      const fit=dungeonAssetFitRect(propArt,q.x+1,q.y+1,C.tile-2,C.tile-2,true);if(fit)ctx.drawImage(propArt,fit.x,fit.y,fit.w,fit.h);ctx.restore();
    }else if(d.type==="fireplace"&&r290DrawHearth(q,h,performance.now(),!dungeonReducedMotion(),dungeonRenderRichFx(),fireplaceFrames,tileHash(d.x,d.y,0))){
      // Original artist hearth frames with a local illuminated opening.
    }else if(d.type==="fireplace"){
      const animateFire=dungeonRenderQuality()==="rich"&&!dungeonReducedMotion(),now=animateFire?performance.now():0,flicker=animateFire?Math.sin(now/67+d.x)*2:0,cx=q.x+C.tile/2;ctx.fillStyle="#2a2423";ctx.fillRect(q.x+2,q.y+3,C.tile-4,C.tile-4);ctx.fillStyle="#7f614b";ctx.fillRect(q.x+3,q.y+3,C.tile-6,6);ctx.fillRect(q.x+3,q.y+3,6,C.tile-6);ctx.fillRect(q.x+C.tile-9,q.y+3,6,C.tile-6);ctx.fillStyle="#0b0808";ctx.fillRect(q.x+9,q.y+12,C.tile-18,C.tile-12);ctx.fillStyle="#5c341d";ctx.fillRect(q.x+9,q.y+C.tile-10,C.tile-18,5);ctx.shadowColor=P.orange;ctx.shadowBlur=22;ctx.fillStyle="#d54b27";ctx.beginPath();ctx.moveTo(cx-10,q.y+C.tile-9);ctx.quadraticCurveTo(cx-12+flicker,q.y+13,cx-3,q.y+8);ctx.quadraticCurveTo(cx+2,q.y+16,cx+9,q.y+C.tile-9);ctx.fill();ctx.fillStyle=P.orange;ctx.beginPath();ctx.moveTo(cx-6,q.y+C.tile-9);ctx.quadraticCurveTo(cx-4-flicker,q.y+16,cx+1,q.y+12);ctx.quadraticCurveTo(cx+7,q.y+18,cx+6,q.y+C.tile-9);ctx.fill();ctx.fillStyle=P.gold;ctx.fillRect(cx-2,q.y+18,4,10);if(animateFire)for(let n=0;n<5;n++){ctx.globalAlpha=.35+n*.1;ctx.fillStyle=n%2?P.gold:P.orange;ctx.fillRect(cx-9+n*4+Math.sin(now/90+n)*3,q.y+10-((now/35+n*7)%18),2,2)}ctx.globalAlpha=1;ctx.shadowBlur=0
    }else if(["shelf","bookcase","tapeStack","slotRack","rack"].includes(d.type)){
      // Tall furniture gets a full silhouette with shelves and side depth so it
      // reads as a solid collision object rather than flat wall decoration.
      ctx.fillStyle="#281811";ctx.fillRect(q.x+2,q.y+2,C.tile-4,C.tile-3);
      ctx.fillStyle="#4b2d1d";ctx.fillRect(q.x+4,q.y+3,C.tile-8,C.tile-5);
      ctx.fillStyle=woodHi;ctx.fillRect(q.x+4,q.y+3,C.tile-8,4);ctx.fillRect(q.x+4,q.y+C.tile-7,C.tile-8,4);
      ctx.fillStyle="#8a552e";ctx.fillRect(q.x+5,q.y+5,4,C.tile-10);ctx.fillRect(q.x+C.tile-9,q.y+5,4,C.tile-10);
      for(let y=10;y<C.tile-7;y+=8){
        ctx.fillStyle="#b5793d";ctx.fillRect(q.x+8,q.y+y,C.tile-16,2);
        for(let x=10;x<C.tile-11;x+=5){
          const palette=d.type==="slotRack"?["#334f44","#50735f","#6f9c7d"]:(d.type==="tapeStack"?["#d8d0b5","#a68f72","#605b65"]:[P.red,P.cyan,P.gold,P.green,"#a97be0"]);
          ctx.fillStyle=palette[(x+y+d.variant)%palette.length];ctx.fillRect(q.x+x,q.y+y-5,3,5)
        }
      }
      ctx.fillStyle="rgba(255,225,165,.28)";ctx.fillRect(q.x+10,q.y+5,C.tile-20,2);
    }else if(["desk","readingDesk","table","bench","counter","driveBench"].includes(d.type)){
      // Chunkier top slab and separated legs make walk-blocking tables obvious.
      ctx.fillStyle="#352117";ctx.fillRect(q.x+2,q.y+9,C.tile-4,11);
      ctx.fillStyle=woodHi;ctx.fillRect(q.x+3,q.y+8,C.tile-6,7);ctx.fillStyle="#c98b4c";ctx.fillRect(q.x+5,q.y+9,C.tile-10,2);
      ctx.fillStyle=wood;ctx.fillRect(q.x+6,q.y+18,5,12);ctx.fillRect(q.x+C.tile-11,q.y+18,5,12);
      ctx.fillStyle="#3b261b";ctx.fillRect(q.x+7,q.y+20,3,8);ctx.fillRect(q.x+C.tile-10,q.y+20,3,8);
      if(["desk","readingDesk","driveBench"].includes(d.type)){ctx.fillStyle="#d8cfb6";ctx.fillRect(q.x+9,q.y+10,11,5);ctx.strokeStyle="#81755e";ctx.strokeRect(q.x+9,q.y+10,11,5)}
    }else if(d.type==="roundChair"){
      ctx.fillStyle="#4b2a24";ctx.beginPath();ctx.arc(q.x+C.tile/2,q.y+15,10,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#b17745";ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=wood;ctx.fillRect(q.x+C.tile/2-7,q.y+23,3,8);ctx.fillRect(q.x+C.tile/2+4,q.y+23,3,8)
    }else if(d.type==="pool"){
      ctx.fillStyle="#092235";ctx.fillRect(q.x+3,q.y+5,C.tile-6,C.tile-10);ctx.fillStyle="#14506c";ctx.fillRect(q.x+5,q.y+7,C.tile-10,C.tile-14);ctx.fillStyle="#45b3c9";ctx.fillRect(q.x+9,q.y+11,9,2);ctx.fillRect(q.x+22,q.y+20,10,2);ctx.fillStyle="#0d3449";ctx.fillRect(q.x+12,q.y+26,16,3)
    }else if(d.type==="pillar"){
      ctx.fillStyle="#8d7a71";ctx.fillRect(q.x+10,q.y+4,C.tile-20,C.tile-8);ctx.fillStyle="#c2ada0";ctx.fillRect(q.x+8,q.y+4,C.tile-16,5);ctx.fillRect(q.x+7,q.y+C.tile-9,C.tile-14,5);ctx.fillStyle="#b48b32";ctx.fillRect(q.x+9,q.y+10,3,C.tile-20);ctx.fillRect(q.x+C.tile-12,q.y+10,3,C.tile-20)
    }else if(d.type==="candleSconce"&&torchSconceFrames.length===4&&torchSconceFrames.every(image=>image?.complete&&image.naturalWidth>0)){
      const frame=torchSconceFrames[dungeonReducedMotion()||dungeonRenderQuality()!=="rich"?((h>>>0)%torchSconceFrames.length):Math.floor(performance.now()/120+(h%4))%torchSconceFrames.length];
      ctx.save();ctx.imageSmoothingEnabled=false;ctx.shadowColor=P.orange;ctx.shadowBlur=10;
      const fit=dungeonAssetFitRect(frame,q.x+4,q.y+2,C.tile-8,C.tile-4);if(fit)ctx.drawImage(frame,fit.x,fit.y,fit.w,fit.h);ctx.restore();
    }else if(d.type==="candleSconce"){
      ctx.fillStyle="#8b6a3d";ctx.fillRect(q.x+C.tile/2-6,q.y+14,12,3);ctx.fillRect(q.x+C.tile/2-1,q.y+10,3,10);ctx.shadowColor=P.orange;ctx.shadowBlur=8;ctx.fillStyle=P.orange;ctx.fillRect(q.x+C.tile/2-3,q.y+5,6,7);ctx.fillStyle=P.gold;ctx.fillRect(q.x+C.tile/2-1,q.y+4,2,5)
    }else if(["reactor","coil","obelisk","statue","pedestal"].includes(d.type)){
      ctx.fillStyle="#303640";ctx.fillRect(q.x+C.tile/2-8,q.y+4,16,C.tile-7);ctx.fillStyle=metal;ctx.fillRect(q.x+C.tile/2-5,q.y+6,10,C.tile-11);ctx.strokeStyle=glow;ctx.shadowColor=glow;ctx.shadowBlur=10+pulse*8;ctx.lineWidth=2;ctx.strokeRect(q.x+C.tile/2-10,q.y+8,20,C.tile-15);ctx.fillStyle=glow;ctx.globalAlpha=.35+pulse*.45;ctx.fillRect(q.x+C.tile/2-3,q.y+11,6,C.tile-21);for(let ry=12;ry<C.tile-10;ry+=7)ctx.fillRect(q.x+C.tile/2-12,q.y+ry,24,2);ctx.globalAlpha=1;ctx.fillStyle="#b8c1ca";ctx.fillRect(q.x+C.tile/2-10,q.y+5,20,3);ctx.fillRect(q.x+C.tile/2-11,q.y+C.tile-7,22,3)
    }else if(d.type==="barrel"){
      const cx=q.x+C.tile/2;
      ctx.fillStyle="#4a2b19";ctx.beginPath();ctx.ellipse(cx,q.y+8,12,5,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#8f5730";ctx.fillRect(cx-12,q.y+8,24,C.tile-17);
      ctx.fillStyle="#a86b3a";for(const off of [-7,-2,3,8])ctx.fillRect(cx+off,q.y+9,3,C.tile-19);
      ctx.fillStyle="#b97a43";ctx.beginPath();ctx.ellipse(cx,q.y+8,11,4,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#6e4226";ctx.beginPath();ctx.ellipse(cx,q.y+C.tile-9,12,5,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#3d4650";for(const yy of [q.y+11,q.y+C.tile-14])ctx.fillRect(cx-13,yy,26,3);
      ctx.strokeStyle="#d5a15c";ctx.strokeRect(cx-12,q.y+8,24,C.tile-17);
    }else if(d.type==="crate"){
      ctx.fillStyle="#4a2b1a";ctx.fillRect(q.x+4,q.y+5,C.tile-8,C.tile-9);
      ctx.fillStyle="#8b572f";ctx.fillRect(q.x+6,q.y+7,C.tile-12,C.tile-13);
      ctx.fillStyle="#a66a37";for(let y=q.y+8;y<q.y+C.tile-8;y+=7)ctx.fillRect(q.x+7,y,C.tile-14,2);
      ctx.strokeStyle="#d69a55";ctx.lineWidth=2;ctx.strokeRect(q.x+5,q.y+6,C.tile-10,C.tile-11);
      ctx.beginPath();ctx.moveTo(q.x+8,q.y+9);ctx.lineTo(q.x+C.tile-8,q.y+C.tile-9);ctx.moveTo(q.x+C.tile-8,q.y+9);ctx.lineTo(q.x+8,q.y+C.tile-9);ctx.stroke();
      ctx.fillStyle="#32241c";for(const [nx,ny] of [[8,9],[C.tile-10,9],[8,C.tile-11],[C.tile-10,C.tile-11]])ctx.fillRect(q.x+nx,q.y+ny,2,2);
    }else if(["sofa","display","bin","chestPile"].includes(d.type)){
      ctx.fillStyle=d.type==="sofa"?"#5d315f":wood;ctx.fillRect(q.x+4,q.y+11,C.tile-8,13);ctx.fillStyle=glow+"66";ctx.fillRect(q.x+6,q.y+8,C.tile-12,5);ctx.fillStyle="#2c1b31";ctx.fillRect(q.x+7,q.y+24,5,5);ctx.fillRect(q.x+C.tile-12,q.y+24,5,5)
    }else if(["speaker","lightBar","arch"].includes(d.type)){
      ctx.fillStyle=dark;ctx.fillRect(q.x+6,q.y+4,C.tile-12,C.tile-6);ctx.fillStyle=glow;ctx.globalAlpha=.55;ctx.fillRect(q.x+9,q.y+7,C.tile-18,3);ctx.fillRect(q.x+9,q.y+C.tile-10,C.tile-18,3)
    }else if(d.type==="shield"){
      ctx.fillStyle="#2c3440";ctx.beginPath();ctx.moveTo(q.x+C.tile/2,q.y+5);ctx.lineTo(q.x+C.tile-7,q.y+10);ctx.lineTo(q.x+C.tile-10,q.y+26);ctx.lineTo(q.x+C.tile/2,q.y+34);ctx.lineTo(q.x+10,q.y+26);ctx.lineTo(q.x+7,q.y+10);ctx.closePath();ctx.fill();ctx.strokeStyle=P.gold;ctx.stroke()
    }else{
      ctx.fillStyle=wood;ctx.fillRect(q.x+6,q.y+7,C.tile-12,C.tile-10);ctx.strokeStyle=woodHi;ctx.strokeRect(q.x+6,q.y+7,C.tile-12,C.tile-10);ctx.beginPath();ctx.moveTo(q.x+7,q.y+8);ctx.lineTo(q.x+C.tile-7,q.y+C.tile-8);ctx.stroke()
    }
    // Shared material pass: edge wear, fasteners, scratches and contact shadow.
    ctx.globalAlpha=.52;if(!premiumFurniture){ctx.fillStyle="rgba(255,255,255,.15)";ctx.fillRect(q.x+6,q.y+6,Math.max(4,C.tile-12),1);if(h%3===0){ctx.strokeStyle="rgba(10,5,13,.42)";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(q.x+8+(h%9),q.y+9);ctx.lineTo(q.x+16+(h%12),q.y+18);ctx.stroke()}}if(d.blocking){ctx.fillStyle="rgba(0,0,0,.28)";ctx.fillRect(q.x+4,q.y+C.tile-5,C.tile-8,3);ctx.fillStyle="#c4a35c";ctx.fillRect(q.x+6,q.y+C.tile-7,2,2);ctx.fillRect(q.x+C.tile-8,q.y+C.tile-7,2,2)}const blocker=(host.blockingDecor||[]).find(b=>b.id===d.id);if(blocker&&!blocker.structural&&blocker.hp<blocker.maxHp&&!r294DrawWoodDamage(d,blocker,q,h)){ctx.globalAlpha=.9;ctx.strokeStyle="#fff0b2";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(q.x+8,q.y+7);ctx.lineTo(q.x+18,q.y+18);ctx.lineTo(q.x+13,q.y+29);ctx.moveTo(q.x+18,q.y+18);ctx.lineTo(q.x+31,q.y+12);ctx.stroke()}ctx.globalAlpha=1;ctx.restore()
  }
}
function drawGenerators(){
  for(const g of host.generators||[]){
    if(!g.alive||!visibleTo(focus,g.x,g.y))continue;const s=ws(g.x,g.y),t=performance.now()/130,powered=Boolean(g.powered),col=powered?P.red:"#62596a";
    ctx.save();ctx.translate(s.x+C.tile/2,s.y+C.tile/2);ctx.fillStyle="rgba(0,0,0,.5)";ctx.beginPath();ctx.ellipse(0,16,17,5,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#25202b";ctx.fillRect(-15,-13,30,27);ctx.strokeStyle="#82758c";ctx.lineWidth=2;ctx.strokeRect(-15,-13,30,27);ctx.fillStyle="#4c4553";ctx.fillRect(-12,-10,24,21);ctx.shadowColor=powered?P.red:"transparent";ctx.shadowBlur=powered?20:0;for(let ring=0;ring<3;ring++){ctx.save();ctx.rotate((ring%2?1:-1)*(powered?t:t*.12)*(1+ring*.35));ctx.strokeStyle=ring===0?col:ring===1?(powered?P.orange:"#403847"):(powered?P.gold:"#51485a");ctx.lineWidth=3-ring*.6;const r=11-ring*3;ctx.strokeRect(-r,-r,r*2,r*2);ctx.restore()}ctx.fillStyle=powered?"#fff3b0":"#17131c";ctx.fillRect(-3,-3,6,6);ctx.fillStyle=powered?P.red:"#332c39";for(const [rx,ry] of [[-12,-10],[9,-10],[-12,8],[9,8]])ctx.fillRect(rx,ry,3,3);ctx.restore();
    if(g.hpBarMs>0)drawTransientHealth(g,s,P.orange);if(md(g,focus)<3)label(powered?`GENERATOR ${g.hp}/${g.maxHp}`:`GENERATOR DORMANT — NEEDS LIGHT`,s,powered?P.red:P.grey)
  }
}
function drawSwitchVisual(sw,s,now=performance.now()){
  if(!sw||!s)return false;
  const spent=!sw.active,col=spent?P.green:(sw.revealSecret?P.purple:P.cyan),pulse=.65+.35*Math.sin(now/120+Number(sw.x||0)),side=String(sw.wallSide||"north");
  const switchArt=sw.revealSecret?lostSizzlerPixelAssets.secretSwitches:lostSizzlerPixelAssets.switches;
  const buttonArt=spent?lostSizzlerPixelAssets.switchButtonDown:lostSizzlerPixelAssets.switchButtonUp;
  const wallOffset=side==="north"?{x:0,y:-11}:side==="south"?{x:0,y:11}:side==="west"?{x:-11,y:0}:{x:11,y:0};
  const cx=s.x+C.tile/2+wallOffset.x,cy=s.y+C.tile/2+wallOffset.y;
  const authoredReady=Boolean(switchArt?.complete&&switchArt.naturalWidth>=16&&buttonArt?.complete&&buttonArt.naturalWidth>=16);
  switchRenderDiagnostics.lastState=spent?"activated":"armed";
  switchRenderDiagnostics.lastSecret=Boolean(sw.revealSecret);
  switchRenderDiagnostics.lastAt=now;
  ctx.save();
  if(authoredReady){
    ctx.translate(cx,cy);ctx.imageSmoothingEnabled=false;ctx.shadowColor=col;ctx.shadowBlur=spent?3:7+pulse*7;ctx.globalAlpha=spent?.72:1;
    const rot=side==="south"?Math.PI:side==="west"?-Math.PI/2:side==="east"?Math.PI/2:0;ctx.rotate(rot);
    if(spent)ctx.scale(1,-1);
    ctx.drawImage(switchArt,-(C.tile-12)/2,-(C.tile-12)/2,C.tile-12,C.tile-12);ctx.globalAlpha=1;
    ctx.drawImage(buttonArt,5,5,11,11);
    switchRenderDiagnostics.assetFrames++;switchRenderDiagnostics.lastMode="cc0-switch";
  }else{
    ctx.fillStyle="#151b26";ctx.fillRect(cx-12,cy-12,24,24);ctx.fillStyle="#344154";ctx.fillRect(cx-9,cy-9,18,18);
    ctx.strokeStyle=col;ctx.shadowColor=col;ctx.shadowBlur=8+pulse*8;ctx.lineWidth=2;ctx.strokeRect(cx-10,cy-10,20,20);
    ctx.fillStyle="#081018";ctx.beginPath();ctx.arc(cx,cy,7,0,Math.PI*2);ctx.fill();ctx.strokeStyle=col;ctx.stroke();
    ctx.fillStyle=col;ctx.globalAlpha=.6+pulse*.4;ctx.beginPath();ctx.arc(cx,cy,4,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    switchRenderDiagnostics.fallbackFrames++;switchRenderDiagnostics.lastMode="procedural-fallback";
  }
  ctx.restore();
  return authoredReady
}
function r321DrawStoneVault(){
  const v=host.r321Stone;if(!v)return;const t=C.tile;
  for(const q of v.track){
    if(!visibleTo(focus,q.x,q.y)||!tileInRenderView(q.x,q.y,1))continue;
    const s=ws(q.x,q.y),plate=q.x===v.plate.x&&q.y===v.plate.y;ctx.save();
    ctx.fillStyle=plate?(v.phase==="solved"?"#416348":"#605038"):"#373233";ctx.fillRect(s.x+t*.12,s.y+t*.12,t*.76,t*.76);
    ctx.strokeStyle=plate?"#c7b67e":"#7b7065";ctx.lineWidth=2;ctx.strokeRect(s.x+t*.14,s.y+t*.14,t*.72,t*.72);
    ctx.fillStyle=plate?"#d4c18a":"#81766c";for(const f of [.23,.73])ctx.fillRect(s.x+t*f,s.y+t*.23,t*.045,t*.54);
    ctx.restore();if(plate&&md(q,focus)<=2&&v.phase!=="solved")label("PRESSURE PLATE",s,P.gold);
  }
  const b=v.block;
  if(visibleTo(focus,b.x,b.y)&&tileInRenderView(b.x,b.y,1)){
    const s=ws(b.x,b.y);ctx.save();ctx.fillStyle="rgba(0,0,0,.45)";ctx.fillRect(s.x+t*.17,s.y+t*.34,t*.75,t*.61);
    ctx.fillStyle="#4c4744";ctx.fillRect(s.x+t*.10,s.y+t*.18,t*.80,t*.66);
    ctx.fillStyle="#847c70";ctx.beginPath();ctx.moveTo(s.x+t*.10,s.y+t*.18);ctx.lineTo(s.x+t*.27,s.y+t*.04);ctx.lineTo(s.x+t*.88,s.y+t*.04);ctx.lineTo(s.x+t*.90,s.y+t*.18);ctx.closePath();ctx.fill();
    ctx.fillStyle="#b1a99a";ctx.fillRect(s.x+t*.16,s.y+t*.22,t*.65,t*.06);ctx.fillStyle="#353230";ctx.fillRect(s.x+t*.14,s.y+t*.68,t*.72,t*.10);
    ctx.strokeStyle="#c6b58a";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(s.x+t*.36,s.y+t*.36);ctx.lineTo(s.x+t*.64,s.y+t*.36);ctx.lineTo(s.x+t*.64,s.y+t*.58);ctx.lineTo(s.x+t*.36,s.y+t*.58);ctx.closePath();ctx.stroke();ctx.restore();
    if(md(b,focus)<=2)label(v.phase==="solved"?"STONE LOCKED":"STONE BLOCK — PUSH",s,P.gold);
  }
  const reset=(host.switches||[]).find(q=>q.id===v.resetId);
  if(reset?.active&&visibleTo(focus,reset.x,reset.y)&&tileInRenderView(reset.x,reset.y,1)){
    const s=ws(reset.x,reset.y);ctx.save();ctx.fillStyle="#3a3431";ctx.fillRect(s.x+t*.18,s.y+t*.18,t*.64,t*.64);ctx.strokeStyle="#b4a078";ctx.strokeRect(s.x+t*.20,s.y+t*.20,t*.60,t*.60);ctx.fillStyle="#c4a16b";ctx.fillRect(s.x+t*.44,s.y+t*.30,t*.12,t*.38);ctx.restore();if(md(reset,focus)<=2)label("RESET STONE",s,P.cyan);
  }
}
function r328DrawFieldStation(){
  const v=host.r328Station;if(!v)return;
  const t=C.tile;
  for(const sw of host.switches||[]){
    if(!sw.r328Station||!visibleTo(focus,sw.x,sw.y)||!tileInRenderView(sw.x,sw.y,1))continue;
    const s=ws(sw.x,sw.y),medical=sw.r328Station==="medical",armour=sw.r328Station==="armour",ready=v.phase==="ready"&&sw.active;
    ctx.save();try{
      const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(s.x+x*t,s.y+y*t,w*t,h*t)};
      rect("rgba(0,0,0,.35)",.1,.68,.8,.20);rect("#3b3129",.12,.18,.76,.65);rect("#8a7455",.12,.12,.76,.12);
      rect("#655441",.16,.24,.68,.45);rect("#332c25",.16,.68,.68,.10);
      for(const x of [.19,.76]){rect("#46474a",x,.21,.055,.55);rect("#aaa08a",x,.24,.035,.04)}
      if(ready){
        rect(medical?"#d3c5ad":armour?"#89969b":"#9c865c",.29,.29,.42,.30);
        if(medical){rect("#9b3c3b",.46,.33,.08,.22);rect("#9b3c3b",.37,.40,.26,.08)}
        else if(armour){rect("#39464e",.40,.32,.20,.08);rect("#d4c6a3",.45,.38,.10,.18);rect("#d4c6a3",.35,.37,.30,.06);rect("#52616a",.42,.56,.16,.07)}
        else for(const x of [.34,.46,.58]){rect("#514a40",x,.32,.055,.24);rect("#e0b774",x,.32,.055,.08)}
        rect("#7da36c",.45,.73,.10,.055);
      }else{rect("#242322",.28,.30,.44,.28);rect("#716658",.30,.32,.40,.045)}
    }finally{ctx.restore()}
    if(md(sw,focus)<=2)label(ready?(medical?"MEDICAL +5":armour?"ARMOUR +4":"AMMO +45"):"FIELD STATION EMPTY",s,ready?P.gold:P.white);
  }
}
function drawShrinesSwitches(){
  for(const sh of host.shrines||[]){
    if(!sh.active||!visibleTo(focus,sh.x,sh.y))continue;
    const s=ws(sh.x,sh.y),cx=s.x+C.tile/2,cy=s.y+C.tile/2,now=performance.now(),t=now/650,sigilArt=lostSizzlerPixelAssets.sigils;
    ctx.save();ctx.fillStyle="rgba(0,0,0,.46)";ctx.beginPath();ctx.ellipse(cx,s.y+C.tile-4,18,5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#1b1227";ctx.beginPath();ctx.moveTo(cx,s.y+2);ctx.lineTo(s.x+C.tile-3,s.y+C.tile-4);ctx.lineTo(s.x+3,s.y+C.tile-4);ctx.closePath();ctx.fill();
    ctx.strokeStyle=P.purple;ctx.shadowColor=P.purple;ctx.shadowBlur=18;ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle="#49305f";ctx.fillRect(cx-7,s.y+14,14,18);ctx.fillStyle="#251932";ctx.fillRect(cx-10,s.y+30,20,5);
    if(sigilArt?.complete&&sigilArt.naturalWidth>=160&&sigilArt.naturalHeight>=40){
      const frame=Math.floor(now/110)%5;ctx.imageSmoothingEnabled=false;ctx.globalAlpha=.95;ctx.shadowColor=P.cyan;ctx.shadowBlur=14;
      ctx.drawImage(sigilArt,frame*32,0,32,40,cx-10,s.y+4,20,25);ctx.globalAlpha=1;
    }else{
      ctx.fillStyle=P.purple;ctx.globalAlpha=.55+.35*Math.sin(t*5);ctx.fillRect(cx-2,s.y+8,4,23);ctx.globalAlpha=1;
    }
    for(let n=0;n<6;n++){const angle=t+n*Math.PI/3;ctx.fillStyle=n%2?P.purple:P.cyan;ctx.fillRect(cx+Math.cos(angle)*14-1,cy+Math.sin(angle)*10-1,3,3)}
    ctx.restore();if(md(sh,focus)<2)label("RUNIC SHRINE",s,P.purple)
  }
  for(const sw of host.switches||[]){
    if(sw.r341Brake){if(visibleTo(focus,sw.x,sw.y)&&tileInRenderView(sw.x,sw.y,1)){const s=ws(sw.x,sw.y),t=C.tile;ctx.save();try{ctx.shadowBlur=0;ctx.fillStyle="#403b32";ctx.fillRect(s.x+t*.15,s.y+t*.20,t*.70,t*.62);ctx.strokeStyle="#a79878";ctx.strokeRect(s.x+t*.17,s.y+t*.22,t*.66,t*.58);ctx.fillStyle="#25262a";ctx.fillRect(s.x+t*.32,s.y+t*.35,t*.36,t*.31);ctx.fillStyle=sw.active?"#c39158":"#82b29b";ctx.fillRect(s.x+t*(sw.active?.32:.57),s.y+t*.30,t*.12,t*.38)}finally{ctx.restore()}if(md(sw,focus)<=3)label(sw.active?"CROSSBOW BRAKE":"CROSSBOWS DISARMED",s,sw.active?P.gold:P.green)}continue}
    if(sw.r309Rune||sw.r321Reset||sw.r328Station||!visibleTo(focus,sw.x,sw.y))continue;
    const s=ws(sw.x,sw.y),spent=!sw.active,col=spent?P.green:(sw.revealSecret?P.purple:P.cyan);
    drawSwitchVisual(sw,s,performance.now());
    if(md(sw,focus)<3)label(spent?"SWITCH TOGGLED":sw.revealSecret?"REMOTE SECRET SWITCH — ACTIVATE":"WALL SWITCH — ACTIVATE",{x:s.x,y:s.y-2},col)
  }
}
// R286: use the existing trap clock and its exact active window. The source
// frames show the mechanism retracted, rising, extended and fully extended.
function r286SpikeFrame(t,now,active,still){
  if(!active)return 0;
  if(still)return 3;
  const period=Number(t.period),phase=Number(t.phase)||0;
  if(!Number.isFinite(period)||period<=0)return 3;
  const progress=(((now+phase)%period+period)%period)/(period*.46);
  return progress<.16?1:progress<.28?2:3;
}
function r286DrawElementTrap(t,s,active,still,now,col){
  if(t.kind!=="fire"&&t.kind!=="shock")return false;
  const tile=C.tile,cx=s.x+tile/2,cy=s.y+tile/2,clock=still?0:Math.max(0,Number(now)||0);
  const beds=lostSizzlerPixelAssets.emberBedsR286||[];
  const bedReady=t.kind==="fire"&&beds.length===2&&beds.every(a=>a?.complete&&a.naturalWidth===16&&a.naturalHeight===16);
  const art=bedReady?beds[active?(still?1:Math.floor(clock/190)%2):0]:lostSizzlerPixelAssets.hazardHole;
  if(!art?.complete||!art.naturalWidth||!art.naturalHeight)return false;
  const px=n=>Math.max(1,Math.round(tile*n));
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    ctx.beginPath();ctx.rect(s.x,s.y,tile,tile);ctx.clip();
    // Worn inset stone/iron surround shared by the two existing mechanisms.
    ctx.fillStyle="rgba(14,13,17,.72)";ctx.fillRect(s.x+tile*.065,s.y+tile*.065,tile*.87,tile*.87);
    ctx.fillStyle="#776a59";ctx.fillRect(s.x+tile*.09,s.y+tile*.09,tile*.82,px(.035));
    ctx.fillStyle="#383035";ctx.fillRect(s.x+tile*.09,s.y+tile*.865,tile*.82,px(.035));
    ctx.drawImage(art,Math.round(s.x+tile*.12),Math.round(s.y+tile*.12),Math.round(tile*.76),Math.round(tile*.76));
    if(active&&t.kind==="fire"){
      const phase=Math.max(0,Number(t.phase)||0);
      // Existing artist flame, foot-aligned above the ember bed. The
      // additional heat highlights are strictly local and state dependent.
      const frame=r248WebHazardFrame(true,clock,phase,still);
      if(!r248WebDrawHazardArt(frame,cx,cy-tile*.11,tile*.86))return false;
      if(!still)for(let i=0;i<5;i++){
        const q=((clock+phase+i*197)%850)/850;
        const x=cx+tile*((i-2)*.095+Math.sin(q*3+i)*.035),y=cy+tile*(.24-q*.62);
        ctx.globalAlpha=(1-q)*.72;ctx.fillStyle=i%2?"#ffc77b":"#f7e4b1";
        ctx.fillRect(Math.round(x),Math.round(y),px(.038),px(.05));
      }
      ctx.globalAlpha=1;
      r292DrawEmberAtmosphere(s,true,false,clock,still);
    }else if(t.kind==="shock"){
      // Insulated copper collector rings and dark ceramic grooves beneath the terminals.
      for(const [radius,width,colour] of [[.31,.050,"#282c30"],[.265,.025,"#948063"],[.21,.032,"#424d53"]]){
        ctx.strokeStyle=colour;ctx.lineWidth=px(width);ctx.beginPath();ctx.arc(cx,cy,tile*radius,0,Math.PI*2);ctx.stroke();
      }
      if(active){
        const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,tile*.37);
        glow.addColorStop(0,"rgba(156,223,255,.21)");glow.addColorStop(.5,"rgba(72,163,223,.12)");glow.addColorStop(1,"rgba(72,163,223,0)");
        ctx.fillStyle=glow;ctx.fillRect(s.x,s.y,tile,tile);
      }
      // Four terminals, engraved housings and branched discharge paths.
      // Keep every moving effect within the existing active tile.
      const phase=still?0:clock/145+(Number(t.phase)||0);
      for(let i=0;i<4;i++){
        ctx.save();try{
          ctx.translate(cx,cy);ctx.rotate(i*Math.PI/2);
          ctx.fillStyle="#171b20";ctx.fillRect(-tile*.125,tile*.20,tile*.25,tile*.21);
          ctx.fillStyle="#5e6262";ctx.fillRect(-tile*.105,tile*.22,tile*.21,tile*.14);
          ctx.fillStyle="#b0a08a";ctx.fillRect(-tile*.085,tile*.23,tile*.17,px(.035));
          ctx.fillStyle="#313a40";ctx.fillRect(-tile*.065,tile*.28,tile*.13,tile*.07);
          ctx.fillStyle=active?"#b6edff":"#586268";ctx.fillRect(-tile*.042,tile*.29,tile*.084,px(.035));
          if(active){
            const bend=still?0:Math.sin(phase+i*1.7)*tile*.06;
            const arc=()=>{ctx.beginPath();ctx.moveTo(0,tile*.285);ctx.lineTo(-tile*.10+bend,tile*.19);ctx.lineTo(tile*.075-bend,tile*.115);ctx.lineTo(-tile*.025+bend*.5,tile*.04);ctx.lineTo(0,0)};
            arc();ctx.strokeStyle="rgba(61,150,231,.30)";ctx.lineWidth=px(.15);ctx.stroke();
            arc();ctx.strokeStyle="rgba(113,200,245,.70)";ctx.lineWidth=px(.07);ctx.stroke();
            arc();ctx.strokeStyle="#e0f7ff";ctx.lineWidth=px(.025);ctx.stroke();
            if(!still){ctx.beginPath();ctx.moveTo(-tile*.10+bend,tile*.19);ctx.lineTo(-tile*.19,tile*.12);ctx.lineTo(-tile*.16,tile*.045);ctx.strokeStyle="rgba(160,225,255,.68)";ctx.lineWidth=px(.025);ctx.stroke()}
          }
        }finally{ctx.restore()}
      }
      if(active){
        ctx.fillStyle="#79c7f4";ctx.beginPath();ctx.arc(cx,cy,tile*.075,0,Math.PI*2);ctx.fill();
        ctx.fillStyle="#ecfaff";ctx.beginPath();ctx.arc(cx,cy,tile*.028,0,Math.PI*2);ctx.fill();
      }
    }
    // Same distinction as the staged spike mechanism: two safe dots,
    // four active bars plus the unchanged near-player text warning.
    ctx.fillStyle=active?col:P.green;
    for(let i=0;i<(active?4:2);i++)ctx.fillRect(s.x+tile*(.34+i*.085),s.y+tile*.91,px(.05),px(active?.04:.025));
    return true;
  }catch(_){return false}finally{ctx.restore()}
}
// R286: retain readable artist hardware when an animated spike frame is unavailable.
// The static raised spikes are never shown during the safe cycle.
function r286DrawSpikeBackup(s,active,still){
  const art=active?lostSizzlerPixelAssets.hazardSpikesR286:lostSizzlerPixelAssets.hazardHole;
  if(!art?.complete||!art.naturalWidth||!art.naturalHeight)return false;
  const t=C.tile;
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();
    ctx.globalAlpha=1;
    ctx.drawImage(art,Math.round(s.x+t*.08),Math.round(s.y+t*.08),Math.round(t*.84),Math.round(t*.84));
    r292SpikeAssembly(s,active,still,active?3:0);
    ctx.strokeStyle=active?P.red:P.green;ctx.lineWidth=active?2:1;
    ctx.strokeRect(s.x+2,s.y+2,t-4,t-4);
    return true;
  }catch(_){return false}finally{ctx.restore()}
}
function r292SpikeAssembly(s,active,still,frame){
  const t=C.tile,x=Math.round(s.x),y=Math.round(s.y),cx=x+t*.5,cy=y+t*.5,extension=active?[0,.32,.68,1][Math.max(0,Math.min(3,Math.floor(Number(frame)||0)))]:0;
  ctx.save();try{
    ctx.beginPath();ctx.rect(x,y,t,t);ctx.clip();ctx.shadowBlur=0;
    // Side rails and chamfered retaining blocks, outside the authored spike cells.
    for(const side of [-1,1]){
      const rail=cx+side*t*.417;
      ctx.fillStyle="#242129";ctx.fillRect(rail-t*.038,y+t*.175,t*.076,t*.65);
      ctx.fillStyle="#847969";ctx.fillRect(rail-t*.026,y+t*.18,Math.max(1,t*.022),t*.63);
      ctx.fillStyle="#514d49";ctx.fillRect(rail+t*.014,y+t*.20,Math.max(1,t*.023),t*.59);
      for(const u of [.25,.50,.75]){
        ctx.fillStyle="#312d2c";ctx.fillRect(rail-t*.057,y+t*u-t*.044,t*.114,t*.088);
        ctx.fillStyle="#a19683";ctx.fillRect(rail-t*.039,y+t*u-t*.033,t*.078,Math.max(1,t*.025));
      }
    }
    // Narrow top and bottom collars frame the moving grate without hiding its art.
    for(const side of [-1,1]){
      const yy=cy+side*t*.414;
      ctx.strokeStyle="#2b2829";ctx.lineWidth=Math.max(1,t*.05);ctx.beginPath();ctx.moveTo(x+t*.22,yy);ctx.lineTo(x+t*.78,yy);ctx.stroke();
      ctx.strokeStyle="#817563";ctx.lineWidth=Math.max(1,t*.018);ctx.beginPath();ctx.moveTo(x+t*.24,yy-t*.023);ctx.lineTo(x+t*.76,yy-t*.023);ctx.stroke();
    }
    if(extension>0){
      ctx.globalAlpha*=.22+.24*extension;ctx.strokeStyle="#ead9b4";ctx.lineWidth=Math.max(1,t*.024);
      for(const side of [-1,1]){const xx=cx+side*t*.417;ctx.beginPath();ctx.moveTo(xx,y+t*(.30-.10*extension));ctx.lineTo(xx,y+t*(.48+.12*extension));ctx.stroke()}
    }
  }finally{ctx.restore()}
}
function r288DrawSpikeMechanism(s,image,active,still,frame){
  if(!image?.complete||!image.naturalWidth||!image.naturalHeight)return false;
  const t=C.tile,x=Math.round(s.x),y=Math.round(s.y),p=n=>Math.round(t*n);
  ctx.save();try{
    ctx.beginPath();ctx.rect(x,y,t,t);ctx.clip();
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;ctx.globalAlpha=1;
    // Stone-cut recess and metal rim around the original artist animation.
    ctx.fillStyle="rgba(13,12,16,.72)";ctx.fillRect(x+p(.06),y+p(.06),p(.88),p(.89));
    ctx.fillStyle="#4f4942";ctx.fillRect(x+p(.08),y+p(.08),p(.84),Math.max(1,p(.055)));
    ctx.fillRect(x+p(.08),y+p(.13),Math.max(1,p(.04)),p(.75));
    ctx.fillStyle="#252329";ctx.fillRect(x+p(.08),y+p(.88),p(.84),Math.max(1,p(.045)));
    const inset=p(.12),size=t-inset*2;
    ctx.drawImage(image,x+inset,y+inset,size,size);
    // Four rivets anchor the mechanism to the dungeon floor.
    for(const [u,v] of [[.13,.13],[.82,.13],[.13,.82],[.82,.82]]){
      const bx=x+p(u),by=y+p(v),w=Math.max(2,p(.055));
      ctx.fillStyle="#24242a";ctx.fillRect(bx,by,w+1,w+1);
      ctx.fillStyle="#978d7d";ctx.fillRect(bx,by,w,Math.max(1,p(.026)));
    }
    r292SpikeAssembly(s,active,still,frame);
    // State indicator is integrated into the metalwork, not a luminous
    // full-square overlay. Active has four bars; safe has two dots.
    ctx.fillStyle=active?P.red:P.green;
    const count=active?4:2;
    for(let n=0;n<count;n++)ctx.fillRect(x+p(.35+n*.08),y+p(.91),Math.max(1,p(.045)),Math.max(1,p(active?.04:.025)));
    if(active&&!still&&frame>0){
      // Bright stationary steel catch-light, only while the authored
      // rising/extended frame is displayed. No invented damage timing.
      ctx.globalAlpha=.22;ctx.fillStyle="#e8dac1";
      ctx.fillRect(x+p(.09),y+p(.19),Math.max(1,p(.025)),p(.47));
      ctx.globalAlpha=1;
    }
    return true;
  }catch(_){return false}finally{ctx.restore()}
}
function drawTraps(){
  const now=performance.now(),still=dungeonReducedMotion()||dungeonRenderQuality()!=="rich",spikeFrames=lostSizzlerPixelAssets.spikeTrapFrames||[],spikeArtReady=spikeFrames.length===4&&spikeFrames.every(image=>image?.complete&&image.naturalWidth>0);
  for(const t of host.traps||[]){
    if(!visibleTo(focus,t.x,t.y))continue;
    const s=ws(t.x,t.y),active=SYS.trapActive(t,now),col=t.kind==="fire"?P.orange:t.kind==="shock"?P.cyan:P.red;
    if(t.kind==="spike"&&spikeArtReady&&r288DrawSpikeMechanism(s,spikeFrames[r286SpikeFrame(t,now,active,still)],active,still,r286SpikeFrame(t,now,active,still))){/* Original timed artist animation in recessed housing. */}
    else if(t.kind==="spike"&&r286DrawSpikeBackup(s,active,still)){/* Artist backup, same authoritative cycle. */}
    else if(r286DrawElementTrap(t,s,active,still,now,col)){/* Element-specific hardware and active effect. */}
    else{
      ctx.save();ctx.globalAlpha=active?1:.38;ctx.strokeStyle=active?col:P.green;ctx.fillStyle=active?col:P.green;ctx.lineWidth=active?3:1.5;
      if(t.kind==="spike"){for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(s.x+5+i*7,s.y+C.tile-5);ctx.lineTo(s.x+9+i*7,s.y+8);ctx.lineTo(s.x+13+i*7,s.y+C.tile-5);ctx.stroke()}}
      else{ctx.strokeRect(s.x+5,s.y+5,C.tile-10,C.tile-10);ctx.beginPath();ctx.moveTo(s.x+6,s.y+6);ctx.lineTo(s.x+C.tile-6,s.y+C.tile-6);ctx.moveTo(s.x+C.tile-6,s.y+6);ctx.lineTo(s.x+6,s.y+C.tile-6);ctx.stroke()}
      ctx.globalAlpha=1;ctx.fillStyle=active?col:P.green;ctx.fillRect(s.x+3,s.y+3,6,3);ctx.restore();
    }
    if(md(t,focus)<=2)label(`${t.kind.toUpperCase()} TRAP — ${active?"ACTIVE":"SAFE CYCLE"}`,s,active?col:P.green)
  }
}
// R242: artist-created stone, rolling movement tied to the canonical trap timer.
function r242BoulderAngle(b,reduced=false){
  if(reduced||Number(b.warningMs)>0||!b.target)return 0;
  const remaining=Math.abs(Number(b.target.x)-Number(b.x))+Math.abs(Number(b.target.y)-Number(b.y));
  if(!Number.isFinite(remaining))return 0;
  const duration=Math.max(1,Number(b.stepMs)||155),phase=1-Math.max(0,Math.min(1,(Number(b.moveMs)||0)/duration));
  return ((-remaining+phase)*2.35)*(b.dx||b.dy||1);
}
// Directional warning and rotating stone fragments are presentation only.
function r294BoulderVisualPhase(b){
  const dx=Math.sign(Number(b.dx)||0),dy=Math.sign(Number(b.dy)||0);
  const duration=Math.max(1,Number(b.stepMs)||155);
  return {dx,dy,progress:1-Math.max(0,Math.min(1,(Number(b.moveMs)||0)/duration)),
    warning:Math.max(0,Math.min(1,(Number(b.warningMs)||0)/1000))};
}
function r294DrawBoulderWarning(s,b,still,now){
  const t=C.tile,m=r294BoulderVisualPhase(b);
  if(!m.warning||(!m.dx&&!m.dy))return false;
  const cx=s.x+t*.5,cy=s.y+t*.5,dx=m.dx,dy=m.dy;
  const pulse=still?1:.74+.26*Math.sin(Math.max(0,Number(now)||0)/75);
  ctx.save();try{
    ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();ctx.shadowBlur=0;
    // Two warning chevrons flank the boulder footprint, pointing along its lane.
    for(const side of [-1,1]){
      const x=cx-dy*side*t*.39,y=cy+dx*side*t*.39;
      ctx.beginPath();ctx.moveTo(x-dx*t*.20+dy*t*.075,y-dy*t*.20-dx*t*.075);
      ctx.lineTo(x+dx*t*.20,y+dy*t*.20);
      ctx.lineTo(x-dx*t*.20-dy*t*.075,y-dy*t*.20+dx*t*.075);
      ctx.lineWidth=Math.max(2,t*.095);ctx.strokeStyle="#25190f";ctx.globalAlpha=1;ctx.stroke();
      ctx.lineWidth=Math.max(1,t*.041);ctx.strokeStyle="#ffca73";ctx.globalAlpha=pulse;ctx.stroke();
    }
    // Static countdown strip beneath the rock; motion-reduced mode retains it.
    ctx.globalAlpha=1;ctx.fillStyle="#25190f";ctx.fillRect(s.x+t*.14,s.y+t*.88,t*.72,t*.075);
    ctx.fillStyle="#f4b861";ctx.fillRect(s.x+t*.16,s.y+t*.897,t*.68*m.warning,t*.04);
    return true;
  }finally{ctx.restore()}
}
function r294DrawBoulderChips(cx,cy,t,b,still,rich){
  const m=r294BoulderVisualPhase(b);
  if(still||!rich||m.warning||(!m.dx&&!m.dy))return false;
  ctx.save();try{
    ctx.shadowBlur=0;ctx.globalCompositeOperation="source-over";
    for(let i=0;i<4;i++){
      const age=(m.progress+i*.23)%1,side=(i%2?1:-1)*t*(.13+age*.10),distance=t*(.23+age*.31);
      const x=cx-m.dx*distance-m.dy*side,y=cy-m.dy*distance+m.dx*side+t*.20;
      const size=Math.max(1,t*(.052-age*.025));
      ctx.save();try{
        ctx.translate(Math.round(x),Math.round(y));ctx.rotate(i*1.7+age*2);
        ctx.globalAlpha=Math.sin(Math.PI*age)*.76;
        ctx.fillStyle=i%2?"#a49783":"#675e54";ctx.beginPath();
        ctx.moveTo(-size,0);ctx.lineTo(0,-size*.72);ctx.lineTo(size*.70,size*.35);ctx.lineTo(-size*.35,size*.70);ctx.closePath();ctx.fill();
      }finally{ctx.restore()}
    }
    return true;
  }finally{ctx.restore()}
}
// R326: the physical boulder corridor is derived only from its canonical lane.
function r326BoulderRoute(b){
  if(!b?.start||!b?.end)return [];
  const {x,y}=b.start,ex=b.end.x,ey=b.end.y;
  if(![x,y,ex,ey].every(Number.isSafeInteger))return [];
  const dx=Math.sign(ex-x),dy=Math.sign(ey-y),length=Math.abs(ex-x)+Math.abs(ey-y);
  if((dx&&dy)||length<1||length>64)return [];
  return Array.from({length:length+1},(_,i)=>({x:x+dx*i,y:y+dy*i,dx,dy,endpoint:i===0?-1:i===length?1:0,
    impact:Boolean(b.cleared&&b.target?.x===x+dx*i&&b.target?.y===y+dy*i)}));
}
function r326DrawBoulderRouteCell(s,q,b){
  const t=C.tile;
  ctx.save();try{
    ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();
    ctx.translate(s.x+t*.5,s.y+t*.5);if(q.dy)ctx.rotate(Math.PI/2);
    ctx.shadowBlur=0;ctx.imageSmoothingEnabled=false;
    const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x*t,y*t,w*t,h*t)};
    // Broad worn flagstone strip and paired recessed rails, not a new walkable surface.
    rect("rgba(34,29,26,.40)",-.5,-.26,1,.52);
    for(const side of [-1,1]){
      const y=side*.22;
      rect("#302b28",-.5,y-.045,1,.09);
      rect("#796b58",-.5,y-.027,1,.032);
      rect("#211f20",-.5,y+.020,1,.025);
      rect("#a6987e",-.06,y-.022,.05,.028);
    }
    for(const i of [-1,0,1]){
      const x=i*.26;
      rect("rgba(131,114,90,.35)",x,-.07,.10,.035);
      rect("rgba(20,19,19,.35)",x+.05,.09,.08,.025);
    }
    if(q.endpoint){
      // Both ends are equivalent: triggerBoulder chooses the far end at runtime.
      ctx.scale(q.endpoint===-1?1:-1,1);
      rect("#2a2828",-.48,-.46,.36,.92);
      rect("#70675b",-.46,-.44,.31,.09);
      rect("#4b4540",-.46,.35,.31,.09);
      rect("#141318",-.43,-.29,.23,.58);
      for(const y of [-.32,.27]){
        rect("#77746d",-.44,y,.32,.055);rect("#b1a18a",-.37,y+.01,.04,.035);
      }
      rect("#57514b",-.16,-.35,.06,.70);
      if(b.warningMs>0&&b.x===q.x&&b.y===q.y){
        rect("#b88c42",-.13,-.30,.055,.10);rect("#b88c42",-.13,.20,.055,.10);
      }
      if(q.impact){
        // Settled rubble remains visual-only so cleared routes remain traversable.
        for(const [x,y,w,h] of [[-.19,-.20,.14,.13],[-.08,.06,.16,.10],[.07,-.10,.12,.12],[-.29,.16,.12,.10]]){
          rect("#4d4841",x,y,w,h);rect("#928678",x,y,w*.72,h*.31);
        }
      }
    }
  }finally{ctx.restore()}
}
function r326DrawBoulderRoute(b){
  for(const q of r326BoulderRoute(b)){
    if(!tileInRenderView(q.x,q.y,1)||!visibleTo(focus,q.x,q.y))continue;
    r326DrawBoulderRouteCell(ws(q.x,q.y),q,b);
  }
}
// R339: the live danger lane and nearby lateral exits use the actual
// boulder heading, remaining route and canonical player walkability.
function r339BoulderGuidance(b,w,h,p){
  if(!b?.active||!b.triggered||b.cleared||!p||!w||!h)return {lane:[],exits:[]};
  const dx=b.dx,dy=b.dy;if(!Number.isInteger(dx)||!Number.isInteger(dy)||Math.abs(dx)+Math.abs(dy)!==1)return {lane:[],exits:[]};
  const lane=r326BoulderRoute(b).filter(q=>(q.x-b.x)*dx+(q.y-b.y)*dy>=0&&(b.target?.x-q.x)*dx+(b.target?.y-q.y)*dy>=0);
  if(!lane.length||!lane.some(q=>q.x===b.x&&q.y===b.y))return {lane:[],exits:[]};
  const onLane=lane.some(q=>q.x===p.x&&q.y===p.y);
  if(!onLane)return {lane,exits:[]};
  const occupied=(x,y)=>(h.enemies||[]).some(e=>e.alive&&e.x===x&&e.y===y)||(h.blockingDecor||[]).some(o=>!o.destroyed&&Number(o.hp??1)>0&&o.x===x&&o.y===y)||(h.traps||[]).some(o=>o.active!==false&&o.x===x&&o.y===y)||(h.chests||[]).some(o=>o.active&&o.x===x&&o.y===y)||(h.hazardRooms||[]).some(o=>(o.cells||[]).some(c=>c.x===x&&c.y===y));
  const exits=[-1,1].map(n=>({x:p.x-dy*n,y:p.y+dx*n})).filter(q=>W.playerWalkable(w.map,q.x,q.y,h)&&!occupied(q.x,q.y)&&!lane.some(c=>c.x===q.x&&c.y===q.y));
  return {lane,exits};
}
function r339DrawBoulderGuidance(b){
  const {lane,exits}=r339BoulderGuidance(b,world,host,focus),t=C.tile;
  if(!lane.length)return;
  ctx.save();try{
    ctx.shadowBlur=0;ctx.lineWidth=Math.max(1,t*.045);
    for(const q of lane){
      if(!tileInRenderView(q.x,q.y,1)||!visibleTo(focus,q.x,q.y))continue;
      const s=ws(q.x,q.y),x=s.x+t*.5,y=s.y+t*.5,dx=b.dx,dy=b.dy;
      ctx.strokeStyle=b.warningMs>0?"#d8a35e":"#b96c50";
      ctx.beginPath();ctx.moveTo(x-dx*t*.18-dy*t*.12,y-dy*t*.18+dx*t*.12);ctx.lineTo(x+dx*t*.16,y+dy*t*.16);ctx.lineTo(x-dx*t*.18+dy*t*.12,y-dy*t*.18-dx*t*.12);ctx.stroke();
    }
    for(const q of exits){
      if(!tileInRenderView(q.x,q.y,1)||!visibleTo(focus,q.x,q.y))continue;
      const s=ws(q.x,q.y);ctx.strokeStyle="#99c5ba";ctx.strokeRect(s.x+t*.10,s.y+t*.10,t*.80,t*.80);
    }
  }finally{ctx.restore()}
  if(lane.some(q=>q.x===focus.x&&q.y===focus.y)){
    const s=ws(focus.x,focus.y),dir=exits.map(q=>q.x>focus.x?"EAST":q.x<focus.x?"WEST":q.y>focus.y?"SOUTH":"NORTH").join(" / ");
    label(dir?"LEAVE LANE — "+dir:"BOULDER LANE — KEEP MOVING",{x:s.x,y:s.y+t+12},P.gold);
  }
}
function drawBoulderTrap(){
  const b=host.boulderTrap;if(!b)return;r326DrawBoulderRoute(b);r339DrawBoulderGuidance(b);if(b.cleared||(!b.active&&!b.triggered)||!tileInRenderView(b.x,b.y,2)||!visibleTo(focus,b.x,b.y))return;
  const s=ws(b.x,b.y),tile=C.tile,cx=s.x+tile/2,cy=s.y+tile/2,warning=b.warningMs>0,reduced=dungeonReducedMotion(),rich=dungeonRenderQuality()==="rich",art=lostSizzlerPixelAssets.boulderR242;
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;ctx.fillStyle="rgba(0,0,0,.45)";ctx.beginPath();ctx.ellipse(cx,cy+tile*.27,tile*.37,tile*.12,0,0,Math.PI*2);ctx.fill();
    if(!warning&&!reduced){
      const progress=1-Math.max(0,Math.min(1,(Number(b.moveMs)||0)/Math.max(1,Number(b.stepMs)||155)));
      r292DrawBoulderDust(cx,cy,tile,Number(b.dx)||0,Number(b.dy)||0,progress);
      r294DrawBoulderChips(cx,cy,tile,b,reduced,rich);
    }
    ctx.translate(cx,cy);ctx.rotate(r242BoulderAngle(b,reduced));
    const size=Math.round(tile*.84);
    ctx.shadowColor=warning?P.red:"#3c312c";ctx.shadowBlur=warning?12:2;
    let drawn=false;
    if(art?.complete&&art.naturalWidth===29&&art.naturalHeight===27){try{const h=Math.round(size*27/29);ctx.drawImage(art,-size/2,-h/2,size,h);drawn=true}catch(_){}}
    if(!drawn){ctx.fillStyle="#403b44";ctx.beginPath();ctx.arc(0,0,size*.43,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#817887";ctx.lineWidth=2;ctx.stroke();ctx.fillStyle="#242029";ctx.fillRect(-size*.2,-size*.2,size*.18,size*.13)}
  }finally{ctx.restore()}
  if(warning)r294DrawBoulderWarning(s,b,reduced||!rich,performance.now());
  if(md(b,focus)<=4)label(warning?"BOULDER — MOVE!":"ROLLING BOULDER",s,P.red)
}

function merchantVisual(t){
  const id=String(t?.stage7NpcId||""),entrance=t?.shopType==="entrance";
  if(id==="quartermaster_bex")return{skin:"#bd8b68",hair:"#34231e",coat:"#3e6370",trim:P.cyan,apron:"#233b43",prop:"pack"};
  if(id==="collector_nix")return{skin:"#a97861",hair:"#17131a",coat:"#56355f",trim:P.purple,apron:"#2f2036",prop:"relic"};
  if(id==="archivist_orin")return{skin:"#c59a7b",hair:"#6b625b",coat:"#61583c",trim:P.gold,apron:"#343327",prop:"book"};
  return{skin:"#b88969",hair:"#302327",coat:entrance?"#365b68":"#5b4537",trim:entrance?P.cyan:P.gold,apron:"#2a2528",prop:"pack"}
}
// R416: compact, non-flashing service/quest marker; never enqueue an overhead text label.
function merchantInteractionLabel(t){
  return Boolean(t.v142Alchemist||String(t.title||"").includes("ALCHEMIST"))?"A":"$";
}
// R510: two inlaid brass corners at boot level. Never paint text or a
// badge over the actor. Collect adjacent actions only for this camera.
function r416NpcMarker(s,col,glyph,npc,hints,action){
  const unit=Math.max(1,Math.round(C.tile/21)),left=Math.round(s.x)+unit,right=Math.round(s.x)+C.tile-unit,y=Math.round(s.y)+C.tile-unit;
  ctx.save();try{
    ctx.shadowBlur=0;ctx.globalAlpha=1;
    for(const shadow of [1,0]){
      ctx.fillStyle=shadow?"#1d1313":col;
      for(const x of [left,right-4*unit]){
        ctx.fillRect(x,y-unit+shadow,4*unit,unit);
        ctx.fillRect(x+(x===left?0:3*unit),y-3*unit+shadow,unit,2*unit);
      }
      // Keep the centre clear even when the player approaches from below.
      const accents=glyph==="?"?2:glyph==="!"||glyph==="…"?1:0;
      for(let i=0;i<accents;i++){
        for(const x of [left,right-unit])ctx.fillRect(x,y-(5+i*2)*unit+shadow,unit,unit);
      }
    }
  }finally{ctx.restore()}
  if(!hints||mode!=="playing"||md(npc,focus)!==1||s.x+C.tile<=view.x||s.x>=view.x+view.w||s.y+C.tile<=view.y||s.y>=view.y+view.h)return;
  const dx=npc.x-focus.x,dy=npc.y-focus.y;
  const verb=action||({"!":"Quest","?":"Reward","…":"Progress","$":"Trade",A:"Brew"})[glyph]||"Talk";
  hints.push({arrow:dx<0?"←":dx>0?"→":dy<0?"↑":"↓",verb,col,s});
}
function r510DrawDirections(hints,p){
  if(!hints.length)return;
  const hero=ws(p.rx??p.x,p.ry??p.y),size=Math.round(Math.max(14,Math.min(23,view.w/20,view.h/9)));
  const pad=Math.ceil(size*.65),height=size+pad,mid=view.x+view.w/2;
  ctx.save();try{
    ctx.font="bold "+size+"px system-ui, sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.shadowBlur=0;
    const labels=hints.map(h=>h.arrow+" "+h.verb),widths=labels.map(t=>Math.ceil(ctx.measureText(t).width)+pad*2);
    const width=widths.reduce((a,b)=>a+b,0);
    if(width>view.w-2*pad)return;
    const blocked=s=>s.x+C.tile>mid-width/2&&s.x<mid+width/2&&s.y+C.tile>top&&s.y-C.tile*.55<top+height;
    let top=view.y+view.h-height-pad;
    if(blocked(hero)||hints.some(h=>blocked(h.s)))top=view.y+pad;
    if(blocked(hero)||hints.some(h=>blocked(h.s)))return;
    const x=Math.round(mid-width/2);
    ctx.fillStyle="rgba(18,13,20,.92)";ctx.fillRect(x,top,width,height);
    ctx.fillStyle="#ad8253";ctx.fillRect(x,top,width,1);ctx.fillRect(x,top+height-1,width,1);
    let cursor=x;
    for(let i=0;i<labels.length;i++){
      ctx.fillStyle=hints[i].col;ctx.fillText(labels[i],cursor+widths[i]/2,top+height/2);cursor+=widths[i];
    }
  }finally{ctx.restore()}
}
// R286: original 0x72 DungeonTileset II v1.7 sprite sheet (CC0).
// Source coordinates are the artist's tile_list_v1.7 entries. No entity state,
// interactions, collision, animation timers or world generation are changed.
function r286NpcArtistRole(t){
  if(t?.v142Alchemist||String(t?.title||"").includes("ALCHEMIST"))return "alchemist";
  switch(String(t?.stage7NpcId||"")){
    case "quartermaster_bex":return "bex";
    case "collector_nix":return "nix";
    case "archivist_orin":return "orin";
    default:return "merchant";
  }
}
// R295: presentation-only scout motion, kept outside saved gameplay state.
const r295ScoutMotion=new WeakMap();
function r295RecordScoutMotion(scout,fromX,fromY,toX,toY,now){
  if(!scout||typeof scout!=="object"||![fromX,fromY,toX,toY,now].every(Number.isFinite))return false;
  const dx=toX-fromX,dy=toY-fromY;
  if(!dx&&!dy)return false;
  const previous=r295ScoutMotion.get(scout),continuous=previous&&now>=previous.at&&now-previous.at<240;
  r295ScoutMotion.set(scout,{dx,dy,at:now,gaitAt:continuous?previous.gaitAt:now});return true;
}
if(typeof window!=="undefined")window.CCGRecordScoutMotion=r295RecordScoutMotion;
function r295NpcPose(t,role,following,now,still,target){
  const time=Math.max(0,Number(now)||0),seed=String(t.id||t.stage7NpcId||role).length%4;
  const last=role==="scout"&&following?r295ScoutMotion.get(t):null;
  const age=last?time-last.at:Infinity,moving=Boolean(last&&age>=0&&age<240);
  const frame=still?0:moving?Math.floor(Math.max(0,time-last.gaitAt)/60)%4:(Math.floor(time/280)+seed)%4;
  const flip=moving&&last.dx!==0?last.dx<0:Number.isFinite(target?.x)&&Number.isFinite(t.x)&&target.x<t.x;
  // Keep the sprite in its canonical cell; movement changes gait, not collision.
  return {moving,frame,flip,bob:still||!moving?0:[0,-1,-2,-1][frame]};
}
function drawR286NpcArtist(t,s,col,role,walking=false){
  const art=typeof lostSizzlerPixelAssets!=="undefined"?lostSizzlerPixelAssets.npcArtistR286:null;
  if(!art?.complete||art.naturalWidth!==512||art.naturalHeight!==512)return false;
  const rows={bex:68,nix:292,orin:164,alchemist:132,merchant:260,scout:36};
  if(!Object.hasOwn(rows,role))return false;
  const still=(typeof dungeonReducedMotion==="function"&&dungeonReducedMotion())||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich");
  const target=typeof focus!=="undefined"?focus:null,pose=r295NpcPose(t,role,walking,performance.now(),still,target);
  const sx=(pose.moving?192:128)+16*pose.frame,sy=rows[role],height=Math.max(1,Math.round(C.tile*1.45)),width=Math.max(1,Math.round(height*16/28));
  const x=Math.round(s.x+(C.tile-width)/2),y=Math.round(s.y+C.tile-2-height+pose.bob*C.tile/42),cx=s.x+C.tile/2;
  const flip=pose.flip;
  ctx.save();
  try{
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    // Ground the authored NPC at every tile scale; do not tint the entire
    // character in the role colour. Keep labels and identity untouched.
    ctx.fillStyle="rgba(0,0,0,.24)";ctx.beginPath();ctx.ellipse(cx,s.y+C.tile-3,C.tile*.34,C.tile*.115,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="rgba(0,0,0,.41)";ctx.beginPath();ctx.ellipse(cx,s.y+C.tile-3,C.tile*.24,C.tile*.065,0,0,Math.PI*2);ctx.fill();
    ctx.shadowColor=col;ctx.shadowBlur=0;
    if(flip){ctx.translate(x+width,y);ctx.scale(-1,1);ctx.drawImage(art,sx,sy,16,28,0,0,width,height)}
    else ctx.drawImage(art,sx,sy,16,28,x,y,width,height);
    return true;
  }catch(_){return false}finally{ctx.restore()}
}
// R381: original pixel characters for every current merchant and named questgiver.
// Identity is selected by the contract giver's name, never its current task.
const R381_NPC_DESIGNS=Object.freeze({
 merchant:["#784a31","#caa05e","#36262b","pack"],
 bex:["#40596a","#a5c4cb","#4a322b","armour"],
 nix:["#563b66","#c9a2d9","#24202e","relic"],
 orin:["#71634b","#dbcf9f","#aaa297","book"],
 alchemist:["#45594d","#add3a3","#413c3f","flask"],
 scout:["#34665a","#91d6a2","#382923","scout"],
 mara:["#6b4b40","#d0a475","#502a22","shield"],
 elara:["#4b5576","#c6cfee","#322638","scroll"],
 garrick:["#565b60","#d0b17e","#785042","sword"],
 rowan:["#857c69","#eee2be","#615449","hood"],
 bram:["#785039","#dca26b","#69402b","hammer"],
 tamsin:["#3e485d","#a3b8c6","#25232b","cloak"],
 osric:["#64603e","#d2c37f","#9b8b77","staff"]
});
const R381_QUEST_ART=Object.freeze({"MARA STONEWARD":"mara","ELARA QUILL":"elara","GARRICK ASH":"garrick","SISTER ROWAN":"rowan","BRAM COPPERHAND":"bram","TAMSIN VEIL":"tamsin","OSRIC FEN":"osric"});
function r381NpcCell(role,moving,frame){
 const design=R381_NPC_DESIGNS[role];if(!Object.hasOwn(R381_NPC_DESIGNS,role))return null;
 const [coat,trim,hair,prop]=design,width=24,height=32,pixels=new Uint8Array(width*height),colours=["","#181820","#39303a",coat,trim,hair,"#bb8a68","#e4b894","#f3dfb2","#806044","#b4cfbd","#dc9d54","#493329"],f=Math.max(0,Math.min(3,Math.floor(Number(frame)||0))),step=moving?[0,1,0,-1][f]:0,gesture=moving?0:[0,0,1,0][f];
 const put=(x,y,c)=>{if(x>=0&&x<width&&y>=0&&y<height)pixels[y*width+x]=c};
 const rect=(x,y,w,h,c)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)put(i,j,c)};
 const poly=(pts,c)=>{for(let y=0;y<height;y++)for(let x=0;x<width;x++){let inside=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a[1]>y+.5)!==(b[1]>y+.5)&&x+.5<(b[0]-a[0])*(y+.5-a[1])/(b[1]-a[1])+a[0])inside=!inside}if(inside)put(x,y,c)}};
 // Independently articulated feet and a layered tunic, with transparent outline.
 for(const [x,dy] of [[7,step],[13,-step]]){rect(x,23,4,5+dy,1);rect(x+1,24,2,3+dy,2);rect(x-1,27+dy,6,3,1);rect(x,27+dy,4,1,9)}
 poly([[8,11],[16,11],[19,14],[19,22],[17,25],[7,25],[5,22],[5,14]],1);
 rect(8,12,8,11,3);rect(8,12,2,10,4);rect(14,13,2,10,2);
 rect(7,20,10,2,12);rect(11,20,2,2,11);
 rect(5,14,3,7,3);rect(16,14,3,7,3);rect(5,20,3,2,6);rect(16,20-gesture,3,2,7);
 poly([[8,3],[15,3],[18,6],[18,11],[15,13],[9,13],[6,10],[6,6]],1);
 rect(8,5,8,7,6);rect(9,5,6,2,7);rect(7,3,10,4,5);rect(7,6,2,3,5);rect(15,6,2,3,5);
 rect(9,8,2,1,1);rect(14,8,2,1,1);rect(11,11,3,1,12);
 if(prop==="pack"){rect(2,14,5,10,1);rect(3,15,3,7,9);rect(3,17,3,2,11);rect(8,15,8,5,9);rect(9,15,6,1,4)}
 if(prop==="armour"){rect(4,12,5,5,1);rect(15,12,5,5,1);rect(5,13,3,2,4);rect(16,13,3,2,4);rect(10,14,4,5,10);rect(10,3,4,2,4)}
 if(prop==="relic"){poly([[20,13-gesture],[23,18-gesture],[20,23-gesture],[17,18-gesture]],1);poly([[20,15-gesture],[22,18-gesture],[20,21-gesture],[18,18-gesture]],4);put(20,17-gesture,8);rect(7,4,10,2,4)}
 if(prop==="book"){rect(8,10,8,3,5);rect(9,11,6,3,8);rect(17,16-gesture,6,8,1);rect(18,17-gesture,4,6,8);rect(19,18-gesture,3,1,9);rect(19,21-gesture,2,1,9)}
 if(prop==="flask"){poly([[7,3],[12,0],[17,3],[18,6],[6,6]],1);rect(8,3,8,2,4);rect(19,14-gesture,2,4,8);poly([[19,17-gesture],[22,20-gesture],[22,24-gesture],[17,24-gesture],[17,20-gesture]],1);rect(18,20-gesture,3,3,10);put(19,20-gesture,8)}
 if(prop==="scout"){rect(7,3,10,3,3);rect(7,5,10,1,4);rect(2,14,4,9,9);rect(10,15,4,4,1);rect(11,16,2,2,10);rect(18,18-gesture,3,5,9)}
 if(prop==="shield"){rect(7,3,10,2,5);rect(5,5,4,7,5);rect(16,5,3,7,5);poly([[2,13],[9,13],[10,19],[6,25],[2,21]],1);poly([[3,14],[8,14],[8,19],[6,23],[3,20]],4);rect(5,15,2,6,3);rect(3,17,5,2,3)}
 if(prop==="scroll"){rect(6,4,4,9,5);rect(15,4,3,10,5);rect(7,2,10,2,4);rect(18,13-gesture,4,10,1);rect(19,14-gesture,2,8,8);rect(18,15-gesture,4,1,11)}
 if(prop==="sword"){rect(9,2,6,2,4);rect(9,10,6,3,5);rect(4,13,5,5,4);rect(15,13,5,5,4);rect(20,5-gesture,2,15,1);rect(20,5-gesture,1,12,10);rect(18,18-gesture,5,2,11)}
 if(prop==="hood"){poly([[12,1],[18,5],[19,13],[16,14],[16,7],[8,7],[8,14],[5,13],[6,5]],4);rect(10,14,4,7,8);rect(11,15,2,4,11);rect(10,16,4,1,11)}
 if(prop==="hammer"){rect(8,2,8,3,5);rect(8,10,8,4,5);rect(8,11,8,1,9);rect(18,10-gesture,2,14,9);rect(15,8-gesture,8,5,1);rect(16,9-gesture,6,3,10);rect(8,16,8,4,9)}
 if(prop==="cloak"){poly([[12,0],[18,4],[20,13],[18,19],[20,26],[15,25],[14,12],[15,7],[9,7],[10,12],[9,25],[3,26],[5,19],[4,13],[6,4]],3);rect(8,6,8,1,4);rect(18,19-gesture,5,2,10)}
 if(prop==="staff"){rect(8,10,8,4,5);rect(9,11,6,4,8);rect(20,5-gesture,2,24,9);rect(19,2-gesture,4,5,1);rect(20,3-gesture,2,3,11);rect(7,3,10,2,4)}
 return {width,height,pixels,colours};
}
const r381NpcCells=new Map();
function r381NpcCanvas(role,moving,frame){
 const key=[role,Boolean(moving),frame].join(":");if(r381NpcCells.has(key))return r381NpcCells.get(key);
 const cell=r381NpcCell(role,moving,frame);if(!cell||typeof document==="undefined")return null;
 const image=document.createElement("canvas");image.width=cell.width;image.height=cell.height;const c=image.getContext("2d");if(!c)return null;
 for(let y=0;y<cell.height;y++)for(let x=0;x<cell.width;x++){const i=cell.pixels[y*cell.width+x];if(i){c.fillStyle=cell.colours[i];c.fillRect(x,y,1,1)}}
 r381NpcCells.set(key,image);return image;
}
// Each dialogue owns a cropped copy. The cached animation frame stays
// untouched, and the speaker name is still the accessible text equivalent.
function r510Portrait(parent,name){
 const role=R381_QUEST_ART[name]||(name==="Master Garrick"?"garrick":null);
 if(!role)return;
 const frame=r381NpcCanvas(role,false,0);if(!frame)return;
 const face=document.createElement("canvas");face.width=face.height=20;
 const brush=face.getContext("2d");if(!brush)return;
 brush.drawImage(frame,2,0,20,20,0,0,20,20);
 face.className="r510-portrait";face.setAttribute("aria-hidden","true");parent.prepend(face);
}
function r381DrawNpc(t,s,col,role,walking=false){
 if(!Object.hasOwn(R381_NPC_DESIGNS,role))return false;
 const still=(typeof dungeonReducedMotion==="function"&&dungeonReducedMotion())||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich"),pose=r295NpcPose(t,role==="scout"?"scout":role,walking,performance.now(),still,typeof focus!=="undefined"?focus:null);
 const image=r381NpcCanvas(role,pose.moving,pose.frame);if(!image)return false;
 const height=Math.max(1,Math.round(C.tile*1.45)),width=Math.max(1,Math.round(height*24/32)),x=Math.round(s.x+(C.tile-width)/2),y=Math.round(s.y+C.tile-2-height+pose.bob*C.tile/42);
 ctx.save();try{
  ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;ctx.fillStyle="rgba(0,0,0,.41)";ctx.beginPath();ctx.ellipse(s.x+C.tile/2,s.y+C.tile-3,C.tile*.27,C.tile*.075,0,0,Math.PI*2);ctx.fill();
  if(pose.flip){ctx.translate(x+width,y);ctx.scale(-1,1);ctx.drawImage(image,0,0,width,height)}else ctx.drawImage(image,x,y,width,height);
  return true;
 }catch(_){return false}finally{ctx.restore()}
}
function drawMerchantNpc(t,s,col){
  if(r381DrawNpc(t,s,col,r286NpcArtistRole(t)))return;
  if(typeof drawR286NpcArtist==="function"&&drawR286NpcArtist(t,s,col,r286NpcArtistRole(t)))return;
  const v=merchantVisual(t),still=(typeof dungeonReducedMotion==="function"&&dungeonReducedMotion())||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich"),phase=still?0:performance.now()/420+(String(t.id||t.stage7NpcId||"shop").length*.7),bob=Math.round(Math.sin(phase)*.6),cx=s.x+C.tile/2,cy=s.y+C.tile/2+bob;
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.fillStyle="rgba(0,0,0,.42)";ctx.beginPath();ctx.ellipse(cx,s.y+C.tile-3,12,4,0,0,Math.PI*2);ctx.fill();ctx.translate(cx,cy);ctx.shadowColor=col;ctx.shadowBlur=still?0:8;
  // boots and legs
  px(0,0,-8,8,6,8,"#241d22");px(0,0,2,8,6,8,"#241d22");px(0,0,-9,14,8,3,"#100d11");px(0,0,1,14,8,3,"#100d11");
  // coat, apron and shoulders
  px(0,0,-10,-6,20,16,v.coat);px(0,0,-8,-3,16,13,v.apron);px(0,0,-13,-4,4,12,v.coat);px(0,0,9,-4,4,12,v.coat);
  px(0,0,-10,-6,20,3,v.trim);px(0,0,-2,-4,4,10,"#15151a");
  // head, ears, hair and face
  px(0,0,-7,-17,14,11,v.skin);px(0,0,-9,-14,2,5,v.skin);px(0,0,7,-14,2,5,v.skin);px(0,0,-8,-19,16,5,v.hair);px(0,0,-7,-16,3,3,v.hair);
  px(0,0,-4,-13,2,2,"#141116");px(0,0,3,-13,2,2,"#141116");px(0,0,-2,-8,5,1,"#51352d");
  // Merchant identity props prevent all shopkeepers reading as one generic figure.
  if(v.prop==="pack"){
    px(0,0,-15,-2,5,10,"#79552f");px(0,0,-16,0,2,6,"#b98b48");px(0,0,10,1,6,5,"#3b4650");px(0,0,12,-1,2,9,v.trim)
  }else if(v.prop==="relic"){
    ctx.save();ctx.shadowColor=P.purple;ctx.shadowBlur=still?0:10;ctx.fillStyle=P.purple;ctx.beginPath();ctx.moveTo(13,-3);ctx.lineTo(17,2);ctx.lineTo(13,8);ctx.lineTo(9,2);ctx.closePath();ctx.fill();ctx.restore();px(0,0,-14,1,5,7,"#6d4d32")
  }else{
    px(0,0,10,-2,7,11,"#765f39");px(0,0,11,-1,5,9,"#d6c997");px(0,0,12,1,3,1,"#6d5a3b");px(0,0,12,4,3,1,"#6d5a3b");px(0,0,-15,0,5,8,"#504737")
  }
  // Small service sigil at the belt.
  ctx.fillStyle=v.trim;ctx.fillRect(-3,5,6,5);ctx.fillStyle="#11131a";ctx.font='bold 5px "Courier New"';ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(t.shopType==="entrance"?"S":"$",0,8);
  ctx.restore()
}
// World markers are lightweight conversation cues, not speculative offers.
// The journal/map perform the real floor eligibility preview when opened;
// the renderer must never flood-fill a dungeon or compile a catalogue per frame.
function r492QuestNpcCue(runState,hostState,npc,kind){
  if(!runState||!npc||npc.active===false||runState.daily||runState.specialMode||runState.tutorial)return null;
  const resident=kind==="resident",floor=String(runState.floor),practice=!resident&&runState.tutorialSandbox&&runState.trainingChamber==="quest-basics"&&hostState.trainingFixture?.id==="quest-basics"&&npc.id===hostState.trainingFixture.npcId;
  if(resident?(!npc.active||runState.tutorialSandbox||!(hostState.r414Residents||[hostState.r383Resident]).includes(npc)):(npc!==hostState.r349Questgiver||runState.tutorialSandbox&&!practice||!practice&&runState.floor<2))return null;
  const key=resident?String(npc.contractKey||floor):floor,q=(resident?runState.r383ResidentContracts:runState.r349Contracts)?.[key];
  // A replacement NPC, or another resident sharing a legacy key, cannot
  // advertise the previous owner's progress or reward.
  if(q&&(q.r492Withdrawn||practice&&q.stat!=="shrines"||resident&&String(q.npcId)!==String(npc.id)||q.r492Giver?.id&&String(q.r492Giver.id)!==String(npc.id)))return null;
  if(q&&!q.claimed)return r349ContractProgress(runState,q,hostState)>=q.goal?"?":"…";
  if(q?.claimed&&(resident||practice||!q.r382Departed||(runState.r382ContractHistory?.[floor]||[]).length))return null;
  // Authored practice has one exact, cheaply verifiable target. A generated
  // floor's fresh offer remains unconfirmed until speaking or opening the
  // journal/map; show a neutral talk cue instead of a false exclamation.
  if(practice)return r492PracticeShrine(hostState,null)?.active===true?"!":"i";
  return "i";
}
function drawSpecialObjects(hints){
  const instructor=host.r413Instructor;
  if(run?.tutorialSandbox&&world?.r413Training&&instructor?.active&&visibleTo(focus,instructor.x,instructor.y)&&tileInRenderView(instructor.x,instructor.y,2)){
    const s=ws(instructor.x,instructor.y);
    if(!r381DrawNpc(instructor,s,P.gold,"garrick"))drawMerchantNpc(instructor,s,P.gold);
    if(md(instructor,focus)<=2)r416NpcMarker(s,P.gold,"i",instructor,hints,"Listen");
  }
  const questNpc=host.r349Questgiver;
  if(questNpc&&questNpc.active!==false&&(run?.floor>=2||run?.tutorialSandbox&&run.trainingChamber==="quest-basics")&&visibleTo(focus,questNpc.x,questNpc.y)&&tileInRenderView(questNpc.x,questNpc.y,2)){
    const spec=r349ContractSpec(run?.tutorialSandbox&&run.trainingChamber==="quest-basics"?5:run.floor),s=ws(questNpc.x,questNpc.y);
    if(!r381DrawNpc(questNpc,s,P.gold,R381_QUEST_ART[spec.name]||spec.role))if(!drawR286NpcArtist(questNpc,s,P.gold,spec.role))drawMerchantNpc(questNpc,s,P.gold);
    if(md(questNpc,focus)<=2){const cue=r492QuestNpcCue(run,host,questNpc,"quest");if(cue)r416NpcMarker(s,cue==="?"?P.green:P.gold,cue,questNpc,hints)}
  }
  for(const resident of host.r414Residents||[host.r383Resident].filter(Boolean))if(resident?.active&&visibleTo(focus,resident.x,resident.y)&&tileInRenderView(resident.x,resident.y,2)){
    const spec=r349ContractSpec(resident.contractFloor),s=ws(resident.x,resident.y);
    if(!r381DrawNpc(resident,s,P.green,R381_QUEST_ART[spec.name]||spec.role))drawMerchantNpc(resident,s,P.green);
    if(md(resident,focus)<=2){const cue=r492QuestNpcCue(run,host,resident,"resident");if(cue)r416NpcMarker(s,cue==="?"?P.green:P.gold,cue,resident,hints)}
  }
  const shops=host.shops?.length?host.shops:[host.trader].filter(Boolean);for(const t of shops)if(t?.active&&visibleTo(focus,t.x,t.y)){t.discovered=true;const s=ws(t.x,t.y),entrance=t.shopType==="entrance",col=entrance?P.cyan:P.gold;drawMerchantNpc(t,s,col);if(md(t,focus)<=2)r416NpcMarker(s,col,merchantInteractionLabel(t),t,hints)}
  for(const c of host.deathCaches||[])if(c.active&&visibleTo(focus,c.x,c.y)){const s=ws(c.x,c.y);ctx.save();ctx.fillStyle="#2a1c31";ctx.strokeStyle=P.red;ctx.lineWidth=2;ctx.shadowColor=P.red;ctx.shadowBlur=9;ctx.fillRect(s.x+5,s.y+8,C.tile-10,C.tile-12);ctx.strokeRect(s.x+5,s.y+8,C.tile-10,C.tile-12);ctx.fillStyle=P.white;ctx.fillRect(s.x+10,s.y+12,C.tile-20,3);ctx.fillStyle=P.red;ctx.fillRect(s.x+C.tile/2-2,s.y+18,4,5);ctx.restore();if(md(c,focus)<=3)label("DEATH CACHE — RECOVER SCORE, XP & LOOT",s,P.red)}
  const clue=host.bloodClue;if(clue&&visibleTo(focus,clue.x,clue.y)){const s=ws(clue.x,clue.y);ctx.save();ctx.globalAlpha=.42;ctx.strokeStyle="#7f2637";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(s.x+7,s.y+10);ctx.lineTo(s.x+15,s.y+6);ctx.lineTo(s.x+21,s.y+15);ctx.lineTo(s.x+28,s.y+9);ctx.moveTo(s.x+10,s.y+27);ctx.lineTo(s.x+18,s.y+22);ctx.lineTo(s.x+25,s.y+30);ctx.lineTo(s.x+34,s.y+24);ctx.stroke();ctx.restore();if(md(clue,focus)<=2)label(clue.seen?`BLOOD CLUE — ${(clue.sequence||[]).join(" → ")}`:"FADED BLOOD MARKS",s,P.red)}
  const mem=host.memoryPuzzle;if(mem){
    for(const tile of mem.tiles||[]){
      const memoryRoomVisible=W.roomAt(world,focus.x,focus.y)===mem.roomId;if(!memoryRoomVisible&&!visibleTo(focus,tile.x,tile.y))continue;
      const s=ws(tile.x,tile.y),flash=mem.phase==="show"&&mem.flashTile===tile.index,col=mem.solved?P.green:flash?P.gold:P.cyan;
      ctx.save();ctx.globalAlpha=mem.solved?.58:flash?1:.72;ctx.fillStyle=flash?"rgba(255,216,90,.52)":"rgba(30,60,82,.44)";ctx.strokeStyle=col;ctx.lineWidth=flash?3:2;ctx.shadowColor=flash?P.gold:"rgba(108,206,255,.22)";ctx.shadowBlur=flash?18:5;
      ctx.fillRect(s.x+5,s.y+5,C.tile-10,C.tile-10);ctx.strokeRect(s.x+6,s.y+6,C.tile-12,C.tile-12);
      ctx.shadowBlur=0;ctx.globalAlpha=1;ctx.fillStyle=flash?"#fff7c8":P.white;ctx.font='bold 12px "Courier New"';ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(tile.label||String(Number(tile.index||0)+1),s.x+C.tile/2,s.y+C.tile/2+1);ctx.restore();
      if(md(tile,focus)<=1)label(`MEMORY PAD ${tile.label||Number(tile.index||0)+1}`,s,flash?P.gold:P.cyan)
    }
    if(mem.activator&&(W.roomAt(world,focus.x,focus.y)===mem.roomId||visibleTo(focus,mem.activator.x,mem.activator.y))){
      const a=ws(mem.activator.x,mem.activator.y),pulse=.65+.25*Math.sin(performance.now()/190);
      ctx.save();ctx.globalAlpha=pulse;ctx.fillStyle="rgba(126,70,180,.45)";ctx.strokeStyle=P.purple;ctx.lineWidth=2.5;ctx.shadowColor=P.purple;ctx.shadowBlur=14;ctx.beginPath();ctx.arc(a.x+C.tile/2,a.y+C.tile/2,Math.max(8,C.tile*.26),0,Math.PI*2);ctx.fill();ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle=P.white;ctx.font='bold 9px "Courier New"';ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("↻",a.x+C.tile/2,a.y+C.tile/2+1);ctx.restore();
      if(md(mem.activator,focus)<=2)label(mem.phase==="show"?"REPLAY RUNE — ACTIVE":"REPLAY RUNE",a,P.purple)
    }
    if(W.roomAt(world,focus.x,focus.y)===mem.roomId&&!mem.solved){
      const room=world.rooms[mem.roomId],s=ws(Math.floor(room.x+room.w/2),room.y+1);
      label(mem.phase==="input"?`MEMORY VAULT LOCKED — ${mem.inputIndex||0}/${mem.sequence?.length||5} • REPLAY RUNE`:mem.phase==="show"?`MEMORY VAULT LOCKED — WATCH ${mem.sequence?.length||5} PADS`:"MEMORY VAULT LOCKED — FIND REPLAY RUNE",s,mem.lockdownActive?P.red:P.cyan)
    }
  }
  const tp=host.sequenceTorchPuzzle;if(tp){for(const torch of tp.torches||[]){if(!visibleTo(focus,torch.x,torch.y))continue;const s=ws(torch.x,torch.y),lit=torch.lit||tp.solved;ctx.save();ctx.fillStyle="#65452c";ctx.fillRect(s.x+C.tile/2-2,s.y+14,4,17);ctx.strokeStyle=lit?P.gold:"#6d6172";ctx.lineWidth=2;ctx.strokeRect(s.x+8,s.y+7,C.tile-16,C.tile-13);if(lit){ctx.shadowColor=P.orange;ctx.shadowBlur=16;ctx.fillStyle=P.orange;ctx.beginPath();ctx.moveTo(s.x+C.tile/2,s.y+16);ctx.quadraticCurveTo(s.x+C.tile/2-9,s.y+4,s.x+C.tile/2,s.y-2);ctx.quadraticCurveTo(s.x+C.tile/2+9,s.y+5,s.x+C.tile/2,s.y+16);ctx.fill()}ctx.fillStyle=lit?P.gold:P.grey;ctx.font='bold 10px "Courier New"';ctx.textAlign="center";ctx.fillText(torch.dir,s.x+C.tile/2,s.y+C.tile-5);ctx.restore();if(md(torch,focus)<=2)label(`${torch.dir} TORCH — ${lit?"LIT":"UNLIT"}`,s,lit?P.gold:P.grey)}}
  if(tp&&W.roomAt(world,focus.x,focus.y)===tp.roomId&&!tp.solved){const room=world.rooms[tp.roomId],s=ws(Math.floor(room.x+room.w/2),room.y+1);label(`TORCH SEQUENCE • ${tp.progress||0}/${tp.sequence?.length||4}`,s,P.gold)}
  const wb=host.weightBridge;if(wb){for(const q of wb.pitTiles||[]){if(!visibleTo(focus,q.x,q.y))continue;const s=ws(q.x,q.y);ctx.fillStyle="#020104";ctx.fillRect(s.x,s.y,C.tile,C.tile);ctx.strokeStyle="rgba(95,73,112,.32)";ctx.strokeRect(s.x+1,s.y+1,C.tile-2,C.tile-2)}if(!wb.collapsed||wb.rebuilt)for(const q of wb.bridgeTiles||[]){if(!visibleTo(focus,q.x,q.y))continue;const s=ws(q.x,q.y);ctx.fillStyle=wb.rebuilt?"#765d42":wb.stabilized?"#725337":"#5c402d";ctx.fillRect(s.x+2,s.y+5,C.tile-4,C.tile-10);ctx.strokeStyle=wb.rebuilt?P.cyan:wb.stabilized?P.green:"#9d7449";ctx.lineWidth=1.5;ctx.strokeRect(s.x+2,s.y+5,C.tile-4,C.tile-10);ctx.strokeStyle="rgba(20,10,7,.7)";for(let n=9;n<C.tile-6;n+=8){ctx.beginPath();ctx.moveTo(s.x+4,s.y+n);ctx.lineTo(s.x+C.tile-4,s.y+n);ctx.stroke()}}if(W.roomAt(world,focus.x,focus.y)===wb.roomId){const q=(wb.bridgeTiles||[])[1]||(wb.bridgeTiles||[])[0];if(wb.collapsed&&!wb.rebuilt&&q)label("BRIDGE COLLAPSED — SHOOT THE SWITCH",ws(q.x,q.y),P.red);else if(!wb.crossed&&q)label("ROTTEN BRIDGE — EMPTY INVENTORY ONLY",ws(q.x,q.y),P.gold);else if(wb.rebuilt&&!wb.thiefDefeated&&q)label("BRIDGE RESTORED — HUNT THE THIEF",ws(q.x,q.y),P.cyan);if(wb.switchPos&&visibleTo(focus,wb.switchPos.x,wb.switchPos.y)&&wb.collapsed&&!wb.rebuilt)label("BRIDGE SWITCH — SHOOT",ws(wb.switchPos.x,wb.switchPos.y),P.cyan)}}
}
function drawRescue(hints){
  const r=host.rescue;if(!r||r.rescued||!visibleTo(focus,r.x,r.y))return;const s=ws(r.x,r.y);
  if(r381DrawNpc(r,s,P.green,"scout",Boolean(r.following))){if(!r.following&&md(r,focus)<=2)r416NpcMarker(s,P.green,"!",r,hints,"Rescue");return}
  if(typeof drawR286NpcArtist==="function"&&drawR286NpcArtist(r,s,P.green,"scout",Boolean(r.following))){if(!r.following&&md(r,focus)<=2)r416NpcMarker(s,P.green,"!",r,hints,"Rescue");return}
  const phase=performance.now()/120+(r.x+r.y),walking=Boolean(r.following),step=walking?Math.sin(phase)*3:0,bob=walking?-Math.abs(Math.sin(phase))*2:Math.sin(phase*.2)*.5,cx=s.x+C.tile/2,cy=s.y+C.tile/2+bob;
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.fillStyle="rgba(0,0,0,.45)";ctx.beginPath();ctx.ellipse(cx,s.y+C.tile-2,12,4,0,0,Math.PI*2);ctx.fill();ctx.shadowColor=P.green;ctx.shadowBlur=walking?11:6;
  px(cx,cy,-7,-14,14,4,"#2a1d2c");px(cx,cy,-6,-10,12,6,"#bd8e6c");px(cx,cy,-8,-4,16,14,"#285b52");px(cx,cy,-7,-3,14,12,"#38a878");px(cx,cy,-11,-3-step*.25,4,12,"#22483f");px(cx,cy,7,-3+step*.25,4,12,"#22483f");px(cx,cy,-7+step,10,5,7,"#28232e");px(cx,cy,2-step,10,5,7,"#28232e");px(cx,cy,-8+step,15,6,3,"#111015");px(cx,cy,2-step,15,6,3,"#111015");
  ctx.fillStyle="#101719";ctx.fillRect(cx-5,cy-1,10,7);ctx.strokeStyle=P.green;ctx.strokeRect(cx-5,cy-1,10,7);ctx.fillStyle=P.green;ctx.font='bold 6px "Courier New"';ctx.textAlign="center";ctx.fillText("CCG",cx,cy+4);ctx.restore();if(!r.following&&md(r,focus)<=2)r416NpcMarker(s,P.green,"!",r,hints,"Rescue")
}
// Hostile shots retain their elemental trail, but use a solid, outlined
// diamond rather than the player's round luminous head. Normal composition
// keeps the outline legible against bright effects without colour alone.
function drawHostileShotHead(x,y,r,col){
  ctx.globalCompositeOperation="source-over";ctx.shadowBlur=0;
  ctx.fillStyle=col;ctx.strokeStyle="#150a12";ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle="#fff2cf";ctx.fillRect(x-1,y-1,2,2);
  ctx.globalCompositeOperation="lighter";
}
function drawShots(){const rich=typeof dungeonRenderRichFx!=="function"||dungeonRenderRichFx();ctx.save();ctx.lineCap="round";ctx.globalCompositeOperation="lighter";for(const b of bullets){const s=ws(b.x,b.y),x=s.x+C.tile/2,y=s.y+C.tile/2,col=b.element==="fire"?P.orange:b.element==="shock"?P.cyan:b.element==="physical"?P.white:P.gold,len=b.style==="shock"?18:15;ctx.shadowColor=col;ctx.shadowBlur=rich?18:0;ctx.strokeStyle=col;ctx.globalAlpha=.32;ctx.lineWidth=b.style==="shock"?10:8;ctx.beginPath();ctx.moveTo(x-b.dx*len,y-b.dy*len);ctx.lineTo(x+b.dx*5,y+b.dy*5);ctx.stroke();ctx.globalAlpha=1;ctx.lineWidth=b.style==="shock"?4:3;ctx.beginPath();ctx.moveTo(x-b.dx*len,y-b.dy*len);ctx.lineTo(x+b.dx*5,y+b.dy*5);ctx.stroke();ctx.fillStyle="#fffbd7";ctx.beginPath();ctx.arc(x+b.dx*4,y+b.dy*4,b.style==="shock"?3.5:2.5,0,Math.PI*2);ctx.fill()}for(const b of enemyBullets){const s=ws(b.x,b.y),x=s.x+C.tile/2,y=s.y+C.tile/2,col=b.style==="food"?P.orange:b.style==="root"?P.green:b.style==="fire"?P.gold:b.style==="shock"?P.cyan:P.red,len=b.style==="fire"?18:13;ctx.shadowColor=col;ctx.shadowBlur=rich?19:0;ctx.strokeStyle=col;ctx.globalAlpha=.3;ctx.lineWidth=b.style==="fire"?13:9;ctx.beginPath();ctx.moveTo(x-b.dx*len,y-b.dy*len);ctx.lineTo(x+b.dx*4,y+b.dy*4);ctx.stroke();ctx.globalAlpha=1;ctx.lineWidth=b.style==="fire"?6:3;ctx.beginPath();ctx.moveTo(x-b.dx*len,y-b.dy*len);ctx.lineTo(x+b.dx*4,y+b.dy*4);ctx.stroke();drawHostileShotHead(x+b.dx*3,y+b.dy*3,b.style==="fire"?6:5,col)}ctx.restore()}
function drawAmbientMotes(){
  if(!focus||dungeonReducedMotion()||!dungeonRenderRichFx())return;
  const roomId=W.roomAt(world,Math.round(focus.x),Math.round(focus.y)),room=world.rooms?.[roomId];
  if(!room||room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom)return;
  const theme=W.themeAt(world,focus.x,focus.y),motif=String(theme?.motif||""),weather=room.v142Environment?.weather||"",t=performance.now()/1000;
  const paper=["bins","books","tapes","shelves"].includes(motif),spark=weather==="ashfall"||["drives","terminals","reactor","forge","screens"].includes(motif),damp=weather==="crypt-mist"||weather==="rain",colour=spark?"#dba36d":paper?"#c4b396":damp?"#a6bdb1":"#b9b4a6",count=spark?8:paper?6:5;
  const tw=C.tile,seed=tileHash(room.x,room.y,0),rw=Math.max(1,room.w)*tw,rh=Math.max(1,room.h)*tw;
  ctx.save();try{
    ctx.globalCompositeOperation="lighter";ctx.fillStyle=colour;ctx.strokeStyle=colour;ctx.shadowBlur=0;
    for(let i=0;i<count;i++){
      const speed=spark?18+i%3*7:5+i%3*2,wx=room.x*tw+((seed%997+i*173+t*speed)%rw),wy=room.y*tw+(((seed%541+i*97+t*(spark?-9:paper?8:3))%rh+rh)%rh);
      const tx=Math.floor(wx/tw),ty=Math.floor(wy/tw);
      if(world.map?.[ty]?.[tx]!==0||W.roomAt(world,tx,ty)!==roomId||!tileInRenderView(tx,ty,0)||!visibleTo(focus,tx,ty))continue;
      const cell=ws(tx,ty),x=cell.x+wx-tx*tw,y=cell.y+wy-ty*tw,alpha=spark?.14+.10*Math.abs(Math.sin(t*2+i)):.07+.07*Math.abs(Math.sin(t*.7+i));
      ctx.save();try{
        ctx.beginPath();ctx.rect(cell.x,cell.y,tw,tw);ctx.clip();ctx.globalAlpha=alpha;
        if(spark){ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-3-(i%3),y+3);ctx.stroke()}
        else if(paper){ctx.fillRect(Math.round(x),Math.round(y),2+i%2,1+i%2)}
        else{ctx.beginPath();ctx.arc(x,y,1+i%2*.5,0,Math.PI*2);ctx.fill()}
      }finally{ctx.restore()}
    }
  }finally{ctx.restore()}
}
// These three lessons teach a route and an interaction. Keep timing,
// memory and other puzzle solutions out of the guide.
function r506PracticeTarget(f){
  if(f.id==="rescue-basics"){
    const scout=host.rescue;
    if(!scout||scout.id!==f.scoutId||scout.rescued)return null;
    if(!scout.following)return scout;
    // The scout trails by one tile. Aim inside the room, not at its edge.
    const refuge=world.rooms.find(r=>r.id===f.roomId&&r.sanctuary);
    return refuge&&{x:refuge.x+2,y:f.target.y};
  }
  if(f.id==="alchemy-basics"&&f.earnEssence){
    return p1.banishmentEssence>=f.essenceCost
      ?host.shops.find(s=>s.id===f.shopId&&s.active)
      :host.shrines.find(s=>s.active);
  }
  if(f.id==="secret-basics"&&f.bronzeId){
    const door=host.doors.find(d=>d.id===f.doorId);
    if(!door||door.opening)return null;
    if(!door.open)return door;
    if(!p1.bronzeKeys)return host.items.find(i=>i.id===f.bronzeId&&i.active);
    return host.chests.find(c=>c.id===f.chestId&&!c.opened);
  }
  return null;
}
// Cache on the current training fixture or exit, never on campaign objects.
// A change of objective may happen while the player stands still.
function r505DrawCourseArrows(p){
  if(!world?.r413Training||!run?.tutorialSandbox||!p||p!==p1)return;
  const f=host?.trainingFixture;
  if(!f||f.id!==run.trainingChamber)return;
  const practice=!f.complete;
  const target=practice?r506PracticeTarget(f):host.r504CourseExit;
  if(!target)return;
  const out=practice?f:target;
  const key=(x,y)=>x+","+y,from=key(p.x,p.y),routeKey=from+">"+key(target.x,target.y);
  if(out.r505From!==routeKey){
    const blocked=new Set();
    for(const h of host.hazardRooms||[])for(const q of h.cells||[])blocked.add(key(q.x,q.y));
    const queue=[{x:p.x,y:p.y}],seen=new Set([from]);
    out.r505From=routeKey;out.r505Path=[];
    for(let i=0;i<queue.length;i++){
      const q=queue[i];
      if(q.x===target.x&&q.y===target.y){
        for(let node=q;node;node=node.parent)out.r505Path.push({x:node.x,y:node.y});
        out.r505Path.reverse();break;
      }
      for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
        const x=q.x+dx,y=q.y+dy,k=key(x,y);
        // A solid interaction (e.g. bumping the Alchemist) can only
        // terminate the route. Never continue through it or through walls.
        const interaction=practice&&x===target.x&&y===target.y&&
          (target===host.rescue||(target.id&&(target.id===f.doorId||target.id===f.shopId)));
        if(seen.has(k)||blocked.has(k)||(!interaction&&!r417PlayerWalkable(world.map,x,y,host)))continue;
        seen.add(k);queue.push({x,y,parent:q});
      }
    }
  }
  const path=out.r505Path;
  if(path.length<2)return;
  ctx.save();ctx.lineJoin="round";ctx.lineWidth=3;ctx.strokeStyle="#102421";ctx.fillStyle=practice?"#ffd064":"#72ffbd";
  for(let i=1;i<path.length;i++){
    const q=path[i],next=path[i+1]||q,prev=path[i+1]?q:path[i-1],s=ws(q.x,q.y);
    ctx.save();ctx.translate(s.x+C.tile/2,s.y+C.tile/2);ctx.rotate(Math.atan2(next.y-prev.y,next.x-prev.x));
    // Keep the key, character and shrine visible under the last marker.
    if(practice&&i===path.length-1){ctx.translate(-C.tile*.45,0);ctx.scale(.72,.72)}
    ctx.beginPath();ctx.moveTo(-9,-9);ctx.lineTo(3,-9);ctx.lineTo(12,0);ctx.lineTo(3,9);ctx.lineTo(-9,9);ctx.lineTo(0,0);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();
  }
  ctx.restore();
}
function drawThreatEdgeIndicators(p){
  if(!p||!enemyBullets.length)return;
  const cx=view.x+view.w/2,cy=view.y+view.h/2,margin=15,candidates=[];
  for(const b of enemyBullets){
    if(b.ttl<=0)continue;const s=ws(b.x,b.y),sx=s.x+C.tile/2,sy=s.y+C.tile/2,inside=sx>=view.x&&sx<=view.x+view.w&&sy>=view.y&&sy<=view.y+view.h;if(inside)continue;
    const toward=(p.x-b.x)*Number(b.dx||0)+(p.y-b.y)*Number(b.dy||0);if(toward<=0)continue;
    const distance=Math.hypot(p.x-b.x,p.y-b.y);if(distance>14)continue;candidates.push({b,sx,sy,distance});
  }
  candidates.sort((a,b)=>a.distance-b.distance);ctx.save();
  for(const q of candidates.slice(0,3)){
    const dx=q.sx-cx,dy=q.sy-cy,scale=Math.min((view.w/2-margin)/Math.max(1,Math.abs(dx)),(view.h/2-margin)/Math.max(1,Math.abs(dy))),x=cx+dx*scale,y=cy+dy*scale,angle=Math.atan2(dy,dx),col=q.b.style==="shock"?P.cyan:q.b.style==="root"?P.green:q.b.style==="fire"?P.gold:P.red;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle=col;ctx.strokeStyle=P.white;ctx.lineWidth=1;ctx.shadowColor=col;ctx.shadowBlur=9;ctx.beginPath();ctx.moveTo(8,0);ctx.lineTo(-5,-5);ctx.lineTo(-3,0);ctx.lineTo(-5,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  }
  ctx.restore();
}
// Combat labels share the same canvas, so mixed pickups and XP at a
// single tile must not paint over one another. Use bounded, viewport-local
// lanes; never change effect lifetime, reward count, or gameplay coordinates.
function placeCombatFloater(x,y,halfWidth,height,occupied){
  const left=Number(view.x),top=Number(view.y),right=left+Number(view.w),bottom=top+Number(view.h);
  const bounded=[left,top,right,bottom].every(Number.isFinite);
  const boxAt=cy=>({left:x-halfWidth,right:x+halfWidth,top:cy-height,bottom:cy+3});
  const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  const visible=b=>!bounded||(b.right>left&&b.left<right&&b.bottom>top&&b.top<bottom);
  const original=boxAt(y);
  if(!visible(original))return y;
  for(const offset of [0,-26,26,-52,52,-78,78]){
    const cy=y+offset,b=boxAt(cy);
    if(bounded&&(b.top<top||b.bottom>bottom))continue;
    if(!occupied.some(other=>overlaps(b,other))){occupied.push(b);return cy}
  }
  // In extreme saturation keep the original label rather than hiding a
  // genuine reward or moving it far away from the associated combat event.
  occupied.push(original);return y
}
// Skip only cosmetic paint whose complete conservative bounds are outside
// this logical viewport. Keep all effect objects alive for the update owner
// and for the other split-screen viewport. In crowded/reduced frames retain
// primary sparks and rings, but remove expensive duplicate trail/blur work.
function combatEffectIntersectsView(x,y,padX,padY=padX){
  const right=view.x+view.w,bottom=view.y+view.h;
  return x+padX>=view.x&&x-padX<=right&&y+padY>=view.y&&y-padY<=bottom;
}
// R286: sample real DawnLike wreckage pixels, rather than drawing luminous
// geometric splinters. Use the existing bounded particle list and lifetime.
const r286MaterialFragments=Object.freeze({
  ceramic:Object.freeze([["shards-a",5,9,4,4],["shards-a",9,10,4,3],["shards-a",1,11,3,3],["shards-b",3,7,3,4],["shards-b",6,9,5,4],["shards-b",11,11,4,3]]),
  splinter:Object.freeze([["broken-barrel",2,5,3,6],["broken-barrel",4,7,4,5],["broken-barrel",10,6,3,5],["broken-barrel",7,10,4,4],["broken-barrel",4,11,4,3],["broken-barrel",8,7,3,4]])
});
// R294: wood from the same licensed crate sprite as its persistent wreckage.
function r294DrawCrateFragment(q,quality){
  if(quality==="severe")return false;
  const atlas=typeof lostSizzlerPixelAssets!=="undefined"?lostSizzlerPixelAssets.npcArtistR286:null;
  if(!atlas?.complete||atlas.naturalWidth!==512||atlas.naturalHeight!==512)return false;
  const pieces=[[290,415,4,5],[294,421,5,3],[290,426,4,5],[298,416,3,5],[293,411,5,4],[299,425,3,4]];
  const [sx,sy,sw,sh]=pieces[((Number(q.fragment)||0)>>>0)%pieces.length],size=Math.max(2,Math.round((Number(q.size)||3)*1.65)),scale=size/Math.max(sw,sh),w=Math.max(1,Math.round(sw*scale)),h=Math.max(1,Math.round(sh*scale));
  ctx.save();try{ctx.globalCompositeOperation="source-over";ctx.shadowBlur=0;ctx.imageSmoothingEnabled=false;ctx.drawImage(atlas,sx,sy,sw,sh,-Math.round(w/2),-Math.round(h/2),w,h);return true}catch(_){return false}finally{ctx.restore()}
}
function r286DrawMaterialFragment(q,quality){
  if(q.shape==="crate-splinter"){
    if(r294DrawCrateFragment(q,quality))return true;
    q={...q,shape:"splinter"};
  }
  if(!Object.hasOwn(r286MaterialFragments,q.shape)||quality==="severe")return false;
  const choices=r286MaterialFragments[q.shape],pick=choices[((Number(q.fragment)||0)>>>0)%choices.length]||choices[0];
  const [key,sx,sy,sw,sh]=pick,art=typeof lostSizzlerPixelAssets!=="undefined"?lostSizzlerPixelAssets.sceneryR286?.[key]:null;
  if(!art?.complete||art.naturalWidth!==16||art.naturalHeight!==16)return false;
  const size=Math.max(2,Math.round((Number(q.size)||3)*1.65)),scale=size/Math.max(sw,sh),w=Math.max(1,Math.round(sw*scale)),h=Math.max(1,Math.round(sh*scale));
  ctx.save();try{ctx.globalCompositeOperation="source-over";ctx.shadowBlur=0;ctx.imageSmoothingEnabled=false;ctx.drawImage(art,sx,sy,sw,sh,-Math.round(w/2),-Math.round(h/2),w,h);return true}catch(_){return false}finally{ctx.restore()}
}
function drawEffects(){const quality=typeof dungeonRenderQuality==="function"?dungeonRenderQuality():"rich",crowded=particles.length>=240||rings.length>=48,fullGlow=quality==="rich"&&!crowded,glowLimit=fullGlow?Infinity:quality==="rich"?4:0;ctx.save();ctx.globalCompositeOperation="lighter";for(const q of particles){const alpha=Math.max(0,Math.min(1,q.life/(q.maxLife?Math.min(360,q.maxLife):360))),x=view.x+q.x-cam.x,y=view.y+q.y-cam.y,glow=Math.min(glowLimit,Math.max(0,Number(q.glow)||0)),pad=2+Math.max(2,Number(q.size)||0)*2+glow*3;if(!combatEffectIntersectsView(x,y,pad+(fullGlow?Math.abs(Number(q.vx)||0)*2:0),pad+(fullGlow?Math.abs(Number(q.vy)||0)*2:0)))continue;ctx.globalAlpha=alpha;ctx.fillStyle=q.col;if(glow){ctx.shadowColor=q.col;ctx.shadowBlur=glow}if(q.shape){ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(q.angle||0);if(q.shape==="furniture-dust"){ctx.globalCompositeOperation="source-over";ctx.shadowBlur=0;const fade=Math.max(0,Math.min(1,q.life/Math.max(1,q.maxLife||360)));ctx.globalAlpha=fade*.24;ctx.beginPath();ctx.ellipse(0,0,q.size*(1.15-.45*fade),q.size*.58,0,0,Math.PI*2);ctx.fill()}else if((q.shape==="ceramic"||q.shape==="splinter"||q.shape==="crate-splinter")&&typeof r286DrawMaterialFragment==="function"&&r286DrawMaterialFragment(q,quality)){/* Original artist material fragments. */}else if(q.shape==="bone"){ctx.fillRect(-q.size*.7,-1,q.size*1.4,3);ctx.beginPath();ctx.arc(-q.size*.7,0,2,0,Math.PI*2);ctx.arc(q.size*.7,0,2,0,Math.PI*2);ctx.fill()}else if(q.shape==="ceramic"){ctx.beginPath();ctx.moveTo(-q.size*.68,q.size*.35);ctx.lineTo(q.size*.22,-q.size*.66);ctx.lineTo(q.size*.62,q.size*.38);ctx.closePath();ctx.fill()}else{ctx.fillRect(-q.size*.9,-1,q.size*1.8,Math.max(2,q.size*.35))}ctx.restore()}else{ctx.fillRect(Math.round(x),Math.round(y),q.size,q.size);if(fullGlow&&q.size>2.5){ctx.globalAlpha=alpha*.45;ctx.fillRect(Math.round(x-q.vx*2),Math.round(y-q.vy*2),Math.max(1,q.size*.65),Math.max(1,q.size*.65))}}ctx.shadowBlur=0}ctx.globalAlpha=1;for(const r of rings){const x=view.x+r.x-cam.x,y=view.y+r.y-cam.y,glow=Math.min(8,glowLimit),pad=Math.max(0,Number(r.r)||0)+2+glow*3;if(!combatEffectIntersectsView(x,y,pad))continue;ctx.globalAlpha=Math.max(0,r.life/340);ctx.strokeStyle=r.col;ctx.shadowColor=r.col;ctx.shadowBlur=glow;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,r.r,0,Math.PI*2);ctx.stroke()}ctx.restore();ctx.globalAlpha=1;const occupiedLabels=[],owners=localPlayers();for(const f of floaters){const owner=f.ownerId?owners.find(p=>p.id===f.ownerId):null,age=1-Math.max(0,f.life)/Math.max(1,f.maxLife||720),scale=f.pickup?(f.startScale+(f.endScale-f.startScale)*Math.min(1,age/.62)):1,x=owner?owner.rx*C.tile+C.tile/2:f.x,y=owner?owner.ry*C.tile-11-age*18:f.y;ctx.save();ctx.globalAlpha=f.pickup?Math.min(1,age*7)*Math.min(1,f.life/300):Math.max(0,f.life/420);ctx.font=f.pickup?'bold 15px Orbitron, Consolas, "Courier New"':'bold 12px Consolas, "Courier New"';const sx=view.x+x-cam.x,sy=view.y+y-cam.y,fontSize=f.pickup?15:12,measured=ctx.measureText?.(String(f.text))?.width,halfWidth=(Number.isFinite(measured)?measured:String(f.text).length*fontSize*.65)*scale/2+5;const labelY=placeCombatFloater(sx,sy,halfWidth,fontSize*scale+4,occupiedLabels);ctx.translate(sx,labelY);ctx.scale(scale,scale);ctx.fillStyle=f.col;ctx.strokeStyle="rgba(5,2,9,.92)";ctx.lineWidth=f.pickup?4:2;ctx.shadowColor=f.col;ctx.shadowBlur=f.pickup?18:5;ctx.font=f.pickup?'bold 15px Orbitron, Consolas, "Courier New"':'bold 12px Consolas, "Courier New"';ctx.textAlign="center";ctx.textBaseline="bottom";ctx.strokeText(f.text,0,0);ctx.fillText(f.text,0,0);ctx.restore()}ctx.globalAlpha=1}
function drawHazards(){for(const h of hazards){const s=ws(h.x,h.y),t=Math.max(0,h.life/h.maxLife);ctx.globalAlpha=.45+.4*Math.abs(Math.sin(performance.now()/70));ctx.strokeStyle=P.red;ctx.lineWidth=2;ctx.beginPath();ctx.arc(s.x+C.tile/2,s.y+C.tile/2,8+(1-t)*8,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1}}
// Recovered R248 original artist art, adapted to the public hazard renderer.
function r248WebHazardFrame(active,now,phase,reduced){return (active?0:2)+(reduced?0:Math.floor((Math.max(0,Number(now)||0)+Math.max(0,Number(phase)||0))/145)%2)}
function r248WebDrawHazardArt(frame,x,y,size,rotation=0){
  const art=lostSizzlerPixelAssets.hazardsR248;
  if(!art?.complete||art.naturalWidth!==80||art.naturalHeight!==16||!Number.isInteger(frame)||frame<0||frame>4)return false;
  ctx.save();try{ctx.imageSmoothingEnabled=false;ctx.translate(x,y);ctx.rotate(rotation);ctx.drawImage(art,frame*16,0,16,16,-size/2,-size/2,size,size);return true}catch(_){return false}finally{ctx.restore()}
}
function r248WebDrawBolt(s,travel,y,dir=1){
  ctx.save();try{ctx.beginPath();ctx.rect(s.x,s.y,C.tile,C.tile);ctx.clip();return r248WebDrawHazardArt(4,s.x+travel,y,C.tile*.55,Math.PI/4+(dir<0?Math.PI:0))}finally{ctx.restore()}
}
// Opposing mechanisms use alternating lanes; positions remain cosmetic and
// bounded by the same authoritative active hazard cell.
function r286ArrowLane(n,tile,now,still){
  const dir=n%2===0?1:-1,phase=still?(.24+n*.24):((Math.max(0,now)/2.6/tile+n*.40)%1);
  return {dir,travel:tile*(dir===1?phase:1-phase),offset:tile*(.23+n*.25)};
}
function r286DrawArrowLane(s,n,now,still){
  const lane=r286ArrowLane(n,C.tile,now,still),x=s.x+lane.travel,y=s.y+lane.offset;
  if(r248WebDrawBolt(s,lane.travel,y,lane.dir))return;
  ctx.save();try{
    ctx.beginPath();ctx.rect(s.x,s.y,C.tile,C.tile);ctx.clip();
    ctx.translate(x,y);if(lane.dir<0)ctx.rotate(Math.PI);
    ctx.fillStyle="#d9dde2";ctx.fillRect(-5,0,12,2);ctx.fillStyle="#b6a286";ctx.fillRect(-7,-1,3,4);
    ctx.fillStyle="#e8cfad";ctx.beginPath();ctx.moveTo(7,-2);ctx.lineTo(11,1);ctx.lineTo(7,3);ctx.closePath();ctx.fill();
  }finally{ctx.restore()}
}
// R286: authentic crossbow fixtures replace the old anonymous rectangular slots.
// The existing authoritative hazard clock remains the sole timing/damage owner.
function r292CrossbowCycle(now,dir,active,warning,still,tile){
  const phase=still?0:((Math.max(0,Number(now)||0)+(dir<0?170:0))%340)/340;
  const recoil=active&&!still?Math.max(0,1-phase*3)*tile*.055:0;
  const tension=active?(still?.45:Math.min(1,phase*1.7)):warning?.88:.28;
  return {phase,recoil,tension,flash:active&&!still?Math.max(0,1-phase*8):0};
}
function r292CrossbowMount(s,dir,cycle,active,warning){
  const t=C.tile,cx=s.x+t*.5-dir*t*.34,cy=s.y+t*.5,depth=t*.105;
  ctx.save();try{
    ctx.translate(cx,cy);ctx.scale(dir,1);ctx.shadowBlur=0;
    // A recessed stone jamb carries a timber stock, iron collar and draw cable.
    ctx.fillStyle="#1d1b1e";ctx.fillRect(-depth,-t*.285,depth*1.8,t*.57);
    ctx.fillStyle="#564638";ctx.fillRect(-depth*.68,-t*.255,depth*.98,t*.51);
    ctx.fillStyle="#967b58";ctx.fillRect(-depth*.64,-t*.24,Math.max(1,t*.025),t*.46);
    for(const y of [-.20,.20]){
      ctx.fillStyle="#36383b";ctx.fillRect(-depth*.8,t*y-t*.045,depth*1.35,t*.09);
      ctx.fillStyle="#a29b8b";ctx.fillRect(-depth*.64,t*y-t*.035,depth*.95,Math.max(1,t*.022));
    }
    ctx.strokeStyle=active?"#b7a78d":warning?"#c9b592":"#7f7163";ctx.lineWidth=Math.max(1,t*.025);
    ctx.beginPath();ctx.moveTo(t*.10,-t*.18);ctx.lineTo(t*(.095-.13*cycle.tension),0);ctx.lineTo(t*.10,t*.18);ctx.stroke();
    if(cycle.flash>0){ctx.globalAlpha*=cycle.flash*.55;ctx.fillStyle="#e8cba3";ctx.beginPath();ctx.ellipse(t*.12,0,t*.055,t*.035,0,0,Math.PI*2);ctx.fill()}
  }finally{ctx.restore()}
}
function r286DrawCrossbowHardware(s,active,warning,art=lostSizzlerPixelAssets.hazardCrossbowR286,now=0,still=true){
  if(!art?.complete||art.naturalWidth!==16||art.naturalHeight!==16)return false;
  const t=C.tile,size=Math.max(1,Math.round(t*.51)),cy=s.y+t/2,offset=t*.21;
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;
    ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();
    ctx.shadowBlur=0;
    // Dark recessed channels and worn metal lips behind the actual artist
    // mechanisms. Keep the central stone lane visible even while firing.
    ctx.strokeStyle="#302b28";ctx.lineWidth=Math.max(2,t*.105);ctx.beginPath();
    for(const dir of [-1,1]){const x=s.x+t/2+dir*t*.34;ctx.moveTo(x,s.y+t*.19);ctx.lineTo(x,s.y+t*.81)}
    ctx.stroke();ctx.strokeStyle="#837667";ctx.lineWidth=Math.max(1,t*.025);ctx.beginPath();
    for(const dir of [-1,1]){const x=s.x+t/2+dir*t*.29;ctx.moveTo(x,s.y+t*.23);ctx.lineTo(x,s.y+t*.77)}
    ctx.stroke();
    // Recessed mounts and worn retaining bolts.
    for(const dir of [-1,1]){
      const x=s.x+t/2+dir*t*.34;
      for(const dy of [.17,.78]){
        ctx.fillStyle="#201d20";ctx.fillRect(Math.round(x-t*.045),Math.round(s.y+t*dy),Math.max(2,Math.round(t*.09)),Math.max(2,Math.round(t*.075)));
        ctx.fillStyle=active?"#b69a7b":warning?"#d4b66f":"#82786b";ctx.fillRect(Math.round(x-t*.035),Math.round(s.y+t*dy),Math.max(1,Math.round(t*.07)),Math.max(1,Math.round(t*.027)));
      }
    }
    for(const dir of [1,-1])r292CrossbowMount(s,dir,r292CrossbowCycle(now,dir,active,warning,still,t),active,warning);
    ctx.globalAlpha*=active||warning?1:.82;
    // Opposing visible mechanisms; the bolts still use the original authoritative lanes.
    for(const dir of [1,-1]){
      ctx.save();try{
        const kick=r292CrossbowCycle(now,dir,active,warning,still,t).recoil;
        ctx.translate(Math.round(s.x+t/2-dir*(t/2-offset+kick)),Math.round(cy));
        ctx.rotate(dir===1?Math.PI/4:-3*Math.PI/4);
        ctx.drawImage(art,-size/2,-size/2,size,size);
      }finally{ctx.restore()}
    }
    return true;
  }catch(_){return false}finally{ctx.restore()}
}
// R286: actual artist-created ember deposits and state-specific hardware.
// No new hazard cells or damage rules. Keep the original warning outline.
function r286DrawEmberBed(s,active,warning,now,still){
  const frames=lostSizzlerPixelAssets.emberBedsR286||[];
  if(frames.length!==2||!frames.every(a=>a?.complete&&a.naturalWidth===16&&a.naturalHeight===16))return false;
  const index=active?(still?1:Math.floor(now/190)%2):0,art=frames[index],tile=C.tile;
  ctx.save();try{
    ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    // Leave a stone lip around the original coal pixels; idle embers are
    // deposits in the ground rather than an opaque square floor replacement.
    const inset=Math.max(1,Math.round(tile*.075)),size=tile-inset*2;
    ctx.globalAlpha*=active?.94:warning?.76:.38;
    ctx.drawImage(art,Math.round(s.x)+inset,Math.round(s.y)+inset,size,size);return true;
  }catch(_){return false}finally{ctx.restore()}
}
// Recessed mechanical housing under the original artist blade. The rim
// is decorative and cannot enlarge the actual hazard or alter its cycle.
function r292HazardMotion(now,seed,active,warning,still){
  const time=Math.max(0,Number(now)||0),phase=(time/630+(Number(seed)||0)*.173)%1;
  const p=phase<0?phase+1:phase;
  return {spin:still?0:active?time/54+(Number(seed)||0)*.7:warning?Math.sin(time/105+(Number(seed)||0))*.42:0,
    lift:active?.78:warning?.68:.48,glow:still?.8:.78+.18*Math.sin(2*Math.PI*p),
    sparks:active&&!still,phase:p};
}
function r292DrawBladeMechanism(s,active,warning,still,now,seed){
  const t=C.tile,cx=s.x+t/2,cy=s.y+t/2,m=r292HazardMotion(now,seed,active,warning,still);
  ctx.save();try{
    ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();ctx.shadowBlur=0;
    // Recessed concentric bearing races, riveted plates and worn radial slots.
    for(const [radius,width,colour] of [[.365,.045,"#242228"],[.328,.027,"#857b6d"],[.285,.023,"#3d3735"]]){
      ctx.strokeStyle=colour;ctx.lineWidth=Math.max(1,t*width);ctx.beginPath();ctx.arc(cx,cy,t*radius,0,Math.PI*2);ctx.stroke();
    }
    for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.strokeStyle=i%2?"#494440":"#6d6358";ctx.lineWidth=Math.max(1,t*.025);ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*t*.33,cy+Math.sin(a)*t*.33);ctx.lineTo(cx+Math.cos(a)*t*.40,cy+Math.sin(a)*t*.40);ctx.stroke()}
    if(m.sparks){ctx.globalAlpha*=.19;ctx.strokeStyle="#c8bbae";ctx.lineWidth=Math.max(1,t*.04);for(let i=0;i<3;i++){const a=m.spin+i*Math.PI*2/3;ctx.beginPath();ctx.arc(cx,cy,t*.35,a-.47,a);ctx.stroke()}}
  }finally{ctx.restore()}
}
function r292DrawEmberAtmosphere(s,active,warning,now,still){
  if(!active&&!warning)return;
  const t=C.tile,cx=s.x+t/2,cy=s.y+t/2,m=r292HazardMotion(now,0,active,warning,still);
  ctx.save();try{
    ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();ctx.shadowBlur=0;
    const g=ctx.createRadialGradient(cx,cy,t*.06,cx,cy,t*.46);
    g.addColorStop(0,"rgba(255,131,49,"+(active?.22*m.glow:.08)+")");g.addColorStop(.6,"rgba(197,63,20,.08)");g.addColorStop(1,"rgba(197,63,20,0)");
    ctx.fillStyle=g;ctx.fillRect(s.x,s.y,t,t);
    if(active&&!still)for(let i=0;i<5;i++){
      const phase=(m.phase+i*.213)%1,alpha=Math.sin(Math.PI*phase)*.64;
      ctx.globalAlpha=alpha;ctx.fillStyle=i%2?"#da7537":"#ffd5a0";
      const x=cx+((i*7)%11-5)*t*.045+Math.sin(phase*5+i)*t*.055,y=cy+t*(.24-phase*.58);
      const size=Math.max(1,t*.035*(1-phase*.5));ctx.fillRect(Math.round(x),Math.round(y),size,size*1.6);
    }
  }finally{ctx.restore()}
}
function r292DrawBoulderDust(cx,cy,t,dx,dy,progress){
  const p=Math.max(0,Math.min(1,progress));
  ctx.save();try{
    ctx.shadowBlur=0;
    for(let i=0;i<5;i++){
      const life=(p+i*.167)%1,a=Math.sin(Math.PI*life),dist=t*(.18+life*.42),side=(i-2)*t*(.055+life*.025);
      const x=cx-dx*dist+dy*side,y=cy-dy*dist+dx*side+t*.15;
      ctx.globalAlpha=a*.27;ctx.fillStyle=i%2?"#9f8976":"#72685c";
      ctx.beginPath();ctx.ellipse(x,y,t*(.028+life*.045),t*(.017+life*.023),0,0,Math.PI*2);ctx.fill();
    }
  }finally{ctx.restore()}
}
function r286DrawBladeHousing(s,active,warning){
  const t=C.tile,cx=s.x+t/2,cy=s.y+t/2;
  ctx.save();try{
    ctx.shadowBlur=0;
    ctx.fillStyle="rgba(15,13,17,.62)";ctx.beginPath();ctx.arc(cx,cy+t*.035,t*.43,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#4d4948";ctx.lineWidth=Math.max(1,t*.055);ctx.beginPath();ctx.arc(cx,cy,t*.39,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle="#a19787";ctx.lineWidth=Math.max(1,t*.025);ctx.beginPath();ctx.arc(cx,cy,t*.40,Math.PI,Math.PI*1.72);ctx.stroke();
    ctx.strokeStyle="#272327";ctx.beginPath();ctx.arc(cx,cy,t*.40,0,Math.PI*.76);ctx.stroke();
    for(const [dx,dy] of [[-.29,-.29],[.29,-.29],[-.29,.29],[.29,.29]]){
      const x=Math.round(cx+t*dx),y=Math.round(cy+t*dy),r=Math.max(1,t*.035);
      ctx.fillStyle="#25232a";ctx.beginPath();ctx.arc(x,y,r*1.5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=warning?"#bca16c":active?"#ba8974":"#827d73";ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
  }finally{ctx.restore()}
}
// R286: local warning marks belong to the mechanism rather than a
// glowing square around every stone. Active is solid; warning is dashed.
// No change to cell ownership, active timing, damage, or projectile lanes.
function r286DrawIntegratedHazardCue(s,kind,active,warning,still){
  if(!active&&!warning)return;
  const t=C.tile,cx=s.x+t/2,cy=s.y+t/2,r=t*.43,m=t*.10;
  ctx.save();try{
    ctx.shadowBlur=0;ctx.globalAlpha=active?1:.88;
    ctx.strokeStyle=active?P.red:P.gold;ctx.lineWidth=Math.max(1,t*(active?.057:.043));
    if(!active)ctx.setLineDash([Math.max(2,t*.075),Math.max(2,t*.065)]);
    ctx.beginPath();
    if(kind==="blade"){
      // Four short rim sectors on the recessed circular saw housing.
      for(let n=0;n<4;n++){const a=n*Math.PI/2+.30;ctx.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);ctx.arc(cx,cy,r,a,a+.56)}
    }else if(kind==="embers"){
      // Heat fissures along the two exposed edges of the coal bed.
      for(const dir of [-1,1]){
        const y=cy+dir*t*.40;ctx.moveTo(cx-t*.24,y);ctx.lineTo(cx-t*.08,y-dir*m*.25);ctx.lineTo(cx+t*.08,y);ctx.lineTo(cx+t*.24,y-dir*m*.25);
      }
    }else{
      // Two compact indicators beside each opposing launcher.
      for(const dir of [-1,1]){
        const x=cx+dir*t*.42;ctx.moveTo(x,cy-t*.27);ctx.lineTo(x-dir*m,cy-t*.27);ctx.moveTo(x,cy+t*.27);ctx.lineTo(x-dir*m,cy+t*.27);
      }
    }
    ctx.stroke();if(!active)ctx.setLineDash([]);
  }finally{ctx.restore()}
}
// R296: a crossing is a room of recessed row-end launchers, not a
// carpet of identical crossbow icons. The authoritative cell list stays intact.
function r296ArrowCrossingPlan(hazard){
  const cells=hazard.cells||[],keys=new Set(cells.map(c=>c.x+","+c.y));
  return cells.map(c=>({cell:c,left:!keys.has((c.x-1)+","+c.y),right:!keys.has((c.x+1)+","+c.y)}));
}
function r296DrawArrowEnd(s,dir,active,warning,now,still,art){
  const t=C.tile,x=s.x+t*(dir>0?.18:.82),y=s.y+t*.5,cycle=r292CrossbowCycle(now,dir,active,warning,still,t);
  ctx.save();try{
    ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();ctx.shadowBlur=0;ctx.imageSmoothingEnabled=false;
    ctx.translate(x,y);ctx.scale(dir,1);
    // Hewn stone recess, iron lip, dark firing slit and retaining rivets.
    ctx.fillStyle="#252329";ctx.fillRect(-t*.13,-t*.36,t*.31,t*.72);
    ctx.fillStyle="#65605b";ctx.fillRect(-t*.105,-t*.32,t*.25,t*.075);
    ctx.fillStyle="#413c3a";ctx.fillRect(-t*.105,t*.255,t*.25,t*.065);
    ctx.fillStyle="#151419";ctx.fillRect(-t*.065,-t*.24,t*.16,t*.48);
    ctx.fillStyle="#9c8c72";for(const dy of [-.29,.28])ctx.fillRect(-t*.04,t*dy,Math.max(1,t*.04),Math.max(1,t*.04));
    ctx.globalAlpha*=active||warning?1:.75;
    let drawn=false;
    if(art?.complete&&art.naturalWidth===16&&art.naturalHeight===16){
      ctx.save();try{ctx.translate(t*.025-cycle.recoil,0);ctx.rotate(Math.PI/4);const size=Math.max(1,Math.round(t*.40));ctx.drawImage(art,-size/2,-size/2,size,size);drawn=true}catch(_){}finally{ctx.restore()}
    }
    if(!drawn){
      ctx.fillStyle="#55402f";ctx.fillRect(-t*.08,-t*.035,t*.25,t*.07);
      ctx.strokeStyle="#9c9a90";ctx.lineWidth=Math.max(1,t*.032);ctx.beginPath();ctx.moveTo(t*.07,-t*.18);ctx.lineTo(t*.15,0);ctx.lineTo(t*.07,t*.18);ctx.stroke();
    }
    if(warning||active){ctx.fillStyle=active?"#e07c65":"#d4ad63";ctx.fillRect(t*.075,-t*.23,Math.max(1,t*.045),Math.max(1,t*.07))}
  }finally{ctx.restore()}
}
// R325: physical crossbow animation uses the same progress as the damaging bolt.
function r325CrossbowPose(state,still=false){
  const p=Number(state?.progress);
  const flight=Boolean(state?.firing)&&Number.isFinite(p)&&p>=0&&p<1;
  const loading=state?.warning?Math.max(0,Math.min(1,1+(Number.isFinite(p)?p:0)*.55)):0;
  return {draw:state?.warning?(still?1:loading):flight?0:.2,recoil:flight&&!still?Math.max(0,1-p*8):0,
    loaded:Boolean(state?.warning),flash:flight&&p<.10};
}
function r325DrawCrossbowLauncher(s,dir,state,still){
  const t=C.tile,pose=r325CrossbowPose(state,still),x=s.x+t*(dir>0?.32:.68),y=s.y+t*.5;
  ctx.save();try{
    ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();ctx.translate(x,y);ctx.scale(dir,1);
    ctx.shadowBlur=0;ctx.imageSmoothingEnabled=false;
    const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x*t,y*t,w*t,h*t)};
    // Chiselled alcove with a bolted iron mounting plate and two timber braces.
    rect("#272528",-.31,-.43,.53,.86);rect("#777068",-.29,-.41,.48,.075);
    rect("#4a4542",-.29,.34,.48,.07);rect("#171619",-.25,-.32,.39,.64);
    for(const dy of [-.27,.24]){rect("#615747",-.23,dy,.16,.07);rect("#b4a285",-.21,dy+.015,.035,.035)}
    rect("#34383a",-.20,-.26,.22,.52);rect("#716e65",-.19,-.25,.04,.50);
    // R460: forged mounting straps, rivets and an inset winding drum.
    for(const dy of [-.36,.30]){rect("#292e32",-.28,dy,.43,.055);for(const dx of [-.25,.09])rect("#b7a17b",dx,dy+.012,.027,.027)}
    rect("#17191c",-.24,-.14,.15,.28);rect("#9b8155",-.22,-.12,.11,.24);
    for(const dy of [-.09,-.03,.03,.09])rect("#54452f",-.22,dy,.11,.018);
    const k=pose.recoil*.065;
    // Crossbow stock, rail, steel nose and brass trigger housing.
    rect("#39291e",-.22-k,-.075,.59,.15);rect("#8b6741",-.20-k,-.065,.53,.09);
    rect("#b9935e",-.18-k,-.060,.42,.025);rect("#55585a",-.04-k,-.04,.38,.075);
    rect("#b0a89a",.27-k,-.033,.09,.045);rect("#b29967",-.16-k,.045,.12,.06);
    // Limbs and string: drawn while warning, released when authoritative flight starts.
    const tip=.20-k,mid=.32-k,draw=.22-k-.28*pose.draw;
    ctx.lineCap="round";ctx.lineJoin="round";ctx.strokeStyle="#272629";ctx.lineWidth=Math.max(2,t*.11);
    ctx.beginPath();ctx.moveTo(tip*t,-.32*t);ctx.lineTo((mid-.09)*t,-.25*t);ctx.lineTo(mid*t,-.12*t);ctx.lineTo(mid*t,.12*t);ctx.lineTo((mid-.09)*t,.25*t);ctx.lineTo(tip*t,.32*t);ctx.stroke();
    ctx.strokeStyle="#8b8f8e";ctx.lineWidth=Math.max(1,t*.052);ctx.stroke();
    ctx.strokeStyle="#d2bda1";ctx.lineWidth=Math.max(1,t*.027);
    ctx.beginPath();ctx.moveTo(tip*t,-.32*t);ctx.lineTo(draw*t,0);ctx.lineTo(tip*t,.32*t);ctx.stroke();
    if(pose.loaded){rect("#c29b61",-.12,-.018,.45,.035);rect("#eee1cc",.31,-.038,.07,.075);rect("#9d4936",-.12,-.045,.07,.09)}
    // Steady mechanical indicator, not a flashing warning.
    rect("#17191c",-.26,.18,.10,.10);rect(state?.warning?"#e5be70":state?.firing?"#d96e53":"#565951",-.24,.20,.06,.06);
    if(pose.flash){rect("#e7b477",.38,-.035,.08,.07)}
  }finally{ctx.restore()}
}
function r298DrawMechanicalArrowCrossing(hazard,elapsed,now,still){
  const t=C.tile;
  for(const cell of hazard.cells||[]){
    if(!tileInRenderView(cell.x,cell.y,2)||!visibleTo(focus,cell.x,cell.y))continue;
    const state=SYS.hazardCellState(hazard,cell.x,cell.y,elapsed),s=ws(cell.x,cell.y);
    const source=cell.direction>0?cell.x===cell.laneStart:cell.x===cell.laneEnd;
    const receiver=cell.direction>0?cell.x===cell.laneEnd:cell.x===cell.laneStart;
    ctx.save();try{
      ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();ctx.shadowBlur=0;
      // Narrow groove with inset iron tracks; surrounding stone remains intact.
      ctx.fillStyle="#29262b";ctx.fillRect(s.x,s.y+t*.44,t,t*.12);
      ctx.fillStyle="#74695c";ctx.fillRect(s.x,s.y+t*.44,t,Math.max(1,t*.025));
      ctx.fillStyle="#151318";ctx.fillRect(s.x,s.y+t*.535,t,Math.max(1,t*.025));
      if(state.warning||state.firing){
        ctx.fillStyle=state.active?"#bd5746":"#b79a5e";
        for(const dx of [.19,.68])ctx.fillRect(s.x+t*dx,s.y+t*.36,t*.13,Math.max(1,t*.035));
      }
      if(source)r325DrawCrossbowLauncher(s,cell.direction,state,still);
      if(receiver){ctx.fillStyle="#27242a";ctx.fillRect(s.x+t*(cell.direction>0?.78:.04),s.y+t*.31,t*.18,t*.38);ctx.fillStyle="#100f14";ctx.fillRect(s.x+t*(cell.direction>0?.83:.08),s.y+t*.40,t*.09,t*.20)}
      if(state.firing){
        const worldX=cell.direction>0?cell.laneStart+state.bolt:cell.laneEnd+1-state.bolt;
        const travel=still&&state.active?t*.5:(worldX-cell.x)*t;
        if(travel>-t*.35&&travel<t*1.35){
          if(!r248WebDrawBolt(s,travel,s.y+t*.50,cell.direction)){
            ctx.save();try{ctx.translate(s.x+travel,s.y+t*.50);ctx.scale(cell.direction,1);ctx.fillStyle="#a88c64";ctx.fillRect(-t*.28,-t*.025,t*.43,t*.05);ctx.fillStyle="#e5e0d9";ctx.beginPath();ctx.moveTo(t*.28,0);ctx.lineTo(t*.10,-t*.075);ctx.lineTo(t*.10,t*.075);ctx.closePath();ctx.fill()}finally{ctx.restore()}
          }
        }
      }
    }finally{ctx.restore()}
  }
}
function r296DrawArrowCrossing(hazard,elapsed,now,still){
  if(hazard.r298ArrowMechanism)return r298DrawMechanicalArrowCrossing(hazard,elapsed,now,still);
  // One lookup per group, rather than scanning the full cell list twice
  // for every visible tile. Group state is identical by SYS ownership.
  const states=new Map(),art=lostSizzlerPixelAssets.hazardCrossbowR286,t=C.tile;
  for(const {cell,left,right} of r296ArrowCrossingPlan(hazard)){
    if(!tileInRenderView(cell.x,cell.y,2)||!visibleTo(focus,cell.x,cell.y))continue;
    if(!states.has(cell.group))states.set(cell.group,SYS.hazardCellState(hazard,cell.x,cell.y,elapsed));
    const state=states.get(cell.group),active=Boolean(state.active),warning=Boolean(state.warning),s=ws(cell.x,cell.y);
    ctx.save();try{
      ctx.shadowBlur=0;ctx.imageSmoothingEnabled=false;
      // Preserve the existing flagstone/carpet artwork. Only narrow inlaid
      // metal guides and phase indicators sit on top of the floor.
      ctx.fillStyle="#383338";ctx.fillRect(s.x+t*.18,s.y+t*.49,t*.64,Math.max(1,t*.025));
      if(active||warning){
        ctx.fillStyle=active?"rgba(203,74,52,.76)":"rgba(206,164,81,.76)";
        const w=active?t*.84:t*.38;
        for(const dy of [.28,.72])ctx.fillRect(s.x+(t-w)/2,s.y+t*dy,w,Math.max(1,t*.035));
      }
      if(left)r296DrawArrowEnd(s,1,active,warning,now,still,art);
      if(right)r296DrawArrowEnd(s,-1,active,warning,now,still,art);
      // Stagger bolts across the lane; all active cells still show the
      // danger indicators. No decorative bolt is a new damage source.
      if(active&&((cell.x+cell.y)%3+3)%3===0)r286DrawArrowLane(s,0,now,still);
      if(active&&((cell.x+cell.y)%3+3)%3===1)r286DrawArrowLane(s,1,now,still);
    }finally{ctx.restore()}
  }
}
// R333: physical iron cassette with inset channels, toothed drive collar and
// three-state mechanical warning lamps. Preserve the approved saw and hole art.
function r333DrawBladeCassette(s,active,warning){
  const t=C.tile,cx=s.x+t*.5,cy=s.y+t*.5;
  ctx.save();try{
    ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();ctx.shadowBlur=0;
    const rect=(col,x,y,w,h)=>{ctx.fillStyle=col;ctx.fillRect(s.x+x*t,s.y+y*t,w*t,h*t)};
    rect("#29282a",.035,.035,.93,.93);rect("#777064",.055,.055,.89,.035);rect("#5a544c",.055,.09,.035,.82);
    rect("#18191b",.055,.91,.89,.035);rect("#343236",.91,.09,.035,.82);
    for(const y of [.105,.815]){
      rect("#17181b",.10,y,.80,.08);rect("#58554f",.13,y+.015,.74,.018);
      for(const x of [.16,.31,.65,.80])rect("#a29881",x,y+.039,.028,.024);
    }
    for(const x of [.105,.815]){
      rect("#17181b",x,.235,.08,.53);rect("#5d584f",x+.016,.26,.018,.48);
    }
    ctx.fillStyle="#101115";ctx.beginPath();ctx.arc(cx,cy,t*.385,0,Math.PI*2);ctx.fill();
    // Small external warning lenses are readable even at low quality.
    const col=active?"#d96e53":warning?"#e5be70":"#565951";
    for(const x of [.105,.795]){rect("#151618",x,.455,.10,.09);rect(col,x+.023,.475,.054,.05);rect(active||warning?"#f3d5a0":"#78796a",x+.027,.479,.026,.013)}
  }finally{ctx.restore()}
}
function r333DrawBladeDrive(s,active,warning,still,now,seed){
  const t=C.tile,cx=s.x+t*.5,cy=s.y+t*.5,m=r292HazardMotion(now,seed,active,warning,still);
  ctx.save();try{
    ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();ctx.shadowBlur=0;
    // Exposed transmission teeth encircle the saw; the actual blade rotates
    // separately, leaving the outer iron race readable in every phase.
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6+(active?m.spin*.25:warning?m.spin*.12:0),r=t*.32;
      ctx.strokeStyle=i%2?"#706b61":"#a49a86";ctx.lineWidth=Math.max(1,t*.029);
      ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);ctx.lineTo(cx+Math.cos(a)*t*.367,cy+Math.sin(a)*t*.367);ctx.stroke();
    }
    ctx.strokeStyle="#332e2b";ctx.lineWidth=Math.max(1,t*.025);ctx.beginPath();ctx.arc(cx,cy,t*.314,0,Math.PI*2);ctx.stroke();
  }finally{ctx.restore()}
}
// R346: original four swept, sharpened steel blades; the housing and
// authoritative phase remain unchanged. Draw in local rotor coordinates.
function r346DrawSteelRotor(size,active,warning){
  const r=size*.49,shade=active?"#53636e":warning?"#555b63":"#3f454d",
    face=active?"#b6c8cf":warning?"#9ca9ae":"#707b82",
    edge=active?"#f5f8e9":warning?"#e1d4b2":"#a0a9a8";
  ctx.save();try{
    ctx.shadowBlur=0;
    for(let i=0;i<4;i++){
      ctx.save();try{
        ctx.rotate(i*Math.PI/2);
        const poly=(colour,points)=>{ctx.fillStyle=colour;ctx.beginPath();points.forEach(([x,y],n)=>n?ctx.lineTo(x*r,y*r):ctx.moveTo(x*r,y*r));ctx.closePath();ctx.fill()};
        poly("#171d23",[[.08,-.20],[.36,-.39],[.83,-.32],[1,-.10],[.83,.18],[.35,.33],[.08,.18]]);
        poly(shade,[[.14,-.16],[.39,-.32],[.79,-.27],[.94,-.09],[.78,.12],[.36,.27],[.14,.15]]);
        poly(face,[[.25,-.13],[.43,-.26],[.78,-.23],[.91,-.09],[.71,.015],[.35,.12]]);
        poly(edge,[[.39,-.32],[.83,-.32],[1,-.10],[.91,-.09],[.78,-.23],[.43,-.26]]);
        poly("#333c46",[[.37,.17],[.72,.06],[.78,.12],[.36,.27]]);
        // Forged bevel and recessed strengthening rib.
        poly("#77848b",[[.23,-.08],[.39,-.17],[.69,-.14],[.38,-.04]]);
        poly(edge,[[.43,-.26],[.78,-.23],[.86,-.14],[.76,-.19]]);
      }finally{ctx.restore()}
    }
    ctx.fillStyle="#20252c";ctx.beginPath();ctx.arc(0,0,r*.32,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle=face;ctx.lineWidth=Math.max(1,r*.06);ctx.beginPath();ctx.arc(0,0,r*.24,0,Math.PI*2);ctx.stroke();
  }finally{ctx.restore()}
}
// Use the simulation clock, not wall time, for the blade warning tell.
function r446BladePose(hazard,state,elapsed,reduced){
  const period=hazard.period||2300, warningMs=hazard.warningMs||700;
  const within=Math.max(0,Number(elapsed||0)+Number(hazard.phase||0))%period;
  const progress=state.warning?Math.min(1,within/warningMs):0;
  return {size:state.active?.94:state.warning?(reduced?.80:.64+.16*progress):.64,
    spin:reduced?0:state.active?Math.PI/4+(within-warningMs)/54:state.warning?progress*progress*Math.PI/4:0};
}
// R485: native hardware for the three new mechanical galleries. The
// simulation supplies warning/active/recovery, so reduced-motion and rich
// rendering agree exactly on dangerous tiles.
function r486DrawGalleryCell(s,hazard,cell,state,reduced){
  const t=C.tile,warning=state.warning===true,active=state.active===true,spent=state.stage==="spent",
    progress=Math.max(0,Math.min(1,Number(state.progress)||0)),segment=cell.r485Segment,horizontal=cell.r485Axis!=="v";
  const rect=(c,x,y,w,h)=>{ctx.fillStyle=c;ctx.fillRect(s.x+x*t,s.y+y*t,w*t,h*t)};
  const path=(c,width,points,fill=false)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(s.x+x*t,s.y+y*t):ctx.moveTo(s.x+x*t,s.y+y*t));if(fill){ctx.closePath();ctx.fillStyle=c;ctx.fill()}else{ctx.strokeStyle=c;ctx.lineWidth=Math.max(1,width*t);ctx.stroke()}};
  const ring=(c,x,y,r,fill=false)=>{ctx.beginPath();ctx.arc(s.x+x*t,s.y+y*t,r*t,0,Math.PI*2);if(fill){ctx.fillStyle=c;ctx.fill()}else{ctx.strokeStyle=c;ctx.lineWidth=Math.max(1,t*.035);ctx.stroke()}};
  ctx.save();try{
    ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    if(hazard.type==="counterweight"){
      // Bronze plate and continuous floor chain, connected to two heavy
      // articulated hammers. The plate only actuates; it is never a hitbox.
      const plate=segment===0,pressed=state.stage==="pressed"||active,linked=warning||pressed;
      const orient=points=>points.map(([x,y])=>horizontal?[x,y]:[y,x]);
      const rail=(c,w,p)=>path(c,w,orient(p));
      rail("#24262a",.13,[[plate?.50:0,.50],[segment===2?.50:1,.50]]);
      rail(linked?"#bd9260":"#766958",.045,[[plate?.50:0,.50],[segment===2?.50:1,.50]]);
      for(let i=0;i<5;i++){const x=.1+i*.18;if((plate&&x<.50)||(segment===2&&x>.50))continue;rail("#b39a75",.023,[[x,.45],[x,.55]])}
      if(plate){
        rect("#27241e",.20,.20,.60,.60);rect("#69513a",.23,.23,.54,.54);
        rect(pressed?"#7a6c4b":"#b29660",.28,.28,.44,.44);rect("#5e5036",.31,.31,.38,.38);
        path(linked?"#f1d087":"#bf9f61",.045,[[.36,.43],[.50,.57],[.64,.43]]);
        rect("#262b26",.40,.67,.20,.05);rect(linked?"#e2bb64":"#88a884",.43,.67,.14,.035);
      }else{
        rect("#262426",.17,.18,.66,.66);rect("#6a6254",.20,.21,.60,.60);rect("#342f31",.24,.26,.52,.51);
        const swing=active?.32:warning?(reduced?.18:.04+progress*.17):.02;
        ring("#222328",.50,.17,.10,true);ring("#b0a18b",.50,.17,.065);
        path("#45454b",.12,[[.50,.18],[.50+swing,.43]]);path("#a4a6a2",.04,[[.49,.20],[.49+swing,.43]]);
        rect("#22262b",.21+swing*.45,.35+swing,.54,.23);rect("#777e81",.24+swing*.45,.37+swing,.48,.17);
        rect("#c2bca5",.25+swing*.45,.38+swing,.46,.035);
        for(const x of [.30,.42,.54,.66])rect("#45484d",x+swing*.45,.50+swing,.045,.06);
        if(active){path("#ffd088",.045,[[.20,.78],[.34,.70],[.45,.84],[.60,.73],[.78,.80]]);}
      }
    }else if(hazard.type==="runeMine"){
      // Segments join into a four-tile rune seal; shattered cold stone
      // communicates that this one-use mechanism cannot fire again.
      const cx=segment%2?.05:.95,cy=segment>=2?.05:.95;
      rect("#272831",.13,.13,.74,.74);rect(spent?"#514d50":"#766785",.17,.17,.66,.66);
      rect("#34313b",.21,.21,.58,.58);
      const glyph=spent?"#6f6b70":active?"#ffe2a0":warning?"#f4c274":"#a39abd";
      path(glyph,.046,[[.18,.5],[.5,.18],[.82,.5],[.5,.82],[.18,.5]]);
      path(glyph,.045,[[.50,.50],[cx,.50],[cx,cy]]);
      if(spent){
        path("#191c24",.07,[[.28,.14],[.56,.38],[.39,.53],[.69,.84]]);
        path("#999095",.024,[[.30,.15],[.58,.38],[.41,.53],[.71,.84]]);
      }else if(active){
        path("rgba(238,128,76,.65)",.08,[[.12,.50],[.50,.10],[.89,.50],[.50,.90],[.12,.50]]);
        ring("#ffe1a0",.50,.50,reduced?.19:.12+progress*.19);
        for(const [x,y] of [[.31,.33],[.69,.33],[.31,.67],[.69,.67]])rect("#ffdfae",x,y,.045,.045);
      }else if(warning){ring("#f3c371",.5,.5,.12+progress*.14);rect("#f3c371",.46,.46,.08,.08)}
      else ring("#8b80a8",.50,.50,.06,true);
    }else if(hazard.type==="siphonGrate"){
      rect("#23212d",.20,.20,.60,.60);rect("#847354",.23,.23,.54,.54);rect("#353044",.27,.27,.46,.46);
      for(let i=0;i<4;i++){rect("#181b27",.32+i*.096,.31,.054,.38);rect("#a3967e",.31+i*.096,.31,.023,.38)}
      const hue=active?"#e3c4ff":warning?"#eec576":"#776d8d";
      for(const [x,y] of [[.25,.25],[.72,.25],[.25,.72],[.72,.72]])rect(hue,x,y,.035,.035);
      if(segment===0){ring("#786b99",.50,.50,.19);ring(hue,.50,.50,.075,true)}
      if(active){
        for(const [x,y] of [[.24,.24],[.76,.24],[.24,.76],[.76,.76]]){
          const a=reduced?.55:.30+progress*.60,xx=x+(.50-x)*a,yy=y+(.50-y)*a;
          path("#ac86eb",.04,[[x,y],[xx,yy],[.5,.5]]);ring("#e9d4ff",xx,yy,.04,true);
        }
        ring("#d8b8ff",.5,.5,.28);
      }else if(warning)ring("#efcb80",.5,.5,.29);
    }
    if(warning||active){
      const hue=active?(hazard.type==="siphonGrate"?"#d7b5ff":"#ef825a"):"#eac37b";
      ctx.strokeStyle=hue;ctx.lineWidth=Math.max(1,t*.045);ctx.strokeRect(s.x+t*.08,s.y+t*.08,t*.84,t*.84);
      rect(hue,.13,.91,.74*(active?1-progress:progress),.045);
    }
  }finally{ctx.restore()}
}
function r485DrawGalleryCell(s,hazard,cell,state,reduced){
  const t=C.tile,active=Boolean(state.active),warning=Boolean(state.warning),recover=state.stage==="recover",progress=Math.max(0,Math.min(1,Number(state.progress)||0));
  const rect=(c,x,y,w,h)=>{ctx.fillStyle=c;ctx.fillRect(s.x+x*t,s.y+y*t,w*t,h*t)};
  const path=(c,width,points,fill=false)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(s.x+x*t,s.y+y*t):ctx.moveTo(s.x+x*t,s.y+y*t));if(fill){ctx.closePath();ctx.fillStyle=c;ctx.fill()}else{ctx.strokeStyle=c;ctx.lineWidth=Math.max(1,width*t);ctx.stroke()}};
  const circle=(c,x,y,r,fill=true)=>{ctx.beginPath();ctx.arc(s.x+x*t,s.y+y*t,r*t,0,Math.PI*2);if(fill){ctx.fillStyle=c;ctx.fill()}else{ctx.strokeStyle=c;ctx.lineWidth=Math.max(1,t*.035);ctx.stroke()}};
  ctx.save();try{
    ctx.beginPath();ctx.rect(s.x,s.y,t,t);ctx.clip();ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;
    const lamp=active?"#e87759":warning?"#f1c56c":"#64645c",bright=active?"#ffd0a1":"#f3d49a";
    if(hazard.type==="crusher"){
      // Recessed steel impact plate with a suspended slab, twin guides
      // and contrasting descent/strike silhouette.
      rect("#292528",.13,.12,.74,.76);rect("#66616a",.16,.15,.68,.70);rect("#343137",.19,.20,.62,.60);
      for(const x of [.20,.75]){rect("#17191e",x,.16,.055,.68);rect("#b3a38c",x+.015,.18,.018,.64)}
      rect("#232328",.25,.28,.50,.42);rect("#4e4b4c",.27,.31,.46,.34);
      for(let i=0;i<4;i++){rect("#29292c",.30+i*.10,.34,.04,.27)}
      const drop=active?.47:warning?(reduced?.30:.05+.25*progress):recover?.10:.025;
      for(const x of [.24,.70]){rect("#30363a",x,.06,.06,.20+drop);rect("#8e9798",x+.013,.08,.021,.17+drop)}
      rect("#1d2024",.12,.05+drop,.76,.27);rect("#6b7379",.15,.07+drop,.70,.18);rect("#aeb2ac",.16,.08+drop,.68,.045);rect("#41494d",.16,.22+drop,.68,.06);
      for(const x of [.19,.77]){rect("#29292b",x,.15+drop,.035,.048);rect("#d2c4a8",x+.009,.15+drop,.014,.021)}
      if(active){rect("rgba(212,88,51,.45)",.15,.74,.70,.08);rect(bright,.25,.78,.50,.035)}
      rect("#202022",.09,.82,.12,.09);rect(lamp,.11,.84,.08,.05);rect("#202022",.79,.82,.12,.09);rect(lamp,.81,.84,.08,.05);
    }else if(hazard.type==="gasVent"){
      const core=cell.r485Segment===0;
      if(core){
        rect("#252d27",.24,.24,.52,.52);rect("#6d7762",.28,.28,.44,.44);
        circle("#27372d",.50,.50,.20);circle("#899b73",.50,.50,.16,false);
        for(let i=0;i<3;i++)rect("#141e19",.38,.39+i*.09,.24,.045);
        for(const [x,y] of [[.30,.30],[.67,.30],[.30,.67],[.67,.67]])rect("#a8b18c",x,y,.03,.03);
      }else{
        // Small inlaid perforations define the actual outer cloud footprint;
        // no decorative gas is painted outside it.
        for(const [x,y] of [[.41,.41],[.55,.41],[.41,.55],[.55,.55]]){rect("#555e48",x,y,.055,.055);rect("#282f25",x+.012,y+.012,.03,.03)}
      }
      if(warning){circle("#e6c57b",.5,.5,.27,false);path("#e6c57b",.03,[[.37,.27],[.50,.18],[.63,.27]])}
      if(active){
        const drift=reduced?0:(progress-.5)*.12;
        for(const [x,y,r] of [[.32,.45,.18],[.52,.34,.20],[.67,.52,.19],[.46,.67,.20]])circle("rgba(132,166,76,.47)",x+drift,y,r);
        for(const [x,y,r] of [[.40,.40,.10],[.59,.55,.11],[.39,.62,.08]])circle("rgba(199,224,116,.65)",x-drift,y,r);
        path("#dcdf9a",.035,[[.28,.71],[.35,.77],[.42,.71]]);
      }
      rect(lamp,.16,.82,.09,.05);rect(lamp,.75,.82,.09,.05);
    }else if(hazard.type==="echoSeal"){
      // A square brass resonance plate, with two distinct warning indicators.
      rect("#24232a",.13,.13,.74,.74);rect("#7f6857",.17,.17,.66,.66);
      rect("#39323d",.23,.23,.54,.54);
      for(const [x,y] of [[.24,.24],[.70,.24],[.24,.70],[.70,.70]])rect("#b8a182",x,y,.06,.06);
      circle("#17191f",.5,.5,.22);circle(active?"#f6a9d9":warning?"#e6bf79":"#907397",.5,.5,.18,false);
      path(active?"#ffd0eb":"#b998c3",.045,[[.38,.5],[.5,.36],[.62,.5],[.5,.64],[.38,.5]]);
      rect(state.pulse===0&&warning?"#ffdb80":"#4a403d",.30,.76,.13,.06);
      rect(state.pulse===1&&(warning||active)?"#ffdb80":"#4a403d",.57,.76,.13,.06);
      if(active){circle("#f3a0cf",.5,.5,reduced?.32:.23+.12*progress,false);circle("#fce1ed",.5,.5,.08)}
    }else if(hazard.type==="gravewheel"){
      const safe=state.stage==="safe",left=cell.r485Segment%2===0,top=cell.r485Segment<2;
      const cx=left?.81:.19,cy=top?.81:.19,metal=active?"#f6a881":warning?"#e8c078":safe?"#92d5a0":"#827d73";
      rect("#202125",.08,.08,.84,.84);rect("#746d60",.13,.13,.74,.74);rect("#35363b",.18,.18,.64,.64);
      for(const [x,y] of [[.22,.22],[.72,.22],[.22,.72],[.72,.72]])rect("#b3a28a",x,y,.055,.055);
      circle("#1e2025",cx,cy,.14);circle(metal,cx,cy,.11,false);
      path(metal,.055,[[.30,.50],[.50,.30],[.70,.50],[.50,.70],[.30,.50]]);
      if(safe){path("#c8f0b6",.065,[[.32,.49],[.46,.63],[.68,.35]]);circle("#92d5a0",.50,.50,.26,false)}
      else if(active){path("#ed9a73",.09,[[.28,.28],[.72,.72]]);path("#ed9a73",.09,[[.72,.28],[.28,.72]])}
      else if(warning){circle("#e8c078",.5,.5,.24,false)}
      rect(metal,.42,.82,.16,.06);
    }else if(hazard.type==="ironMaw"){
      // Paired riveted jaws. One notch on each end, two on the late plate.
      // Keep the open and closed silhouettes distinct with motion disabled.
      const vertical=cell.r485Axis==="v",middle=cell.r485Segment===1;
      const steel=active?"#ffcf9e":warning?"#ffdc85":"#a5b2bf";
      const gap=active ? .015 : warning&&!reduced ? .23-.11*progress : .23;
      rect("#191821",.10,.10,.80,.80);
      if(vertical)rect("#9c643e",.45,0,.10,1);
      else rect("#9c643e",0,.45,1,.10);
      rect("#281e22",.19,.19,.62,.62);
      for(const d of [-1,1]){
        const point=(x,y)=>vertical?[.5+d*y,x]:[x,.5+d*y];
        path("#736052",.11,[point(.18,gap+.09),point(.82,gap+.09)]);
        for(const x of [.30,.50,.70]){
          path(steel,.03,[point(x-.085,gap+.09),point(x,gap),point(x+.085,gap+.09)],true);
        }
        for(const x of [.20,.80])circle("#352f37",...point(x,gap+.09),.035);
      }
      for(const x of middle?[.39,.54]:[.465])rect(lamp,x,.79,.07,.07);
    }else if(hazard.type==="alarmConduit"){
      // Brass bell inset, clapper silhouette and directional wire; no rapid flash.
      const horizontal=cell.r485Axis!=="v";
      if(horizontal){rect("#4f3d2d",0,.46,1,.08);rect("#bb8751",0,.48,1,.025)}
      else{rect("#4f3d2d",.46,0,.08,1);rect("#bb8751",.48,0,.025,1)}
      rect("#241d20",.18,.16,.64,.68);rect("#7a5c43",.21,.19,.58,.62);rect("#33272b",.25,.23,.50,.54);
      const brass=active?"#f5ca84":warning?"#deb070":"#997448";
      path(brass,.035,[[.30,.60],[.35,.52],[.38,.36],[.50,.29],[.62,.36],[.65,.52],[.70,.60],[.30,.60]],true);
      path("#4a3026",.045,[[.32,.58],[.68,.58]]);circle(brass,.50,.67,.05);
      if(active){circle("#ffd798",.5,.47,reduced?.29:.25+.08*progress,false);circle("#f1b46c",.5,.47,.33,false)}
      rect(lamp,.16,.79,.09,.05);rect(lamp,.75,.79,.09,.05);
    }else if(hazard.type==="aegisLattice"){
      // Recessed copper-and-jade emitter, with a broken-shield charge cue.
      rect("#202d30",.12,.12,.76,.76);rect("#70634d",.16,.16,.68,.68);
      rect("#263b3c",.22,.22,.56,.56);
      for(const x of [.21,.72]){rect("#b8a17c",x,.27,.055,.46);rect("#394a49",x,.36,.055,.28)}
      const hue=active?"#a9f1d8":warning?"#f2cb80":"#629a90";
      path(hue,.045,[[.32,.28],[.68,.28],[.66,.52],[.5,.72],[.34,.52],[.32,.28]],false);
      path(active?"#e0fff4":"#557b74",.035,[[.51,.30],[.44,.46],[.56,.49],[.48,.68]]);
      if(active){circle("#9de3cb",.50,.47,reduced?.30:.23+.12*progress,false);circle("#d7ffec",.50,.47,.055)}
      rect(lamp,.15,.80,.10,.05);rect(lamp,.75,.80,.10,.05);
    }else if(hazard.type==="gloomPrism"){
      // Dark crystal set in a silver socket, with amber warning shutters.
      rect("#292737",.12,.12,.76,.76);rect("#83839b",.16,.16,.68,.68);
      rect("#211b32",.23,.23,.54,.54);
      path(active?"#ad91f4":warning?"#efcb85":"#6d588a",.055,[[.5,.20],[.72,.46],[.5,.76],[.28,.46],[.5,.20]],true);
      path(active?"#ece0ff":"#b0a1ce",.032,[[.5,.26],[.44,.47],[.5,.69]]);
      rect(lamp,.14,.79,.10,.05);rect(lamp,.76,.79,.10,.05);
      if(active){circle("#ad91f4",.5,.47,reduced?.30:.22+.12*progress,false);circle("#eadbff",.5,.47,.07)}
    }else if(hazard.type==="flameJet"){
      const horizontal=cell.r485Axis!=="v";
      const strip=(c,x,y,w,h)=>horizontal?rect(c,x,y,w,h):rect(c,y,x,h,w);
      strip("#302722",0,.33,1,.34);strip("#79634a",0,.36,1,.06);strip("#79634a",0,.58,1,.06);
      strip("#1b1c1d",.07,.43,.86,.14);
      if(cell.r485Segment===0){rect("#514339",.16,.24,.29,.52);rect("#b18c5d",.19,.28,.22,.44);rect("#1c1716",.28,.39,.19,.22)}
      else{for(const x of [.18,.47,.76])strip("#a58b63",x,.41,.045,.18)}
      if(active){
        const pts=[[.02,.5],[.24,.24],[.44,.40],[.64,.22],[.98,.5],[.66,.78],[.42,.60],[.22,.76]].map(([x,y])=>horizontal?[x,y]:[y,x]);
        path("#b94126",.05,pts,true);strip("#f69536",.06,.43,.88,.14);strip("#ffe6a1",.13,.47,.74,.06);
      }
      rect(lamp,.14,.78,.08,.05);rect(lamp,.78,.78,.08,.05);
    }else if(hazard.type==="arcRune"){
      const horizontal=cell.r485Axis!=="v";
      if(horizontal){rect("#332e2b",.0,.42,1,.16);rect("#846a4b",.0,.445,1,.035);rect("#b18c66",.0,.53,1,.022)}
      else{rect("#332e2b",.42,.0,.16,1);rect("#846a4b",.445,.0,.035,1);rect("#b18c66",.53,.0,.022,1)}
      rect("#29242c",.27,.27,.46,.46);rect("#85796a",.30,.30,.40,.40);rect("#393447",.34,.34,.32,.32);
      path(active?"#d9f5ff":warning?"#f0d697":"#8d8aab",.055,[[.49,.35],[.42,.49],[.57,.49],[.50,.65]]);
      if(warning||active){
        const reverse=Boolean(state.reverse),d=reverse?-1:1,c=active?"#cef4ff":"#f5cf79";
        const pts=[[-.30,-.09],[-.16,.0],[-.30,.09]].map(([x,y])=>horizontal?[.5+d*x,.5+y]:[.5+y,.5+d*x]);path(c,.038,pts);
      }
      if(active){
        const zig=[[-.49,0],[-.32,-.14],[-.13,.11],[.07,-.10],[.24,.13],[.49,0]].map(([x,y])=>horizontal?[.5+x,.5+y]:[.5+y,.5+x]);
        path("#629bc1",.12,zig);path("#e2f9ff",.047,zig);
        circle("#d4f4ff",.50,.50,.065);
      }
      rect(lamp,.14,.77,.08,.05);rect(lamp,.78,.77,.08,.05);
    }
    // Fixed colour and shape cues, plus a phase progress strip, are readable
    // on small mobile displays without requiring a flashing animation.
    if(warning||active){
      ctx.strokeStyle=active?"#e77460":"#e8bd75";ctx.lineWidth=Math.max(1,t*.045);
      ctx.strokeRect(s.x+t*.08,s.y+t*.08,t*.84,t*.84);
      rect(active?"#ffb08a":"#efcb7f",.12,.91,.76*(active?1-progress:progress),.045);
    }
  }finally{ctx.restore()}
}
// Keep the safe quadrant and strike warnings readable under actor names.
// Use the collision solver on desktop only while timed plates are visible.
// renderView restores the previous label state after each player's view.
function reserveGravewheelPlate(s,state){
  if(state.stage==="idle")return;
  if(!r286MobileLabels){
    r286MobileLabels={bounds:view,rows:[],occupied:[],centerX:view.x+view.w/2,centerY:view.y+view.h/2};
    const player=ws(focus.rx,focus.ry);
    r286ReserveMobileLabel({x:player.x+4,y:player.y-5,w:C.tile-8,h:C.tile+7});
  }
  r286ReserveMobileLabel({x:s.x,y:s.y,w:C.tile,h:C.tile});
}
function drawDedicatedHazards(){
  const elapsed=host.floorElapsed??run.elapsed??0,reduced=dungeonReducedMotion()||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich"),now=reduced?0:performance.now();
  for(const hazard of host.hazardRooms||[]){
    if(hazard.type==="arrows"){r296DrawArrowCrossing(hazard,elapsed,now,reduced);continue}
    for(const cell of hazard.cells||[]){
    if(!tileInRenderView(cell.x,cell.y,2)||!visibleTo(focus,cell.x,cell.y))continue;
    const state=SYS.hazardCellState(hazard,cell.x,cell.y,elapsed),s=ws(cell.x,cell.y);
    if(hazard.type==="gravewheel")reserveGravewheelPlate(s,state);
    if(["counterweight","runeMine","siphonGrate"].includes(hazard.type)){r486DrawGalleryCell(s,hazard,cell,state,reduced);continue}
    if(["ironMaw","gravewheel","crusher","gasVent","arcRune","echoSeal","flameJet","gloomPrism","aegisLattice","alarmConduit"].includes(hazard.type)){r485DrawGalleryCell(s,hazard,cell,state,reduced);continue}
    const active=Boolean(state.active),warning=Boolean(state.warning),col=active?P.red:warning?P.gold:"#5b5661",pulse=.55+.45*Math.sin(now/85+cell.x+cell.y);
    ctx.save();ctx.imageSmoothingEnabled=false;

    // Hardware remains visible throughout the complete cycle so the player can
    // identify a dangerous room before the warning phase starts.
    const bladeArt=lostSizzlerPixelAssets.bladeHazard,holeArt=lostSizzlerPixelAssets.hazardHole,crossbowArt=lostSizzlerPixelAssets.hazardCrossbowR286;
    const emberBed=hazard.type==="embers"&&r286DrawEmberBed(s,active,warning,now,reduced);
    const artistHardware=emberBed||(hazard.type==="blade"?Boolean(bladeArt?.complete&&bladeArt.naturalWidth&&holeArt?.complete&&holeArt.naturalWidth):hazard.type!=="embers"&&Boolean(crossbowArt?.complete&&crossbowArt.naturalWidth===16&&crossbowArt.naturalHeight===16));
    if(!artistHardware){
      ctx.fillStyle="rgba(9,7,12,.82)";ctx.fillRect(s.x+2,s.y+2,C.tile-4,C.tile-4);
      ctx.strokeStyle="#514958";ctx.lineWidth=2;ctx.strokeRect(s.x+3,s.y+3,C.tile-6,C.tile-6);
      ctx.fillStyle="#27222c";for(const [rx,ry] of [[5,5],[C.tile-8,5],[5,C.tile-8],[C.tile-8,C.tile-8]])ctx.fillRect(s.x+rx,s.y+ry,3,3);
    }

    if((warning||active)&&!artistHardware){
      ctx.globalAlpha=active?.32:.12+.12*pulse;ctx.fillStyle=col;ctx.fillRect(s.x+4,s.y+4,C.tile-8,C.tile-8);ctx.globalAlpha=1;
      ctx.strokeStyle=col;ctx.lineWidth=active?3:2;ctx.strokeRect(s.x+5,s.y+5,C.tile-10,C.tile-10)
    }

    if(hazard.type==="blade"){
      const cx=s.x+C.tile/2,cy=s.y+C.tile/2,hole=lostSizzlerPixelAssets.hazardHole,blade=lostSizzlerPixelAssets.bladeHazard;
      r333DrawBladeCassette(s,active,warning);
      r286DrawBladeHousing(s,active,warning);
      if(hole?.complete&&hole.naturalWidth){ctx.globalAlpha=.92;ctx.drawImage(hole,s.x+5,s.y+5,C.tile-10,C.tile-10);ctx.globalAlpha=1}
      else{ctx.fillStyle="#17151a";ctx.beginPath();ctx.arc(cx,cy,12,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#5f5966";ctx.lineWidth=2;ctx.stroke()}
      r292DrawBladeMechanism(s,active,warning,reduced,now,cell.group);
      r333DrawBladeDrive(s,active,warning,reduced,now,cell.group);
      const bladePose=r446BladePose(hazard,state,elapsed,reduced),spin=bladePose.spin;
      ctx.save();ctx.translate(cx,cy);ctx.rotate(spin);
      // One authoritative rotor silhouette, regardless of asset loading.
      // Avoid drawing a second, conflicting blade beneath the steel artwork.
      r346DrawSteelRotor(C.tile*bladePose.size,active,warning);
      ctx.restore();
      ctx.save();ctx.shadowColor=active?P.red:warning?P.gold:"#63606a";ctx.shadowBlur=reduced?0:active?6:warning?4:0;ctx.fillStyle=active?P.red:warning?P.gold:"#4f4b55";ctx.beginPath();ctx.arc(cx,cy,4,0,Math.PI*2);ctx.fill();ctx.restore();
      if(active&&!reduced){ctx.save();ctx.globalCompositeOperation="lighter";for(let n=0;n<4;n++){const a=now/95+n*Math.PI/2+cell.group,radius=C.tile*(.31+.045*Math.sin(now/210+n)),x=cx+Math.cos(a)*radius,y=cy+Math.sin(a)*radius;ctx.fillStyle=n%2?P.gold:"#fff3cf";const spark=Math.max(1,Math.round(C.tile*.045));ctx.fillRect(Math.round(x),Math.round(y),spark,spark)}ctx.restore()}
    }else if(hazard.type==="embers"){
      if(!emberBed){
        ctx.fillStyle="#2d2522";ctx.fillRect(s.x+6,s.y+6,C.tile-12,C.tile-12);ctx.strokeStyle="#6b5543";ctx.strokeRect(s.x+6,s.y+6,C.tile-12,C.tile-12);
        ctx.strokeStyle=active?P.gold:warning?P.orange:"#62493a";ctx.lineWidth=2;
        for(let n=0;n<4;n++){ctx.beginPath();ctx.moveTo(s.x+7+n*7,s.y+8);ctx.lineTo(s.x+12+n*5,s.y+18);ctx.lineTo(s.x+8+n*7,s.y+31);ctx.stroke()}
      }
      if((warning||active)&&!r248WebDrawHazardArt(r248WebHazardFrame(active,now,(cell.x+cell.y)*37,reduced),s.x+C.tile/2,s.y+C.tile/2,C.tile*(active?.88:.64))){
        const count=active?7:3;
        for(let n=0;n<count;n++){ctx.fillStyle=n%2?P.orange:P.gold;const lift=(now/(active?42:80)+n*6)%18;ctx.fillRect(s.x+7+(n*5)%28,s.y+27-lift,active?3:2,active?4:2)}
      }
      r292DrawEmberAtmosphere(s,active,warning,now,reduced);
      if(active&&!emberBed){ctx.globalAlpha=.35+.2*pulse;ctx.fillStyle=P.red;ctx.fillRect(s.x+8,s.y+8,C.tile-16,C.tile-16);ctx.globalAlpha=1}
    }else{
      // Arrow hall hardware: visible wall slots with travelling bolts only in
      // the warning/active phases.
      if(!r286DrawCrossbowHardware(s,active,warning,crossbowArt,now,reduced)){
        ctx.fillStyle="#343944";ctx.fillRect(s.x+3,s.y+5,6,C.tile-10);ctx.fillRect(s.x+C.tile-9,s.y+5,6,C.tile-10);
        ctx.fillStyle="#0f1217";for(const y of [9,19,29]){ctx.fillRect(s.x+5,s.y+y,5,3);ctx.fillRect(s.x+C.tile-10,s.y+y,5,3)}
      }
      if(warning){ctx.fillStyle=P.gold;for(const y of [10,20,30])ctx.fillRect(s.x+10,s.y+y,6,2)}
      if(active){
        for(let n=0;n<3;n++)r286DrawArrowLane(s,n,now,reduced);
      }
    }

    if(artistHardware)r286DrawIntegratedHazardCue(s,hazard.type,active,warning,reduced);
    else if(warning&&!active){ctx.globalAlpha=.55+.3*pulse;ctx.strokeStyle=P.gold;ctx.setLineDash([3,3]);ctx.strokeRect(s.x+7,s.y+7,C.tile-14,C.tile-14);ctx.setLineDash([]);ctx.globalAlpha=1}
    ctx.restore()
    }
  }
}
// Wind presentation is cosmetic. Keep the original corridor ownership and
// near-player visibility rule, but clip the streaks to their own floor tile.
// A deterministic phase avoids per-frame random sparkle and hard flashing.
function r286WindLane(axis,lane,tile,clock,still){
  // One periodic world-space stream. Every intersecting segment is drawn
  // on each neighbouring tile, with identical geometry and opacity.
  const span=tile*2.6,speed=.075+lane*.013;
  const travel=still?0:Math.max(0,clock)*speed;
  const origin=travel-lane*span*.37+span*.5;
  const cell=axis*tile;
  const offset=((cell-origin)%span+span)%span;
  const reach=tile*1.04;
  const x=offset>span*.5?span-offset:-offset;
  return {x,span,reach,y:(lane-1)*tile*.23,
    opacity:still?.50:.68+lane*.045,
    bend:still?0:Math.sin(travel/(tile*2)+lane*1.7)*tile*.075};
}
function drawWindyCorridor(){
  const nest=host.spiderNest;if(!nest)return;
  const quality=dungeonRenderQuality(),still=dungeonReducedMotion(),now=still?0:performance.now(),tile=C.tile;
  for(const q of nest.corridorCells||[]){
    if(!tileInRenderView(q.x,q.y,2)||(!visibleTo(focus,q.x,q.y)&&md(focus,q)>7))continue;
    if(world.map?.[q.y]?.[q.x]!==0)continue;
    const s=ws(q.x,q.y),horizontal=world.map?.[q.y]?.[q.x-1]===0&&world.map?.[q.y]?.[q.x+1]===0;
    ctx.save();try{
      ctx.beginPath();ctx.rect(s.x,s.y,tile,tile);ctx.clip();
      ctx.translate(s.x+tile/2,s.y+tile/2);if(!horizontal)ctx.rotate(Math.PI/2);
      const count=still?2:quality==="severe"?1:quality==="reduced"?2:3,axis=horizontal?q.x:q.y;
      for(let n=0;n<count;n++){
        const lane=r286WindLane(axis,count===1?1:n,tile,now,still),{y,bend,opacity,reach,span}=lane;
        for(let k=-1;k<=1;k++){
          const x=lane.x+k*span;
          if(x+reach<-tile*.5-2||x-reach>tile*.5+2)continue;
          let gradient=null;
          if(typeof ctx.createLinearGradient==="function"){
            const g=ctx.createLinearGradient(x-reach,y,x+reach,y);
            if(g?.addColorStop){
              g.addColorStop(0,"rgba(160,186,201,0)");
              g.addColorStop(.23,"rgba(160,186,201,"+(opacity*.27)+")");
              g.addColorStop(.55,"rgba(191,213,225,"+(opacity*.82)+")");
              g.addColorStop(.78,"rgba(224,235,237,"+opacity+")");
              g.addColorStop(1,"rgba(160,186,201,0)");
              gradient=g;
            }
          }
          ctx.strokeStyle=gradient||"rgba(188,216,235,"+(opacity*.65)+")";
          ctx.lineCap="round";
          const ribbon=(dy=0)=>{ctx.beginPath();ctx.moveTo(x-reach,y-bend+dy);ctx.bezierCurveTo(x-tile*.46,y-tile*.11+dy,x+tile*.32,y+tile*.08+bend+dy,x+reach,y+bend+dy);ctx.stroke()};
          if(!still){
            ctx.save();try{ctx.globalAlpha*=.22;ctx.lineWidth=Math.max(2,tile*.13);ribbon()}finally{ctx.restore()}
          }
          ctx.lineWidth=Math.max(1.5,tile*.075);ribbon();
          if(!still){
            ctx.save();try{ctx.globalAlpha*=.46;ctx.lineWidth=Math.max(1,tile*.028);ribbon(-tile*.115)}finally{ctx.restore()}
            // Short tapered dust streaks follow the same world-space stream
            // rather than looking like square pixels stuck to each tile.
            for(let d=0;d<2;d++){
              const dust=x+tile*(.14+d*.29),dy=y+bend+tile*(d===0?-.11:.065),len=tile*(d===0?.17:.105);
              ctx.fillStyle="rgba(214,229,222,"+(opacity*(d===0?.70:.48))+")";
              ctx.beginPath();ctx.moveTo(dust-len,dy-tile*.015);
              ctx.lineTo(dust+tile*.025,dy-tile*.027);ctx.lineTo(dust+tile*.06,dy);
              ctx.lineTo(dust+tile*.025,dy+tile*.021);ctx.closePath();ctx.fill();
            }
          }
        }
      }
    }finally{ctx.restore()}
  }
}
function lightPool(x,y,r,rgb,strength=.22,core=8,edgeRgb=rgb,midRgb=rgb){if(x+r<view.x||y+r<view.y||x-r>view.x+view.w||y-r>view.y+view.h)return;const g=ctx.createRadialGradient(x,y,core,x,y,r);g.addColorStop(0,`rgba(${rgb},${strength})`);g.addColorStop(.25,`rgba(${midRgb},${strength*.62})`);g.addColorStop(.68,`rgba(${edgeRgb},${strength*.18})`);g.addColorStop(1,`rgba(${edgeRgb},0)`);ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
// R286: bounded directional torch spill on connected visible floor cells.
// Decorative only: never expands LOS, discovery, collision or light radius.
// No gradient or clipping work on low-quality frames, ambiguous wall faces or
// fixtures without a connected visible floor. Reduced motion is time invariant.
function r286DrawWallLightSpill(l,now,animate,sharedPulse=null){
  if(!world.map||typeof visibleTo!=="function"||typeof ctx.createLinearGradient!=="function")return false;
  const dirs=[[0,1],[0,-1],[1,0],[-1,0]],walk=(x,y)=>world.map?.[y]?.[x]===0;
  const adjacent=dirs.filter(([dx,dy])=>walk(l.x+dx,l.y+dy));
  let dir=null;
  if(!walk(l.x,l.y)&&adjacent.length===1)dir=adjacent[0];
  else if(walk(l.x,l.y)){const backs=dirs.filter(([dx,dy])=>world.map?.[l.y+dy]?.[l.x+dx]===1);if(backs.length===1&&walk(l.x-backs[0][0],l.y-backs[0][1]))dir=[-backs[0][0],-backs[0][1]]}
  if(!dir)return false;
  const [dx,dy]=dir,t=C.tile,side=[-dy,dx],cells=[];
  const roomAt=(x,y)=>typeof W!=="undefined"&&typeof W.roomAt==="function"?world.rooms?.[W.roomAt(world,x,y)]:null;
  const blocked=(x,y)=>typeof host!=="undefined"&&(host?.doors||[]).some(d=>d.x===x&&d.y===y&&!d.open);
  const lit=(x,y)=>walk(x,y)&&!blocked(x,y)&&!roomAt(x,y)?.sanctuary&&visibleTo(focus,x,y);
  if(roomAt(l.x,l.y)?.sanctuary||blocked(l.x,l.y))return false;
  for(let d=1;d<=3;d++){
    const x=l.x+dx*d,y=l.y+dy*d;if(!lit(x,y))break;
    cells.push([x,y]);
    if(d>1)for(const sign of [-1,1]){
      const sx=x+side[0]*sign,sy=y+side[1]*sign;
      if(lit(sx,sy)&&lit(sx-dx,sy-dy))cells.push([sx,sy]);
    }
  }
  if(!cells.length)return false;
  // The emitter begins at the open face of the fixture, not the wall centre.
  const s=ws(l.x,l.y),cx=s.x+t/2+dx*t*.36,cy=s.y+t/2+dy*t*.36,length=t*3.18,spread=t*1.47;
  // Slow bounded flicker keeps light coherent and reduced motion stationary.
  const phase=Number.isFinite(now)?Math.max(0,now):0;
  const flicker=sharedPulse!==null&&Number.isFinite(sharedPulse)?sharedPulse:r291FlamePulse(phase,tileHash(l.x,l.y,0),animate);
  ctx.save();try{
    ctx.beginPath();for(const [x,y] of cells){const p=ws(x,y);ctx.rect(p.x,p.y,t,t)}ctx.clip();
    // Broad amber bounce, warmer inner cone and concentrated pale source.
    // Nested layers feather the edge without per-tile gradients or extra
    // illuminated cells. Far ends are transparent before the clip boundary.
    for(const [width,reach,alpha,nearColour,midColour] of [
      [1,1,.047,"221,154,83","176,106,58"],
      [.79,.96,.061,"244,180,102","201,125,67"],
      [.57,.83,.079,"255,210,137","236,158,86"],
      [.35,.69,.090,"255,229,170","255,185,102"],
      [.18,.43,.105,"255,241,197","255,214,151"]
    ]){
      const far=length*reach,half=spread*width,near=t*(.09+.14*width);
      const g=ctx.createLinearGradient(cx,cy,cx+dx*far,cy+dy*far);
      g.addColorStop(0,"rgba("+nearColour+","+(alpha*flicker)+")");
      g.addColorStop(.18,"rgba("+nearColour+","+(alpha*flicker*.94)+")");
      g.addColorStop(.48,"rgba("+midColour+","+(alpha*flicker*.57)+")");
      g.addColorStop(.78,"rgba("+midColour+","+(alpha*flicker*.13)+")");
      g.addColorStop(1,"rgba(165,91,48,0)");
      ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(cx+side[0]*near,cy+side[1]*near);
      ctx.lineTo(cx+dx*far*.38+side[0]*half*.53,cy+dy*far*.38+side[1]*half*.53);
      ctx.lineTo(cx+dx*far+side[0]*half,cy+dy*far+side[1]*half);
      ctx.lineTo(cx+dx*far-side[0]*half,cy+dy*far-side[1]*half);
      ctx.lineTo(cx+dx*far*.38-side[0]*half*.53,cy+dy*far*.38-side[1]*half*.53);
      ctx.lineTo(cx-side[0]*near,cy-side[1]*near);ctx.closePath();ctx.fill();
    }
    return true;
  }catch(_){return false}finally{ctx.restore()}
}
function drawDynamicLighting(){
  const now=performance.now(),quality=dungeonRenderQuality(),richFx=quality==="rich",animateFx=richFx&&!dungeonReducedMotion(),severe=quality==="severe";ctx.save();ctx.globalCompositeOperation="lighter";
  if(focus.torchMs>0){
    const s=ws(focus.rx,focus.ry),pulse=r291FlamePulse(now,r291TorchSeed(focus),animateFx),flicker=animateFx?.96+.35*(pulse-1):1;
    const moving=Math.abs((focus.x??focus.rx)-focus.rx)+Math.abs((focus.y??focus.ry)-focus.ry)>.025;
    const pose=r286PlayerPresentationPose(focus,moving,now,!animateFx),origin=globalThis.CCGDungeonPlayerFrameArt?.lastTorchOrigin?.(focus,now,C.tile)||r291CarriedTorchOrigin(s.x+C.tile/2+Number(pose.x||0),s.y+C.tile/2+Number(pose.y||0),focus.dir||{x:1,y:0},C.tile);
    lightPool(s.x+C.tile/2,s.y+C.tile/2,C.player.torchRadius*C.tile*flicker,"255,177,67",severe?.15:.21*pulse,14,severe?"255,177,67":"180,95,37",severe?"255,177,67":"255,197,100");
    if(!severe)lightPool(origin.flameX,origin.flameY,C.tile*3.2,"255,229,139",.18*pulse,6)
  }
  for(const fire of world.fireplaces||[]){
    if(!tileInRenderView(fire.x,fire.y,8))continue;
    const s=ws(fire.x,fire.y),pulse=r291FlamePulse(now,tileHash(fire.x,fire.y,0),animateFx,"hearth"),flicker=animateFx?.96+.35*(pulse-1):1;
    lightPool(s.x+C.tile/2,s.y+C.tile/2,C.tile*(severe?4.2:6)*flicker,"255,125,42",severe?.16:.22*pulse,8,severe?"255,125,42":"197,61,25",severe?"255,125,42":"255,154,68");
    if(richFx)lightPool(s.x+C.tile/2,s.y+C.tile/2,C.tile*2.5,"255,221,128",.18*pulse,4)
  }
  let directionalSpills=0;
  for(const l of world.wallLights||[]){
    if(!tileInRenderView(l.x,l.y,8))continue;
    const s=ws(l.x,l.y),hash=tileHash(l.x,l.y,0),lightRoom=world.rooms?.[W.roomAt(world,l.x,l.y)],lantern=(hash>>>0)%3===0&&["IRON_KEEP","MOSS_CRYPT","BLOOD_CITADEL","SPIDER_NEST","ZZAP_LIBRARY"].includes(lightRoom?.theme),pulse=r291FlamePulse(now,hash,animateFx,lantern?"lantern":"torch"),flicker=animateFx?.97+.30*(pulse-1):1;
    lightPool(s.x+C.tile/2,s.y+7,(l.radius||5)*C.tile*flicker,"255,157,54",severe?.11:.15*pulse,5,severe?"255,157,54":"184,85,34",severe?"255,157,54":"255,185,83");
    if(richFx&&directionalSpills<6&&r286DrawWallLightSpill(l,now,animateFx,pulse))directionalSpills++;
  }
  if(!severe)for(const e of host.enemies||[])if(e.alive&&e.follower&&tileInRenderView(e.x,e.y,10)){const visual=enemyVisuals.get(e.id),s=ws(visual?.rx??e.x,visual?.ry??e.y),r=(C.enemy.followerLightRadius||10)*C.tile,flicker=animateFx?(.97+Math.sin(now/120+enemySpriteSeed(e)%17)*.025):1;lightPool(s.x+C.tile/2,s.y+C.tile/2,r*flicker,"255,142,48",.2,9)}
  if(host.exitOpen){const s=ws(world.exit.x,world.exit.y);lightPool(s.x+C.tile/2,s.y+C.tile/2,C.tile*4.5,"164,94,255",.18,10);if(!severe)lightPool(s.x+C.tile/2,s.y+C.tile/2,C.tile*2.2,"108,236,255",.16,5)}
  if(!severe)for(const g of host.generators||[])if(g.alive&&g.powered&&tileInRenderView(g.x,g.y,5)){const s=ws(g.x,g.y);lightPool(s.x+C.tile/2,s.y+C.tile/2,C.tile*2.6,"255,55,63",.15,5)}
  if(!severe)for(const sh of host.shrines||[])if(sh.active&&tileInRenderView(sh.x,sh.y,5)){const s=ws(sh.x,sh.y);lightPool(s.x+C.tile/2,s.y+C.tile/2,C.tile*2.3,"174,94,255",.14,5)}
  if(richFx){for(const b of bullets){const s=ws(b.x,b.y),rgb=b.element==="shock"?"80,225,255":b.element==="fire"?"255,105,35":b.element==="physical"?"235,245,255":"255,211,75";lightPool(s.x+C.tile/2,s.y+C.tile/2,C.tile*1.45,rgb,.24,2)}for(const b of enemyBullets){const s=ws(b.x,b.y),rgb=b.style==="root"?"91,210,91":b.style==="shock"?"80,225,255":b.style==="fire"?"255,111,32":"255,45,73";lightPool(s.x+C.tile/2,s.y+C.tile/2,C.tile*1.35,rgb,.22,2)}}
  if(!severe)for(const h of hazards){const s=ws(h.x,h.y);lightPool(s.x+C.tile/2,s.y+C.tile/2,C.tile*1.8,"255,56,48",.14,3)}
  ctx.restore();
  if(!richFx)return;
  ctx.save();const cx=view.x+view.w/2,cy=view.y+view.h/2,vg=ctx.createRadialGradient(cx,cy,Math.min(view.w,view.h)*.22,cx,cy,Math.max(view.w,view.h)*.72);vg.addColorStop(0,"rgba(5,2,9,0)");vg.addColorStop(.72,"rgba(4,2,7,.06)");vg.addColorStop(1,"rgba(2,1,4,.30)");ctx.fillStyle=vg;ctx.fillRect(view.x,view.y,view.w,view.h);ctx.restore()
}
function drawFog(){const ex=explored.get(focus.id)||new Set(),x0=Math.max(0,Math.floor(cam.x/C.tile)-1),x1=Math.min(C.worldWidth-1,Math.ceil((cam.x+view.w)/C.tile)+1),y0=Math.max(0,Math.floor(cam.y/C.tile)-1),y1=Math.min(C.worldHeight-1,Math.ceil((cam.y+view.h)/C.tile)+1),quality=dungeonRenderQuality(),severe=quality==="severe",near=(row,pad=12)=>row&&row.x>=x0-pad&&row.x<=x1+pad&&row.y>=y0-pad&&row.y<=y1+pad,torchEnemies=(host.enemies||[]).filter(e=>e.alive&&e.follower).filter(e=>!severe&&near(e,C.enemy.followerLightRadius||10)),wallLights=(world.wallLights||[]).filter(l=>near(l,l.radius||5)),fireplaces=(world.fireplaces||[]).filter(row=>near(row,6));/* Snapshot only this synchronous lit fog pass; never retain old door state. */ const blockers=focus.torchMs>0&&typeof A!=="undefined"?A.explorationBlockers?.(host):null;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){if(visibleTo(focus,x,y,blockers))continue;const s=ws(x,y);let alpha=ex.has(`${x},${y}`) ? .92 : 1;for(const e of torchEnemies){const d=Math.hypot(x-e.x,y-e.y),r=C.enemy.followerLightRadius||10;if(d<=r)alpha=Math.min(alpha,.32+(d/r)*.48)}for(const l of wallLights){const d=Math.hypot(x-l.x,y-l.y),r=l.radius||5;if(d<=r)alpha=Math.min(alpha,.45+(d/r)*.4)}for(const fire of fireplaces){const d=Math.hypot(x-fire.x,y-fire.y),r=6;if(d<=r)alpha=Math.min(alpha,.3+(d/r)*.55)}if(host.exitOpen){const d=Math.hypot(x-world.exit.x,y-world.exit.y);if(d<=5)alpha=Math.min(alpha,.38+d/5*.45)}ctx.fillStyle=`rgba(0,0,0,${alpha})`;ctx.fillRect(s.x,s.y,C.tile,C.tile)}drawDynamicLighting()}
let referenceGuideBuilt=false;
const radarCanvasEl=document.getElementById("radar-canvas"),radarCtx=radarCanvasEl?.getContext("2d")||null;
function buildReferenceGuide(){
  if(referenceGuideBuilt)return;referenceGuideBuilt=true;
  const named=document.getElementById("named-enemy-guide"),items=document.getElementById("item-quick-guide");
  if(named){
    for(const f of C.followerElites){
      const row=document.createElement("div");row.className="named-guide-entry";
      const img=document.createElement("img");img.src=f.avatar||"";img.alt=f.name;img.onerror=()=>{img.style.display="none"};
      const copy=document.createElement("div");copy.className="named-guide-copy";
      const title=document.createElement("b");title.textContent=f.name;
      const detail=document.createElement("span");detail.textContent=`${f.kind.toUpperCase()} · ARM ${f.armor||0}`;
      copy.append(title,detail);row.append(img,copy);named.append(row)
    }
  }
  if(items){
    const defs=[
      ["+",P.green,"HEALTH","+3 HP"],["AM",P.cyan,"AMMO","+40 shots"],["P",P.green,"POTION","E: restore health"],["B",P.purple,"BANISH FLASK","B: use when prompted"],["T",P.gold,"TORCH",`${Math.round(C.player.torchRadius*2)}-tile light`],
      ["A",P.blue,"ARMOUR","absorbs hits"],["BK",P.gold,"BRONZE KEY","optional locks"],["KEY",P.gold,"MAIN KEY","floor objective"],["SIG",P.gold,"EXIT SIGIL","required to leave"],
      ["W",P.orange,"WEAPON","random upgrade"],["RF",P.orange,"RAPID FIRE","temporary boost"],["▣",P.gold,"CHEST","random loot"],["✦",P.purple,"SHRINE","blessing / risk"]
    ];
    for(const [icon,col,name,desc] of defs){
      const row=document.createElement("div");row.className="item-guide-entry";
      const ic=document.createElement("div");ic.className="item-guide-icon";ic.style.color=col;ic.textContent=icon;
      const copy=document.createElement("div");copy.className="item-guide-copy";
      const title=document.createElement("b");title.textContent=name;const detail=document.createElement("span");detail.textContent=desc;
      copy.append(title,detail);row.append(ic,copy);items.append(row)
    }
  }
}
function radarRoomType(room,roomId){
  if(!room)return"normal";
  if((world?.sanctuaryRooms||[]).map(Number).includes(Number(roomId))&&room.sanctuary===true)return"sanctuary";
  if(room.sigilRoom)return"sigil";
  if(room.traderRoom||room.shopRoom)return"shop";
  if(room.dedicatedHazard||room.dangerous||room.spiderNest||room.skeletonHorde||room.boulderRoom)return"danger";
  if(Number(roomId)===Number(world?.exitRoomId))return"exit";
  if(Number(roomId)===Number(world?.startRoomId))return"start";
  if(room.optional)return"optional";
  return"normal"
}
function radarTileColour(x,y,wall){
  /* Compact HUD radar is geometry-first. Room purpose is communicated by the
   * dedicated markers below, not by a second competing room-colour language. */
  void x;void y;
  return wall?"#292233":"#655879"
}
function drawRadarCross(ctx,x,y,colour,size=6){
  ctx.save();ctx.fillStyle=colour;ctx.strokeStyle="#f4fff8";ctx.lineWidth=1;
  ctx.fillRect(x-2,y-size,4,size*2);ctx.fillRect(x-size,y-2,size*2,4);
  ctx.strokeRect(x-2.5,y-size-.5,5,size*2+1);ctx.strokeRect(x-size-.5,y-2.5,size*2+1,5);ctx.restore()
}
function radarBridgeThief(hostState){
  const bridge=hostState?.weightBridge;
  if(!bridge?.crossed||bridge.thiefDefeated||!bridge.thiefId)return null;
  return (hostState.enemies||[]).find(e=>e?.bridgeThief&&e.alive&&e.id===bridge.thiefId)||null;
}
function renderRadarPanel(p){
  if(!radarCtx||!radarCanvasEl||!world||!p)return;
  /* Keep the radar backing bitmap aligned to the visible canvas. Fixed minimum
   * bitmap dimensions distorted the minimap in compact sidebar layouts. */
  const r=radarCanvasEl.getBoundingClientRect(),rw=Math.max(1,Math.round(r.width)),rh=Math.max(1,Math.round(r.height));
  if(radarCanvasEl.width!==rw||radarCanvasEl.height!==rh){radarCanvasEl.width=rw;radarCanvasEl.height=rh}
  try{radarCtx.setTransform(1,0,0,1,0,0);radarCtx.globalAlpha=1;radarCtx.globalCompositeOperation="source-over";radarCtx.filter="none";radarCtx.shadowBlur=0;radarCtx.shadowColor="rgba(0,0,0,0)"}catch(_){}
  radarCtx.clearRect(0,0,rw,rh);radarCtx.fillStyle="#030205";radarCtx.fillRect(0,0,rw,rh);
  const pad=6,roomId=typeof W!=="undefined"&&W?.roomAt?W.roomAt(world,p.x,p.y):-1,room=roomId>=0?world.rooms?.[roomId]:null;
  const roomCols=room?Math.max(18,Math.min(30,Math.ceil(Number(room.w)||0)+4)):24,roomRows=room?Math.max(14,Math.min(22,Math.ceil(Number(room.h)||0)+4)):18;
  const cols=Math.min(C.worldWidth,roomCols),rows=Math.min(C.worldHeight,roomRows),centreX=room?Number(room.x)+Number(room.w)/2:Number(p.x),centreY=room?Number(room.y)+Number(room.h)/2:Number(p.y),minX=Math.max(0,Math.min(C.worldWidth-cols,Math.round(centreX-cols/2))),minY=Math.max(0,Math.min(C.worldHeight-rows,Math.round(centreY-rows/2))),maxX=minX+cols,maxY=minY+rows,sc=Math.min((rw-pad*2)/cols,(rh-pad*2)/rows),mw=cols*sc,mh=rows*sc,ox=(rw-mw)/2,oy=(rh-mh)/2,ex=explored.get(p.id)||new Set(),validPoint=q=>Boolean(q&&Number.isFinite(Number(q.x))&&Number.isFinite(Number(q.y))),inside=q=>validPoint(q)&&q.x>=minX&&q.x<maxX&&q.y>=minY&&q.y<maxY,px=q=>ox+(Number(q.x)-minX)*sc,py=q=>oy+(Number(q.y)-minY)*sc;
  try{window.__CCG_RADAR_DIAGNOSTICS__={cols,rows,scale:sc,mapWidth:mw,mapHeight:mh,canvasWidth:rw,canvasHeight:rh,minX,minY,maxX,maxY,roomId,roomAware:Boolean(room),roomBounds:room?{x:Number(room.x),y:Number(room.y),w:Number(room.w),h:Number(room.h)}:null,playerMarker:{worldX:Number(p.x),worldY:Number(p.y),shape:"square",count:1},at:performance.now()}}catch(_){}
  // R72: explored ground remains the only map knowledge. Room colours make the
  // radar read like a tiny version of the traversed dungeon instead of a flat grid.
  for(let y=minY;y<maxY;y++)for(let x=minX;x<maxX;x++){
    if(!ex.has(`${x},${y}`))continue;
    const wall=Boolean(world.map[y][x]);radarCtx.fillStyle=radarTileColour(x,y,wall);radarCtx.fillRect(px({x,y}),py({x,y}),Math.max(1,sc+.15),Math.max(1,sc+.15));
    if(!wall&&sc>=3.1){radarCtx.fillStyle="rgba(255,255,255,.035)";radarCtx.fillRect(px({x,y})+.5,py({x,y})+.5,Math.max(.5,sc-1),Math.max(.5,sc-1))}
  }
  const trail=playerTrails.get(p.id)||[];radarCtx.fillStyle="rgba(108,236,255,.5)";for(let i=Math.max(0,trail.length-420);i<trail.length;i+=3){const q=trail[i];if(inside(q)&&ex.has(`${Math.round(q.x)},${Math.round(q.y)}`))radarCtx.fillRect(px(q),py(q),Math.max(1.2,sc*.72),Math.max(1.2,sc*.72))}
  const revealAll=Boolean(host?.r114MapRevealed),visited=new Set((host.enteredRoomIds||[]).map(Number)),sanctuaryIds=new Set((world.sanctuaryRooms||[]).map(Number));
  for(const room of world.rooms||[]){
    if(!room?.sanctuary||!sanctuaryIds.has(Number(room.id))||(!visited.has(Number(room.id))&&!revealAll))continue;
    const q={x:Math.floor(room.x+room.w/2),y:Math.floor(room.y+room.h/2)};if(inside(q))drawRadarCross(radarCtx,px(q),py(q),"#64ffa2",5)
  }
  const pit=host.rareVortexPit?.cells?.[0];
  if(pit&&inside(pit)&&ex.has(`${pit.x},${pit.y}`)){
    radarCtx.save();radarCtx.beginPath();radarCtx.arc(px(pit)+sc/2,py(pit)+sc/2,Math.max(3,sc*.52),0,Math.PI*2);
    radarCtx.fillStyle="#140521";radarCtx.fill();radarCtx.strokeStyle="#ff80ff";radarCtx.lineWidth=2;radarCtx.stroke();radarCtx.restore();
  }
  // Radar knowledge is earned, never globally revealed.
  const key=(host.items||[]).find(i=>i.active&&i.kind==="key");if(key&&ex.has(`${key.x},${key.y}`)&&inside(key)){const x=px(key),y=py(key);radarCtx.save();radarCtx.fillStyle=P.gold;radarCtx.strokeStyle="#fff4bb";radarCtx.lineWidth=1;radarCtx.beginPath();radarCtx.arc(x,y,3.2,0,Math.PI*2);radarCtx.fill();radarCtx.stroke();radarCtx.restore()}
  const sigil=(host.items||[]).find(i=>i.active&&i.kind==="exitSigil");if(sigil&&(ex.has(`${sigil.x},${sigil.y}`)||visibleTo(p,sigil.x,sigil.y)))host.radarSigilSeen={x:sigil.x,y:sigil.y};
  const sigilGate=(host.doors||[]).find(d=>d.sigilGate);if(sigilGate&&(ex.has(`${sigilGate.x},${sigilGate.y}`)||visibleTo(p,sigilGate.x,sigilGate.y)))host.radarSigilGateSeen={x:sigilGate.x,y:sigilGate.y};
  const gateNav=Boolean(host.exitSigilCollected&&host.radarSigilGateSeen),marker=gateNav?host.radarSigilGateSeen:(!host.exitSigilCollected?host.radarSigilSeen:null),legend=document.getElementById("radar-sigil-label");if(legend){legend.textContent=gateNav?"SIGIL GATE":"SIGIL";legend.previousElementSibling?.classList.toggle("is-gate",gateNav)}
  if(marker&&inside(marker)){const q=marker;radarCtx.save();radarCtx.fillStyle=gateNav?P.purple:P.gold;radarCtx.strokeStyle=P.white;radarCtx.lineWidth=1;radarCtx.beginPath();radarCtx.moveTo(px(q),py(q)-5);radarCtx.lineTo(px(q)+5,py(q));radarCtx.lineTo(px(q),py(q)+5);radarCtx.lineTo(px(q)-5,py(q));radarCtx.closePath();radarCtx.fill();radarCtx.stroke();if(gateNav){radarCtx.fillStyle=P.white;radarCtx.fillRect(px(q)-1,py(q)-3,2,6)}radarCtx.restore()}
  for(const cache of host.deathCaches||[])if(cache.active&&inside(cache)){const cx=px(cache),cy=py(cache);radarCtx.save();radarCtx.strokeStyle="#ff6076";radarCtx.lineWidth=2;radarCtx.beginPath();radarCtx.moveTo(cx-3,cy-3);radarCtx.lineTo(cx+3,cy+3);radarCtx.moveTo(cx+3,cy-3);radarCtx.lineTo(cx-3,cy+3);radarCtx.stroke();radarCtx.restore()}
  for(const shop of host.shops||[])if(shop.active&&(shop.discovered||revealAll)&&inside(shop)){const sx=px(shop),sy=py(shop);radarCtx.fillStyle=P.gold;radarCtx.strokeStyle="#fff4bb";radarCtx.fillRect(sx-4,sy-3,8,6);radarCtx.strokeRect(sx-4,sy-3,8,6);radarCtx.fillStyle=P.cyan;radarCtx.fillRect(sx-3,sy-1,2,3);radarCtx.fillRect(sx+1,sy-1,2,3)}
  if((!world.r413Training||world.exitRoomId>=0)&&ex.has(`${world.exit.x},${world.exit.y}`)&&inside(world.exit)){radarCtx.fillStyle=host.exitOpen?P.purple:"#71637d";radarCtx.fillRect(px(world.exit)-2,py(world.exit)-2,5,5)}
  // After the theft, track the live thief even outside this room-sized radar.
  // Clamping its marker indicates direction without revealing map geometry.
  const fleeingThief=radarBridgeThief(host);
  if(fleeingThief){
    const onMap=inside(fleeingThief),
      x=ox+(Math.max(minX+.5,Math.min(maxX-1.5,Number(fleeingThief.x)))-minX)*sc,
      y=oy+(Math.max(minY+.5,Math.min(maxY-1.5,Number(fleeingThief.y)))-minY)*sc;
    radarCtx.save();radarCtx.fillStyle="#ffb75b";radarCtx.strokeStyle="#fff0c3";
    radarCtx.lineWidth=1.3;radarCtx.beginPath();radarCtx.arc(x,y,onMap?5:4.5,0,Math.PI*2);
    radarCtx.fill();radarCtx.stroke();radarCtx.fillStyle="#29120b";
    radarCtx.font="bold 8px monospace";radarCtx.textAlign="center";
    radarCtx.textBaseline="middle";radarCtx.fillText("T",x,y+.25);radarCtx.restore();
    try{window.__CCG_RADAR_DIAGNOSTICS__.thiefMarker={
      worldX:Number(fleeingThief.x),worldY:Number(fleeingThief.y),shape:"T",onMap,count:1
    }}catch(_){}
  }
  radarCtx.strokeStyle="rgba(108,236,255,.24)";radarCtx.strokeRect(ox+.5,oy+.5,mw-1,mh-1);
  const playerCx=px(p)+sc/2,playerCy=py(p)+sc/2,playerSize=Math.max(7,Math.min(11,sc*.82));radarCtx.save();radarCtx.fillStyle=P.cyan;radarCtx.strokeStyle=P.white;radarCtx.lineWidth=1.5;radarCtx.shadowColor=P.cyan;radarCtx.shadowBlur=4;radarCtx.fillRect(playerCx-playerSize/2,playerCy-playerSize/2,playerSize,playerSize);radarCtx.strokeRect(playerCx-playerSize/2-.5,playerCy-playerSize/2-.5,playerSize+1,playerSize+1);radarCtx.fillStyle="#091018";radarCtx.fillRect(playerCx-1,playerCy-1,2,2);radarCtx.restore()
}
function dungeonCameraZoom(v,p){
  if(p2)return 1;
  try{
    const roomId=p?W.roomAt(world,p.x,p.y):-1,room=world.rooms?.[roomId],mem=host.memoryPuzzle;
    if(mem&&!mem.solved&&p&&roomId===mem.roomId)return 1;
    // Match the two thumb zones even with a mouse paired to a wide phone.
    const viewportWidth=Number(window.innerWidth||0),height=window.innerHeight;
    if(viewportWidth>=540&&viewportWidth>height&&height<=550&&
       document.body?.classList?.contains("v104-touch-device")&&!document.body.dataset?.specialMode)return 1.44;
    const coarse=Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    if(coarse||(viewportWidth>0&&viewportWidth<=900))return 1.6;
    if(document.fullscreenElement){
      const preferred=1.2;
      if(room){
        const roomPixelW=Math.max(C.tile,(room.w+2)*C.tile),roomPixelH=Math.max(C.tile,(room.h+2)*C.tile);
        const fit=Math.min(v.w/roomPixelW,v.h/roomPixelH,preferred);
        return Math.max(1,fit)
      }
      return preferred
    }
  }catch(_){}
  return 1
}
// A single gradient in unit coordinates follows the viewport on rotation.
// Tint only the stone layer, before objects, actors, danger cues and fog.
let r514StoneLight;
function r514ShadeTerrain(area){
  ctx.save();
  try{
    ctx.translate(area.x+area.w/2,area.y+area.h/2);
    ctx.scale(area.w/2,area.h/2);
    if(!r514StoneLight){
      const shade=ctx.createRadialGradient(0,0,0,0,0,Math.SQRT2);
      shade.addColorStop(0,"rgba(255,177,89,0)");
      shade.addColorStop(.29,"rgba(255,177,89,.055)");
      shade.addColorStop(.46,"rgba(51,27,82,0)");
      shade.addColorStop(.73,"rgba(22,12,48,.22)");
      shade.addColorStop(1,"rgba(6,4,20,.52)");
      r514StoneLight=shade;
    }
    ctx.fillStyle=r514StoneLight;
    ctx.fillRect(-1,-1,2,2);
  }finally{ctx.restore()}
}
function renderView(p,v){
  retireDungeonStoneReliefWorld(); // Also retire old resources in severe quality.
  const zoom=dungeonCameraZoom(v,p),logical=zoom>1?{x:v.x,y:v.y,w:v.w/zoom,h:v.h/zoom}:v;
  view=logical;focus=p;cam=camFor(p,logical);
  const priorMobileLabels=r286MobileLabels;
  const npcHints=[];
  r286MobileLabels=zoom>=1.44?{bounds:logical,rows:[],occupied:[],centerX:logical.x+logical.w/2,centerY:logical.y+logical.h/2}:null;
  window.__ccgDungeonCamera={zoom,viewportWidth:v.w,viewportHeight:v.h,logicalWidth:logical.w,logicalHeight:logical.h,tile:C.tile};
  ctx.save();
  try{
    if(r286MobileLabels){
      // Reserve the external orientation notice and the local player's sprite before allocating names.
      try{const notice=window.CCGLostSizzlerV142R46FinalVisualPolish?.entryNoticeBounds?.(p,v,zoom);if(notice)r286ReserveMobileLabel(notice)}catch(_){}
      const q=ws(Number.isFinite(p.rx)?p.rx:p.x,Number.isFinite(p.ry)?p.ry:p.y);r286ReserveMobileLabel({x:q.x+4,y:q.y-5,w:C.tile-8,h:C.tile+7});
    }
    ctx.beginPath();ctx.rect(v.x,v.y,v.w,v.h);ctx.clip();ctx.fillStyle=P.black;ctx.fillRect(v.x,v.y,v.w,v.h);
    if(zoom>1){ctx.translate(v.x,v.y);ctx.scale(zoom,zoom);ctx.translate(-v.x,-v.y)}
    const x0=Math.max(0,Math.floor(cam.x/C.tile)-1),x1=Math.min(C.worldWidth-1,Math.ceil((cam.x+logical.w)/C.tile)+1),y0=Math.max(0,Math.floor(cam.y/C.tile)-1),y1=Math.min(C.worldHeight-1,Math.ceil((cam.y+logical.h)/C.tile)+1),quality=dungeonRenderQuality(),severe=quality==="severe",richFx=quality==="rich";
    const objectiveArt=window.CCGLostSizzlerV142R9BreakablePresentationDirector;
    objectiveArt?.beginFrameOverlay?.();
    try{
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)(severe?drawTilePerformance:drawTile)(x,y);
    }finally{objectiveArt?.endFrameOverlay?.()}
    // Fast terrain rendering skips the normal drawTile hook.
    if(severe&&host?.rareVortexPit)window.CCGLostSizzlerEnvironmentalV121?.drawVisiblePit?.();
    if(!severe&&zoom===1.44)r514ShadeTerrain(logical);
    drawR289SceneryShadows();
    // Render tall objective scenery only after every terrain tile has settled.
    // A failing optional presentation owner must not interrupt gameplay frames.
    try{objectiveArt?.drawFrameOverlay?.(x0,y0,x1,y1)}catch(_){}
    if(severe)dungeonRenderPerformance.fastTileFrames++;else if(richFx)dungeonRenderPerformance.richFrames++;else dungeonRenderPerformance.reducedFxFrames++;
    drawSanctuaryPads();drawWindyCorridor();drawDedicatedHazards();drawFurniture();drawDoors();drawExit();drawWallLights();drawHazards();drawBoulderTrap();drawTraps();drawGenerators();drawShrinesSwitches();r321DrawStoneVault();r328DrawFieldStation();drawChests();drawSpecialObjects(npcHints);host.items.forEach(drawItem);r320DrawBombardierWarnings();r327DrawWraithWarnings();r484DrawSpeciesWarnings();r483DrawSpeciesWarnings();r482DrawSpeciesWarnings();r481DrawSpeciesWarnings();r480DrawSpeciesWarnings();host.enemies.forEach(drawEnemy);drawEnemyDefeatVisuals();drawStalker();drawRescue(npcHints);drawShots();for(const r of remote.values())if(performance.now()-r.lastSeen<2600&&visibleTo(p,r.x,r.y))drawPlayer(r,"remote");for(const lp of localPlayers())drawPlayer(lp,lp===p2?"p2":"p1");r286FlushMobileLabels();if(richFx)drawAmbientMotes();if(!severe)drawFog();else drawDynamicLighting();drawEffects();drawThreatEdgeIndicators(p);r505DrawCourseArrows(p);r510DrawDirections(npcHints,p)
  }finally{r286MobileLabels=priorMobileLabels;ctx.restore()}
}
function resetFrameContext(){
  try{ctx.setTransform(1,0,0,1,0,0)}catch(_){try{ctx.resetTransform?.()}catch(__){}}
  try{ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.filter="none";ctx.shadowBlur=0;ctx.shadowColor="rgba(0,0,0,0)"}catch(_){}
}
function render(){if(!world||!p1)return;resetFrameContext();renderShake=shake>0?{x:(Math.random()-.5)*shake,y:(Math.random()-.5)*shake}:{x:0,y:0};if(shake>0){shake*=.84;if(shake<.25)shake=0}ctx.fillStyle=P.black;ctx.fillRect(0,0,canvas.width,canvas.height);if(p2){renderView(p1,{x:0,y:0,w:canvas.width/2,h:canvas.height});renderView(p2,{x:canvas.width/2,y:0,w:canvas.width/2,h:canvas.height});ctx.fillStyle=P.purple;ctx.fillRect(canvas.width/2-2,0,4,canvas.height)}else renderView(p1,{x:0,y:0,w:canvas.width,h:canvas.height});buildReferenceGuide();renderRadarPanel(p1);if(damageFlash>0){ctx.fillStyle=`rgba(255,50,70,${Math.min(.18,damageFlash*.18)})`;ctx.fillRect(0,0,canvas.width,canvas.height)}}
function resizeGameCanvas(){
  const area=document.querySelector(".canvas-wrap");if(!area)return;const r=area.getBoundingClientRect(),w=Math.max(640,Math.floor(r.width)),h=Math.max(360,Math.floor(r.height));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;ctx.imageSmoothingEnabled=false;cameras.clear()}
}
function syncFullscreenState(){const on=Boolean(document.fullscreenElement),live=document.body.dataset.runActive==="true";if(UI.fullscreenHint)UI.fullscreenHint.classList.toggle("hidden",on);const b=$("fullscreen-btn");if(b)b.textContent=on?(live?"FULLSCREEN ON":"EXIT FULLSCREEN"):(live?"RETURN TO FULLSCREEN":"FULLSCREEN");requestAnimationFrame(resizeGameCanvas)}
let pauseReturnMode="playing";
function openPauseMenu(){
  if(!run||["menu","lobby","ended"].includes(mode))return false;
  if(mode!=="paused"){pauseReturnMode=mode||"playing";mode="paused";input.clear();S.setMusicLevel(.03)}
  r505UpgradeButton("pause-upgrades",pauseReturnMode==="playing");
  UI.pause.classList.remove("hidden");return true
}
function closePauseMenu(){
  if(mode!=="paused")return false;UI.pause.classList.add("hidden");mode=pauseReturnMode&&pauseReturnMode!=="paused"?pauseReturnMode:"playing";pauseReturnMode="playing";input.clear();S.setMusicLevel(.075);return true
}
function pause(){if(mode==="paused")return closePauseMenu();if(mode==="playing")return openPauseMenu();return false}
async function toggleFullscreen(){const shell=document.querySelector(".ccg-game"),live=document.body.dataset.runActive==="true";try{if(!document.fullscreenElement){const ok=await requestPlayFullscreen();if(!ok)fullscreenRequiredNotice();return ok}if(live)return true;await document.exitFullscreen();return true}catch(_){fullscreenRequiredNotice();return false}}
function toggleSound(){S.toggle();sync()}
function loop(t){sampleDungeonRenderPerformance(t);const dt=Math.min(45,t-last||16);last=t;if(damageFlash>0)damageFlash=Math.max(0,damageFlash-dt/500);update(dt);render();requestAnimationFrame(loop)}
