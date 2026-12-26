import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const core=read("game-core.js"),main=read("game-main.js");
const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const reset=new Function(section(core,"function r492ResetJournalOwner(","function r492RenderQuestJournal(")+"return r492ResetJournalOwner")();
const owns=new Function(section(main,"function r492QuestJournalOwnsKeyboard(","addEventListener(\"keydown\"")+"return r492QuestJournalOwnsKeyboard")();
const css=fs.readFileSync(new URL("../css/v10-42-r71-equipment-inventory.css",import.meta.url),"utf8");
const setView=new Function(section(core,"function r492SetJournalView(","function r492RenderQuestJournal(")+"return r492SetJournalView")();
const body={hidden:false,innerHTML:"old quest",scrollTop:120,contains:n=>n===body||n===child};
const attrs={},button={setAttribute:(k,v)=>attrs[k]=v},child={},other={};
const journal={hidden:false,querySelector:s=>s.endsWith("body")?body:button};
const panel={dataset:{},classList:{contains:()=>false},querySelector:()=>journal};
const evt=(target,code)=>({target,code});
const owner={floor:2};
assert.equal(reset(journal,body,button,owner),true);
assert.deepEqual([body.hidden,body.innerHTML,body.scrollTop,attrs["aria-expanded"]],[true,"",0,"false"]);
body.hidden=false;body.innerHTML="same floor";body.scrollTop=42;button.setAttribute("aria-expanded","true");
assert.equal(reset(journal,body,button,owner),false);assert.equal(body.scrollTop,42);assert.equal(body.hidden,false);
owner.floor=3;assert.equal(reset(journal,body,button,owner),true);assert.equal(body.innerHTML,"");
body.hidden=false;body.innerHTML="previous run";assert.equal(reset(journal,body,button,{floor:3}),true);assert.equal(body.innerHTML,"");
assert.equal(owns(evt(button,"Space"),panel),true);
assert.equal(owns(evt(button,"Enter"),panel),false,"native Enter remains the normal button action");
assert.equal(owns(evt(body,"End"),panel),false,"collapsed content cannot own scrolling");
body.hidden=false;
for(const code of ["ArrowUp","ArrowDown","PageUp","PageDown","Home","End","Space"])assert.equal(owns(evt(child,code),panel),true,code);
for(const code of ["Tab","Escape","KeyF","KeyP","ArrowLeft","ArrowRight","Enter"])assert.equal(owns(evt(child,code),panel),false,code);
assert.equal(owns(evt(other,"Space"),panel),false,"other inventory controls remain unchanged");
journal.hidden=true;assert.equal(owns(evt(button,"Space"),panel),false);
journal.hidden=false;panel.classList.contains=()=>true;assert.equal(owns(evt(body,"End"),panel),false);
assert.equal(owns(evt(body,"End"),null),false);
// The actual renderer changes modes without creating a second modal.
journal.hidden=false;body.hidden=true;
assert.equal(setView(panel,journal,body,button),false);assert.equal(panel.dataset.r492JournalView,"inventory");assert.equal(attrs["aria-expanded"],"false");
body.hidden=false;
assert.equal(setView(panel,journal,body,button),true);assert.equal(panel.dataset.r492JournalView,"journal");assert.equal(attrs["aria-expanded"],"true");
journal.hidden=true;
assert.equal(setView(panel,journal,body,button),false);assert.equal(panel.dataset.r492JournalView,"hidden");assert.equal(body.hidden,true);
assert.equal(attrs["aria-expanded"],"false");
assert.match(css,/data-r492-journal-view="inventory"\]\{\s*grid-template-rows:auto auto auto minmax\(0,1fr\) auto!important/);
for(const [selector,row] of [["#r492-quest-journal",2],["#inventory-mobile-notice",3],[".r71-inventory-layout",4],[".inventory-footer-actions",5]]){
  assert.ok(css.includes('data-r492-journal-view="inventory"]>'+selector+'{grid-row:'+row+'!important'),selector+" is explicitly placed");
}
assert.ok(css.includes('data-r492-journal-view="inventory"]>#inventory-mobile-notice{grid-row:3!important;display:block!important}'),"inventory return restores the notice even under legacy desktop display:none");
assert.match(css,/data-r492-journal-view="journal"\]>.r71-inventory-layout\{display:none!important\}/);
assert.match(css,/data-r492-journal-view="journal"\]\{\s*grid-template-rows:auto minmax\(0,1fr\) auto!important/);
assert.match(core,/body\.tabIndex=0;body\.setAttribute\("role","region"\)/);
assert.match(main,/if\(mode==="inventory"&&r492QuestJournalOwnsKeyboard\(e,UI.inventory\)\)return;/);
console.log("R491 quest journal keyboard ownership and run/floor reset PASS");

