/* The Lost Sizzler V10.42 r9 — breakable scenery presentation director.
 * Renders the shared r8 furnishing state with richer material silhouettes, damage wear
 * and bounded impact/destruction feedback. Presentation only: no input, movement,
 * combat timing, save, entitlement, networking or progression ownership.
 */
(()=>{
  "use strict";
  if(window.__CCG_LOST_SIZZLER_V142_R9_BREAKABLE_PRESENTATION_DIRECTOR__)return;
  window.__CCG_LOST_SIZZLER_V142_R9_BREAKABLE_PRESENTATION_DIRECTOR__=true;

  const R8=window.CCGLostSizzlerV142R8BreakableInteractionDirector,C=window.CCG_CONFIG||{};
  if(!R8)return;

  const state={installed:false,tileFrames:0,propsDrawn:0,fxDrawn:0,impacts:0,destructions:0,fx:[]};
  const hostIndexes=new WeakMap();
  let deferTileOverlay=false;
  const now=()=>{try{return performance.now()}catch(_){return Date.now()}};
  const currentHost=()=>{try{return typeof host!=="undefined"?host:null}catch(_){return null}};
  const reduced=()=>document.body?.classList?.contains("ccg-reduced-motion")||(()=>{try{return matchMedia("(prefers-reduced-motion: reduce)").matches}catch(_){return false}})();
  const constrained=()=>String(document.body?.dataset?.v141R47PerformanceTier||"normal")!=="normal";
  const tileSize=()=>Math.max(24,Number(C.tile)||42);
  const screenFor=(x,y)=>{try{return typeof ws==="function"?ws(x,y):null}catch(_){return null}};

  const MATERIALS={
    wood:{body:"118,76,46",edge:"213,154,87",detail:"80,48,31"},
    metal:{body:"98,106,118",edge:"205,184,134",detail:"55,61,72"},
    stone:{body:"119,118,108",edge:"205,198,169",detail:"69,73,72"},
    bone:{body:"186,177,139",edge:"240,225,178",detail:"91,83,66"},
    web:{body:"190,201,214",edge:"245,248,252",detail:"112,126,143"},
    ember:{body:"104,66,48",edge:"255,151,63",detail:"72,39,31"},
    arcane:{body:"112,78,142",edge:"216,154,255",detail:"63,42,84"}
  };

  function materialFor(kind){
    const value=String(kind||"");
    if(/web|cocoon/.test(value))return"web";
    if(/bone|burial|crypt/.test(value))return"bone";
    if(/brazier|slag/.test(value))return"ember";
    if(/crystal|sigil|rune|archive/.test(value))return"arcane";
    if(/armour|weapon|forge/.test(value))return"metal";
    if(/statue|urn|vase|plinth|pot/.test(value))return"stone";
    return"wood";
  }

  function styleFor(prop){
    const material=materialFor(prop?.kind),palette=MATERIALS[material]||MATERIALS.wood;
    const hp=Math.max(0,Number(prop?.hp)||0),maxHp=Math.max(1,Number(prop?.maxHp)||1);
    return Object.freeze({material,palette,health:Math.max(0,Math.min(1,hp/maxHp)),hazardous:Boolean(prop?.hazardous),webbed:Boolean(prop?.webbed)});
  }

  function buildIndex(hostState){
    const map=new Map();
    for(const room of hostState?.v142BreakableInteractions?.rooms||[]){
      for(const prop of room?.props?.values?.()||[]){
        const key=`${Math.floor(Number(prop.x)||0)},${Math.floor(Number(prop.y)||0)}`;
        if(!map.has(key))map.set(key,[]);
        map.get(key).push({room,prop});
      }
    }
    const index={rooms:hostState?.v142BreakableInteractions?.rooms||[],placement:hostState?.v293WoodenObjectiveCells,map};hostIndexes.set(hostState,index);return index;
  }

  function indexFor(hostState=currentHost()){
    if(!hostState)return null;
    const current=hostIndexes.get(hostState),rooms=hostState?.v142BreakableInteractions?.rooms||[];
    return current&&current.rooms===rooms&&current.placement===hostState.v293WoodenObjectiveCells?current:buildIndex(hostState);
  }

  function propsAt(x,y,hostState=currentHost()){
    return indexFor(hostState)?.map?.get(`${Math.floor(Number(x)||0)},${Math.floor(Number(y)||0)}`)||[];
  }

  // Share original Threshold wood artwork with the ordinary furniture owner.
  // R8 still exclusively owns breakage, HP, rewards and objective progress.
  function drawThresholdBreakableArt(prop,s){
    if(prop.destroyed||prop.hazardous||prop.webbed)return false;
    const type=prop.kind==="rotted-crate"?"crate":prop.kind==="rain-barrel"?"barrel":null;
    if(!type||typeof drawDungeonPremiumFurniture!=="function")return false;
    const hash=(Math.imul(Math.floor(prop.x)||0,73856093)^Math.imul(Math.floor(prop.y)||0,19349663))>>>0;
    try{return drawDungeonPremiumFurniture({type,x:prop.x,y:prop.y},s,hash)===true}catch(_){return false}
  }

  // Ordinary room-objective props can share R286's licensed presentation,
  // but never join its collision, HP or reward ownership. Retain distinctive
  // webbed, hazardous, arcane and slag silhouettes.
  function objectiveSceneryType(prop){
    if(!prop||prop.hazardous||prop.webbed)return null;
    const kind=String(prop.kind||"");
    if(/rune|sigil|crystal|archive|slag|ember/.test(kind))return null;
    return /(?:^|-)(?:crate|box)$/.test(kind)?"crate":/(?:^|-)(?:barrel|cask)$/.test(kind)?"barrel":/(?:^|-)(?:pot|urn|vase)$/.test(kind)?"pot":null;
  }
  function drawR286ObjectiveScenery(prop,s){
    const type=objectiveSceneryType(prop);
    if(!type||typeof drawR286SceneryArt!=="function")return false;
    const hash=(Math.imul(Math.floor(prop.x)||0,73856093)^Math.imul(Math.floor(prop.y)||0,19349663))>>>0;
    try{return drawR286SceneryArt({type,destroyed:Boolean(prop.destroyed),v286SceneryOnly:true},s,hash)===true}catch(_){return false}
  }

  // R294: webbed wooden containers retain their actual licensed material art.
  // The web is a separate overlay, not a substitute for a crate/barrel.
  function drawR294WebbedWood(ctx,s,tile,prop){
    if(!prop?.webbed||prop.hazardous||typeof drawR286SceneryArt!=="function")return false;
    const kind=String(prop.kind||""),type=/(?:^|[-_])(?:crate|box)$/.test(kind)?"crate":/(?:^|[-_])(?:barrel|cask)$/.test(kind)?"barrel":null;
    if(!type)return false;
    const hash=(Math.imul(Math.floor(prop.x)||0,73856093)^Math.imul(Math.floor(prop.y)||0,19349663))>>>0;
    ctx.save();try{
      if(!drawR286SceneryArt({type,destroyed:Boolean(prop.destroyed),v286SceneryOnly:true},s,hash))return false;
      const cx=s.x+tile*.5,base=s.y+tile*.79,half=tile*(prop.destroyed?.26:.36),height=tile*(prop.destroyed?.12:.45);
      ctx.globalAlpha*=prop.destroyed?.28:.69;ctx.strokeStyle="#d3d4cc";ctx.lineWidth=Math.max(.7,tile*.019);
      // Broken webbing lies flat on the debris; intact strands hug the wood.
      const points=[[-1,-.12],[-.65,-.8],[.1,-1],[.78,-.65],[1,.1],[.4,.54],[-.55,.45]];
      const pos=([x,y],r)=>[cx+x*half*r,base+y*height*r];
      for(const p of points){const [x,y]=pos(p,1);ctx.beginPath();ctx.moveTo(cx,base);ctx.lineTo(x,y);ctx.stroke()}
      for(const radius of [.46,.79]){
        ctx.beginPath();points.forEach((p,i)=>{const [x,y]=pos(p,radius);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});
        if(!prop.destroyed)ctx.closePath();ctx.stroke();
      }
      return true;
    }catch(_){return false}finally{ctx.restore()}
  }

  function silhouette(ctx,s,tile,prop,style){
    const cx=s.x+tile*.5,base=s.y+tile*.80,w=tile*.54,h=tile*.52,p=style.palette;
    ctx.save();
    ctx.globalAlpha=prop.destroyed?.28:1;
    ctx.fillStyle="rgba(0,0,0,.28)";ctx.beginPath();ctx.ellipse(cx,base+tile*.07,w*.58,tile*.105,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=`rgba(${p.body},.92)`;ctx.strokeStyle=`rgba(${p.edge},.82)`;ctx.lineWidth=Math.max(1,tile*.035);
    const kind=String(prop.kind||"");
    if(prop.destroyed&&/(?:^|[-_])(?:pot|urn|vase)$/.test(kind)){
      ctx.globalAlpha=1;if(typeof drawR286SceneryArt==="function"&&drawR286SceneryArt({type:"pot",destroyed:true,v286SceneryOnly:true},s,Math.floor(prop.x*31+prop.y*17))) {ctx.restore();return}
      ctx.fillStyle="#a67d65";for(const [dx,dy] of [[-.23,0],[.08,-.04],[.24,.03]]){ctx.beginPath();ctx.moveTo(cx+tile*dx,base+tile*dy);ctx.lineTo(cx+tile*(dx+.09),base+tile*(dy-.07));ctx.lineTo(cx+tile*(dx+.15),base+tile*dy);ctx.closePath();ctx.fill()}ctx.restore();return;
    }
    // Artist wreckage is already subdued; preserve the original shadow and fallback alpha.
    if(prop.destroyed)ctx.globalAlpha=1;
    const artist=drawR286ObjectiveScenery(prop,s)||drawR294WebbedWood(ctx,s,tile,prop);
    if(prop.destroyed&&!artist)ctx.globalAlpha=.28;
    const premium=artist||drawThresholdBreakableArt(prop,s);
    if(premium){/* Keep the shared contact shadow and live HP crack below. */}
    else if(style.material==="web"){
      ctx.beginPath();ctx.ellipse(cx,base-h*.42,w*.48,h*.52,0,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.strokeStyle=`rgba(${p.edge},.58)`;ctx.lineWidth=1;
      for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(cx,base-h*.44);ctx.lineTo(cx+i*w*.28,base-h*.96);ctx.stroke()}
      ctx.beginPath();ctx.arc(cx,base-h*.45,w*.33,0,Math.PI*2);ctx.stroke();
    }else if(/barrel|cask/.test(kind)){
      ctx.beginPath();ctx.ellipse(cx,base-h*.46,w*.43,h*.48,0,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.strokeStyle=`rgba(${p.detail},.92)`;for(const dy of [-.68,-.30]){ctx.beginPath();ctx.ellipse(cx,base+h*dy,w*.44,h*.10,0,0,Math.PI*2);ctx.stroke()}
    }else if(/rack|stand/.test(kind)){
      ctx.lineWidth=Math.max(2,tile*.055);ctx.beginPath();ctx.moveTo(cx-w*.36,base);ctx.lineTo(cx-w*.30,base-h*.80);ctx.moveTo(cx+w*.36,base);ctx.lineTo(cx+w*.30,base-h*.80);ctx.moveTo(cx-w*.42,base-h*.58);ctx.lineTo(cx+w*.42,base-h*.58);ctx.stroke();
      ctx.fillStyle=`rgba(${p.body},.82)`;ctx.fillRect(cx-w*.18,base-h*.82,w*.36,h*.56);
    }else if(/statue|plinth/.test(kind)){
      ctx.fillRect(cx-w*.42,base-h*.16,w*.84,h*.16);ctx.fillRect(cx-w*.30,base-h*.62,w*.60,h*.46);
      ctx.beginPath();ctx.arc(cx,base-h*.74,w*.20,0,Math.PI*2);ctx.fill();ctx.stroke();
    }else if(/urn|vase|pot|slag/.test(kind)){
      ctx.beginPath();ctx.moveTo(cx-w*.24,base-h*.78);ctx.quadraticCurveTo(cx-w*.48,base-h*.42,cx-w*.30,base);ctx.lineTo(cx+w*.30,base);ctx.quadraticCurveTo(cx+w*.48,base-h*.42,cx+w*.24,base-h*.78);ctx.closePath();ctx.fill();ctx.stroke();
    }else if(/bone-pile/.test(kind)){
      ctx.lineWidth=Math.max(2,tile*.05);for(const angle of [-.5,.15,.65]){ctx.save();ctx.translate(cx,base-h*.24);ctx.rotate(angle);ctx.beginPath();ctx.moveTo(-w*.34,0);ctx.lineTo(w*.34,0);ctx.stroke();ctx.restore()}
      ctx.beginPath();ctx.arc(cx-w*.28,base-h*.25,w*.10,0,Math.PI*2);ctx.arc(cx+w*.28,base-h*.25,w*.10,0,Math.PI*2);ctx.fill();
    }else{
      ctx.fillRect(cx-w*.42,base-h*.64,w*.84,h*.64);ctx.strokeRect(cx-w*.42,base-h*.64,w*.84,h*.64);
      ctx.strokeStyle=`rgba(${p.detail},.78)`;ctx.beginPath();ctx.moveTo(cx-w*.34,base-h*.54);ctx.lineTo(cx+w*.34,base-h*.10);ctx.moveTo(cx+w*.34,base-h*.54);ctx.lineTo(cx-w*.34,base-h*.10);ctx.stroke();
    }
    if(style.health<.999&&!prop.destroyed){
      ctx.strokeStyle="rgba(35,25,23,.86)";ctx.lineWidth=Math.max(1,tile*.035);ctx.beginPath();ctx.moveTo(cx-w*.12,base-h*.67);ctx.lineTo(cx+w*.03,base-h*.43);ctx.lineTo(cx-w*.08,base-h*.26);ctx.lineTo(cx+w*.16,base-h*.08);ctx.stroke();
    }
    if(!prop.destroyed&&!reduced()&&!constrained()&&(style.hazardous||style.material==="arcane")){
      const pulse=.36+.16*Math.sin(now()/230+(Number(prop.x)||0));ctx.globalAlpha=pulse;ctx.fillStyle=style.hazardous?"rgba(255,118,44,.72)":"rgba(198,118,255,.65)";ctx.beginPath();ctx.arc(cx,base-h*.62,tile*.10,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }

  function pruneFx(time=now()){
    while(state.fx.length&&time-state.fx[0].at>700)state.fx.shift();
    if(state.fx.length>72)state.fx.splice(0,state.fx.length-72);
  }

  function enqueueFx(fx){
    if(!fx||!Number.isFinite(Number(fx.x))||!Number.isFinite(Number(fx.y)))return false;
    state.fx.push({...fx,at:now()});state.impacts+=1;if(/burst/.test(String(fx.kind||"")))state.destructions+=1;pruneFx();return true;
  }

  function objectiveFragmentShape(x,y){
    const current=currentHost(),entries=propsAt(x,y,current);
    if(entries.length!==1||current?.v286NativeSceneryProps?.has(entries[0].prop))return null;
    const prop=entries[0].prop,kind=String(prop.kind||"");
    if(!prop.hazardous&&/(?:^|[-_])(?:crate|box)$/.test(kind))return "crate-splinter";
    if(!prop.hazardous&&/(?:^|[-_])(?:barrel|cask)$/.test(kind))return "splinter";
    const type=objectiveSceneryType(prop);
    return type==="pot"?"ceramic":null;
  }
  function drawObjectiveFragment(ctx,shape,x,y,angle,size,index){
    if(!shape||typeof r286DrawMaterialFragment!=="function")return false;
    ctx.save();try{
      ctx.translate(Math.round(x),Math.round(y));ctx.rotate(angle);
      return r286DrawMaterialFragment({shape,size,fragment:index},"rich")===true;
    }catch(_){return false}finally{ctx.restore()}
  }
  function drawFxForTile(ctx,s,tile,x,y){
    const time=now();pruneFx(time);
    for(const fx of state.fx){
      if(Math.floor(Number(fx.x))!==Math.floor(Number(x))||Math.floor(Number(fx.y))!==Math.floor(Number(y)))continue;
      const age=Math.max(0,time-fx.at),life=Math.max(0,1-age/700);if(life<=0)continue;
      const budgetLimited=constrained()||(typeof dungeonRenderQuality==="function"&&dungeonRenderQuality()!=="rich"),still=reduced();
      const count=budgetLimited?3:still?2:6,seed=Number(fx.seed)||1,cx=s.x+tile*.5,cy=s.y+tile*.55;
      ctx.save();ctx.globalAlpha=life;
      const kind=String(fx.kind||""),shape=(kind==="debris-burst"||kind==="web-burst"||kind==="prop-hit")&&!budgetLimited&&!still?objectiveFragmentShape(x,y):null;ctx.fillStyle=kind==="web-burst"?"rgba(236,242,248,.86)":kind==="ember-burst"?"rgba(255,130,55,.90)":kind==="prop-hit"?"rgba(235,210,157,.72)":"rgba(190,166,126,.82)";
      for(let i=0;i<count;i++){
        const a=((seed>>>((i%4)*5))&31)/31*Math.PI*2,r=(1-life)*tile*(.16+i*.045),px=cx+Math.cos(a)*r,py=cy+Math.sin(a)*r-age*.012;
        const webStrand=kind==="web-burst"&&shape&&(i%3===2);
        if(webStrand){
          ctx.strokeStyle="rgba(224,230,225,.78)";ctx.lineWidth=Math.max(.6,tile*.018);
          ctx.beginPath();ctx.moveTo(px,py);ctx.quadraticCurveTo(px+tile*.06,py-tile*.04,px+tile*.10,py+tile*.02);ctx.stroke();
        }else if(!drawObjectiveFragment(ctx,shape,px,py,a+age*.003,Math.max(2,tile*(kind==="prop-hit"?.055:.09)),i+(seed>>>0)%6))
          ctx.fillRect(px,py,Math.max(1,tile*.045),Math.max(1,tile*.045));
      }
      ctx.restore();state.fxDrawn+=1;
    }
  }

  function drawTileOverlay(x,y){
    if(typeof ctx==="undefined")return;
    const s=screenFor(x,y);if(!s)return;
    const tile=tileSize(),entries=propsAt(x,y);
    const adopted=currentHost()?.v286NativeSceneryProps;
    for(const {prop} of entries){if(adopted?.has(prop)||prop.v293UnplacedWood)continue;silhouette(ctx,s,tile,prop,styleFor(prop));state.propsDrawn+=1}
    drawFxForTile(ctx,s,tile,x,y);state.tileFrames+=1;
  }

  // The canonical renderView owns a complete terrain pass. Draw furnishings
  // afterwards so overhanging sprites cannot be erased by later terrain draws.
  // Iterate only indexed visible prop/FX cells, including on the fast renderer.
  function beginFrameOverlay(){deferTileOverlay=true}
  function endFrameOverlay(){deferTileOverlay=false}
  function drawFrameOverlay(x0,y0,x1,y1){
    const current=currentHost();if(!current)return;
    const cells=new Map();
    const add=(x,y)=>{
      if(!Number.isInteger(x)||!Number.isInteger(y)||x<x0||x>x1||y<y0||y>y1)return;
      if(typeof visibleTo==="function"&&typeof focus!=="undefined"&&!visibleTo(focus,x,y))return;
      cells.set(x+","+y,{x,y});
    };
    const index=indexFor(current);
    for(const entries of index?.map?.values()||[]){
      const entry=entries[0];if(entry)add(Math.floor(Number(entry.prop.x)||0),Math.floor(Number(entry.prop.y)||0));
    }
    pruneFx();
    for(const fx of state.fx)add(Math.floor(Number(fx.x)),Math.floor(Number(fx.y)));
    for(const cell of [...cells.values()].sort((a,b)=>a.y-b.y||a.x-b.x))drawTileOverlay(cell.x,cell.y);
  }

  function installTileWrapper(){
    const base=window.drawTile;if(typeof base!=="function")return false;if(base.__ccgV142R9Breakables)return true;
    const wrapped=function drawTileV142R9Breakables(x,y){const result=base.apply(this,arguments);try{if(!deferTileOverlay)drawTileOverlay(x,y)}catch(_){}return result};
    wrapped.__ccgV142R9Breakables=true;wrapped.__ccgOriginal=base;window.drawTile=wrapped;state.installed=true;return true;
  }

  const baseDamage=R8.damageBreakable.bind(R8),baseStrike=R8.strikeAt.bind(R8);
  R8.damageBreakable=function damageBreakableV142R9(){const result=baseDamage(...arguments);if(result?.fx)enqueueFx(result.fx);return result};
  R8.strikeAt=function strikeAtV142R9(){const results=baseStrike(...arguments);for(const row of results||[])if(row?.fx)enqueueFx(row.fx);return results};

  function impactAt(roomOrKey,x,y,amount=1,radius=.72){return R8.strikeAt(roomOrKey,x,y,amount,radius)}
  installTileWrapper();

  window.CCGLostSizzlerV142R9BreakablePresentationDirector={version:"V10.42-r9",state,MATERIALS,materialFor,styleFor,propsAt,impactAt,enqueueFx,installTileWrapper,beginFrameOverlay,endFrameOverlay,drawFrameOverlay};
})();