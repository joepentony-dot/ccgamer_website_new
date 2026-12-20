import {ARENA_BOARD_CAPACITY} from '../arena-board-capacity.mjs';
/** Duplicate the normalised community board in the cabinet, not the transport.
 * Full accessible board and manual refresh remain below the game.
 */
export function createArenaCabinetBoard({doc,stage,online=false,privateBoard=false}){
 const panel=doc.createElement("div");
 panel.className="ccg-arena-cabinet-board";panel.hidden=true;
 panel.setAttribute("aria-hidden","true");
 const title=doc.createElement("span");title.className="ccg-arena-cabinet-board__title";
 title.textContent=privateBoard?"PRIVATE TOP 10":"COMMUNITY TOP 10";
 const list=doc.createElement("ol");
 const status=doc.createElement("span");status.className="ccg-arena-cabinet-board__status";
 panel.append(title,list,status);stage.append(panel);
 function update(model){
  const rows=[];
  for(let i=0;i<ARENA_BOARD_CAPACITY;i++){
   const entry=online?model?.rows?.[i]:null;
   const row=doc.createElement("li");
   const name=doc.createElement("span");name.className="ccg-arena-cabinet-board__name";
   name.textContent=(i+1)+". "+(entry?.name??"—");
   const score=doc.createElement("strong");
   score.textContent=entry?entry.score.toLocaleString("en-GB"):"—";
   row.append(name,score);rows.push(row);
  }
  list.replaceChildren(...rows);
  status.textContent=!online?"SCORING OFFLINE":model?.status==="ranked"?"COMMUNITY SCORES":model?.status==="empty"?"AWAITING FIRST SCORE":"BOARD UNAVAILABLE";
 }
 update(null);
 return Object.freeze({reveal(){panel.hidden=false;},update,dispose(){panel.remove();}});
}
