/** Read-only duplicate of the local display; no new observation or transport. */
export function createArenaCabinetScore({doc,stage,source}){
  const element=doc.createElement("div");
  element.className="ccg-arena-cabinet-score";
  element.hidden=true;
  // The existing local readout remains the accessible source. Never announce
  // the same score twice or capture gameplay input.
  element.setAttribute("aria-hidden","true");
  const label=doc.createElement("span");
  label.textContent="CURRENT SCORE";
  const value=doc.createElement("strong");
  value.textContent=source.textContent;
  element.append(label,value);
  stage.append(element);
  return Object.freeze({
    reveal(){element.hidden=false;},
    set(text){source.textContent=text;value.textContent=text;},
    dispose(){element.remove();}
  });
}
