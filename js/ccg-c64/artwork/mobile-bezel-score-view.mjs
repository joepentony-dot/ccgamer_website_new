import {mobileArenaSummary} from "./mobile-bezel-scores.mjs";
// Caller owns the validated game/session model and its lifecycle.
export function renderMobileBezelScores({upper,lower,model,personal,privateBoard=false}){
 if(!upper||!lower||upper.ownerDocument!==lower.ownerDocument)return false;
 const doc=upper.ownerDocument;
 const summary=mobileArenaSummary(model,{personal,privateBoard});
 for(const panel of [upper,lower])panel.querySelector(".ccg-c64-mobile-bezel-scores")?.remove();
 if(summary.status==="private")return false;
 function group(panel){
  const el=doc.createElement("div");el.className="ccg-c64-mobile-bezel-scores";panel.append(el);return el;
 }
 function line(parent,label,value){
  const el=doc.createElement("div"),name=doc.createElement("span"),points=doc.createElement("strong");
  name.textContent=label;points.textContent=value;el.append(name,points);parent.append(el);
 }
 if(summary.best!==null)line(group(upper),"PERSONAL BEST",summary.best.toLocaleString("en-GB"));
 if(summary.rows.length||summary.rank!==null||summary.status==="empty"){
  const target=group(lower);
  for(const row of summary.rows)line(target,"#"+row.rank+" "+row.name,row.score.toLocaleString("en-GB"));
  if(summary.status==="empty")line(target,"AWAITING FIRST SCORE","");
  if(summary.rank!==null)line(target,"YOUR RANK","#"+summary.rank);
 }
 return true;
}

// A session-scoped sink for the Arena owner to supply existing validated updates.
// Never reads DOM score text, starts a transport, or accepts a stale session.
export function createMobileBezelScoreSink({getPanels,isCurrent}){
 let disposed=false,latest=null,owned=[];
 function clear(){
  for(const node of owned)node.remove();
  owned=[];
 }
 function refresh(){
  if(disposed||!isCurrent()){clear();return false;}
  const [upper,lower]=getPanels()||[];
  if(!latest||!upper||!lower)return false;
  clear();
  const result=renderMobileBezelScores({upper,lower,...latest});
  owned=[upper,lower].map(panel=>panel.querySelector(".ccg-c64-mobile-bezel-scores")).filter(Boolean);
  return result;
 }
 return Object.freeze({
  publish({model,personal=null,privateBoard=false}={}){
   if(disposed||!isCurrent())return false;
   latest={model,personal,privateBoard};return refresh();
  },
  refresh,
  dispose(){if(disposed)return;disposed=true;latest=null;clear();}
 });
}
