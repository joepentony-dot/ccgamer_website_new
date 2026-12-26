import test from "node:test";
import assert from "node:assert/strict";
import {createMobileBezelScoreSink} from "../js/ccg-c64/artwork/mobile-bezel-score-view.mjs";
function fixture(){
 const doc={createElement(){return {ownerDocument:doc,children:[],className:"",textContent:"",
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}},
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=null;}},
 querySelector(selector){return this.children.find(n=>"."+n.className===selector)||null;}};}};
 return [doc.createElement(),doc.createElement()];
}
const model={status:"ranked",rows:[{rank:1,name:"Player",score:42}]};
test("old session disposal cannot remove newer session scores",()=>{
 const panels=fixture();let current=true;
 const old=createMobileBezelScoreSink({getPanels:()=>panels,isCurrent:()=>current});
 old.publish({model,personal:{best:42}});
 current=false;
 const next=createMobileBezelScoreSink({getPanels:()=>panels,isCurrent:()=>true});
 next.publish({model,personal:{best:99}});
 const node=panels[0].children[0];
 old.dispose();
 assert.equal(panels[0].children[0],node);
 assert.equal(old.publish({model}),false);
 next.dispose();assert.equal(panels[0].children.length,0);
});
test("private update removes previously visible scores",()=>{
 const panels=fixture();
 const sink=createMobileBezelScoreSink({getPanels:()=>panels,isCurrent:()=>true});
 sink.publish({model,personal:{best:42}});
 assert.equal(sink.publish({model,privateBoard:true}),false);
 assert.ok(panels.every(p=>p.children.length===0));
});
test("data received before mounting can be refreshed later",()=>{
 let panels=[];
 const sink=createMobileBezelScoreSink({getPanels:()=>panels,isCurrent:()=>true});
 assert.equal(sink.publish({model}),false);
 panels=fixture();assert.equal(sink.refresh(),true);
 assert.equal(panels[1].children.length,1);
});
