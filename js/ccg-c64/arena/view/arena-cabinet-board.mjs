import {renderArenaCompactRows} from './arena-board.mjs?ccg_rev=20261220_rate_limit_v4';
/** Read-only duplicate of the same validated community model. */
export function createArenaCabinetBoard({doc,stage,online=false,privateBoard=false}){
 const panel=doc.createElement("div");panel.className="ccg-arena-cabinet-board";panel.hidden=true;
 panel.setAttribute("aria-hidden","true");stage.append(panel);
 function update(model,{closedNote=null}={}){renderArenaCompactRows(doc,panel,online&&!closedNote?model:null,{privateBoard:privateBoard&&!closedNote,closedNote:closedNote??(!online?"SCORING CLOSED":null)});}
 update(null);
 return Object.freeze({reveal(){panel.hidden=false;},update,dispose(){panel.remove();}});
}