// Execute the existing R49 adapter with the exact inventory/subpanel
// control order and no gameplay simulation. A read-only region is a focus
// stop, not an action; a stale outside focus cannot confirm any action.
const adapter=read("v10-41-r49-gamepad-input-polish.js");
const result=new Function("source",`
  let mode="inventory",playMode="solo",p2=null,now=1000;
  const clicks=[],events=[];
  let document;
  function node(id,{hidden=false,region=false,action}={}){
    const n={id,hidden,scrollTop:0,clientHeight:100,scrollHeight:region?420:100,
      classList:{contains:c=>c==="hidden"&&n.hidden},
      getBoundingClientRect:()=>({width:n.hidden?0:60,height:n.hidden?0:40}),
      closest:()=>n.hidden?n:null,matches:()=>false,
      focus(){document.activeElement=n},
      click(){clicks.push(id);action?.()}
    };return n;
  }
  const background=node("background-action"),toggle=node("r492-quest-journal-toggle"),region=node("r492-quest-journal-body",{region:true}),withdraw=node("withdraw"),info=node("item-info",{action:()=>itemPanel.hidden=false}),close=node("inventory-close"),itemClose=node("item-info-close",{action:()=>itemPanel.hidden=true}),dossierClose=node("dossier-close");
  const inventory=node("inventory-panel"),itemPanel=node("item-info-panel",{hidden:true}),dossierPanel=node("named-dossier-panel",{hidden:true});
  inventory.querySelectorAll=selector=>[toggle,...(selector.includes("#r492-quest-journal-body")?[region]:[]),withdraw,info,close];
  itemPanel.querySelectorAll=()=>[itemClose];dossierPanel.querySelectorAll=()=>[dossierClose];
  const nodes=[inventory,itemPanel,dossierPanel];
  document={activeElement:background,body:{dataset:{runActive:"true"}},getElementById:id=>nodes.find(n=>n.id===id)||null,querySelector:()=>null,querySelectorAll:()=>[background,toggle,region,withdraw,info,close,itemClose,dossierClose],addEventListener(){}};
  const window={dispatchEvent:e=>{events.push(e.type+":"+e.code)}};
  const navigator={getGamepads:()=>[]},performance={now:()=>now};
  const getComputedStyle=()=>({display:"block",visibility:"visible"});
  function KeyboardEvent(type,o){Object.assign(this,o,{type})}
  function addEventListener(){}function requestAnimationFrame(){return 1}function cancelAnimationFrame(){}
  eval(source);
  const api=window.CCGLostSizzlerV141R49GamepadInput;
  const snap=(down=[],axes=[0,0])=>({connected:true,axes,buttons:Array.from({length:17},(_,i)=>({pressed:down.includes(i),value:down.includes(i)?1:0}))});
  const step=(down=[],axes=[0,0])=>api.processSnapshot(0,snap(down,axes),now+=240);
  step([0]);const stale={focus:document.activeElement.id,clicks:[...clicks]};
  step();step([0]);const confirmed=[...clicks];
  step();step([13]);const reading=document.activeElement.id;
  step();step([15]);const afterRight=region.scrollTop;
  step();step([15]);const afterRepeat=region.scrollTop;
  step();step([14]);const afterLeft=region.scrollTop;
  step();step([0]);const regionClicks=[...clicks];
  step();step([13]);const afterRegion=document.activeElement.id;
  info.focus();step();step([0,1]);const opened={hidden:itemPanel.hidden,events:[...events]};
  step([0]);step();step([0]);const subFocused=document.activeElement.id;
  step();step([0]);const subClosed=itemPanel.hidden;
  step();step();region.hidden=true;toggle.focus();step([13]);const collapsedFocus=document.activeElement.id;
  dossierPanel.hidden=false;background.focus();step();step();step([0]);const dossierFocus=document.activeElement.id;
  return {stale,confirmed,reading,afterRight,afterRepeat,afterLeft,regionClicks,afterRegion,opened,subFocused,subClosed,collapsedFocus,dossierFocus,clicks,events};
`)(adapter);
assert.deepEqual(result.stale,{focus:"r492-quest-journal-toggle",clicks:[]},"stale focus selects without activating");
assert.deepEqual(result.confirmed,["r492-quest-journal-toggle"]);
assert.equal(result.reading,"r492-quest-journal-body");
assert.equal(result.afterRight,75);assert.equal(result.afterRepeat,150);assert.equal(result.afterLeft,75);
assert.deepEqual(result.regionClicks,["r492-quest-journal-toggle"],"A on reader never clicks a different control");
assert.equal(result.afterRegion,"withdraw","vertical navigation can reach explicit quest actions");
assert.deepEqual(result.opened,{hidden:false,events:[]},"opening a subpanel consumes simultaneous escape input");
assert.equal(result.subFocused,"item-info-close");assert.equal(result.subClosed,true);
assert.equal(result.collapsedFocus,"withdraw","collapsed journal reader is excluded");
assert.equal(result.dossierFocus,"dossier-close");
assert.deepEqual(result.clicks,["r492-quest-journal-toggle","item-info","item-info-close"]);
assert.deepEqual(result.events,[],"no synthetic movement, attack or accidental modal-exit input");
console.log("R491 actual gamepad inventory/journal owner: safe scope, neutral subpanel handoff, selectable reader and bidirectional scrolling PASS");
