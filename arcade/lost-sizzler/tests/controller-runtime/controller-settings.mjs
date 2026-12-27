/* Detached UI for the existing single-snapshot controller action runtime.
 * No independent Gamepad polling or gameplay dispatch. The host MUST suspend
 * keyboard/touch/gameplay actions while isOpen() is true, and route onRelease
 * edges through its single input owner. Call update(pads) after runtime.sample.
 */
import {padIdentity} from './controller-slots.mjs';
import {createSettingsNavigation} from './controller-settings-navigation.mjs';
import {DEADZONE_PRESETS} from './controller-profiles.mjs';
const names={fire:'Attack / fire',dash:'Dash',potion:'Use potion',utility:'Use utility item',teleport:'Teleport',door:'Close door',banish:'Banishment',inventory:'Inventory',pause:'Pause'};
const labels=['South (A / Cross)','East (B / Circle)','West (X / Square)','North (Y / Triangle)','Left shoulder','Right shoulder','Left trigger','Right trigger','View / Select','Menu / Start','Left stick press','Right stick press'];
const label=n=>n===null?'Unassigned':labels[n]??`Button ${n+1}`;
const activePhase=s=>!['idle','cancelled','applied'].includes(s.phase);
export function createControllerSettings({runtime,document:doc=globalThis.document,onRelease,onModalChange,singlePlayer=false,keyboardShortcuts=null}={}){
  if(!runtime||!doc||typeof onRelease!=='function'||typeof onModalChange!=='function')throw new TypeError('Controller settings needs a runtime and host release/modal callbacks');
  let pads=[],slot=0,open=false,lastSignature='',notice='',confirmReset=false;
  const navigation=createSettingsNavigation();
  const clearNavigation=()=>navigation.reset();
  const onVisibility=()=>{if(doc.hidden)clearNavigation();};
  doc.defaultView?.addEventListener('blur',clearNavigation);doc.addEventListener('visibilitychange',onVisibility);
  const el=(tag,text,attrs={})=>{const node=doc.createElement(tag);if(text!=null)node.textContent=text;for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);return node;};
  const dialog=el('dialog',null,{'aria-labelledby':'ccg-pad-settings-title',class:'ccg-pad-settings'});
  const title=el('h2',singlePlayer?'Controls & keymap':'Controller settings',{id:'ccg-pad-settings-title',...(singlePlayer?{tabindex:'-1'}:{})});
  const intro=el('p',singlePlayer?'Configure your controller or open Keyboard shortcuts below. D-pad / stick moves; A / Cross selects and B / Circle goes back.':'Choose a player and change an action. Movement stays on the left stick or D-pad. In this menu, move with the D-pad or left stick, release A / Cross to select, and release B / Circle to go back. Use left or right on the player selector.');
  const selector=el('select',null,{'aria-label':'Player'});for(const i of singlePlayer?[0]:[0,1])selector.append(el('option',`Player ${i+1}`,{value:String(i)}));if(singlePlayer)selector.hidden=true;
  const device=el('p',null,{class:'ccg-pad-device'});
  const list=el('div',null,{class:'ccg-pad-bindings'});
  const deadzone=el('select',null,{'aria-label':'Movement deadzone'});for(const value of DEADZONE_PRESETS)deadzone.append(el('option',`${Math.round(value*100)}%${value===.28?' (default)':''}`,{value:String(value)}));
  const deadzoneRow=el('label','Analogue movement deadzone ');deadzoneRow.append(deadzone);
  const status=el('p',null,{role:'status','aria-live':'polite',class:'ccg-pad-status'});
  const controls=el('div',null,{class:'ccg-pad-buttons'});
  const footer=el('div',null,{class:'ccg-pad-buttons'});
  const button=(text,fn)=>{const b=el('button',text,{type:'button'});b.addEventListener('click',fn);return b;};
  const closeButton=button('Done',()=>close());
  const reset=button('Restore defaults',()=>{confirmReset=true;notice='';render(true);});
  footer.append(reset,closeButton);
  dialog.append(title,intro,selector,device,list,deadzoneRow,status,controls);
  if(keyboardShortcuts){
    const details=el('details',null,{class:'ccg-keyboard-shortcuts'}),summary=el('summary','Keyboard shortcuts');
    const help=el('p','Default keys always work, including during lessons. Assign optional extra gameplay keys below; touch controls are unchanged.');
    const keyList=el('div',null,{class:'ccg-pad-bindings'}),feedback=el('p',null,{role:'status','aria-live':'polite'});
    function renderKeys(){
      keyList.replaceChildren();
      for(const [action,defaultKey] of keyboardShortcuts.actions){
        const row=el('label',null,{class:'ccg-pad-binding'});row.append(el('span',action+' · '+defaultKey));
        const select=el('select',null,{'aria-label':'Extra key for '+action});
        select.append(el('option','None',{value:''}));
        const current=keyboardShortcuts.get(action);
        for(const key of keyboardShortcuts.keys){
          const option=el('option',key.slice(3),{value:key});option.disabled=key!==current&&keyboardShortcuts.isAssigned(key);select.append(option);
        }
        select.value=current||'';
        select.addEventListener('change',()=>{const result=keyboardShortcuts.set(action,select.value);feedback.textContent=result.ok?(result.persisted?'Extra key saved.':'Extra key changed for this session.'):'Key already assigned.';renderKeys();Array.from(keyList.querySelectorAll('select')).find(node=>node.getAttribute('aria-label')==='Extra key for '+action)?.focus({preventScroll:true});});
        row.append(select);keyList.append(row);
      }
    }
    const clear=button('Clear extra keys',()=>{const result=keyboardShortcuts.clear();feedback.textContent=result.persisted?'Extra keys cleared.':'Extra keys cleared for this session.';renderKeys();});
    details.append(summary,help,keyList,feedback,clear);dialog.append(details);renderKeys();
  }
  dialog.append(footer);doc.body.append(dialog);
  const selected=()=>{const key=runtime.reserved()[slot];const matches=pads.filter(p=>padIdentity(p)===key&&p&&p.connected!==false);return key!==null&&matches.length===1&&pads.filter(p=>p?.index===matches[0].index).length===1?matches[0]:null;};
  const supported=p=>p?.mapping==='standard'&&p.axes?.length>=2&&p.buttons?.length>=1&&Array.from(p.axes).every(v=>Number.isFinite(v)&&Math.abs(v)<=1)&&Array.from(p.buttons).every(b=>b&&typeof b.pressed==='boolean'&&Number.isFinite(b.value)&&b.value>=0&&b.value<=1);
  const refresh=()=>render(true);
  function render(force=false){
    if(!open)return;
    const p=selected(),usable=supported(p),bindings=usable?runtime.getProfile(slot,p):null,s=runtime.captureStatus(),capturing=activePhase(s);
    const sig=JSON.stringify([slot,padIdentity(p),usable,bindings,usable?runtime.getDeadzone(slot,p):null,s,notice,confirmReset]);if(!force&&sig===lastSignature)return;lastSignature=sig;
    // Keep focus on an equivalent action after a state update when possible.
    const previous=doc.activeElement?.dataset?.focusKey;
    device.textContent=p?`${p.id||'Controller'}${usable?'':' — standard mapping unavailable'}`:singlePlayer?'No controller detected. Connect a controller and press a button to activate it.':'No controller assigned to this player.';
    if(singlePlayer){deadzoneRow.hidden=!usable;reset.hidden=!usable;}
    deadzone.disabled=!usable||capturing||confirmReset;deadzone.value=String(usable?runtime.getDeadzone(slot,p):.28);selector.disabled=capturing||confirmReset;reset.disabled=!usable||capturing||confirmReset;
    list.replaceChildren();controls.replaceChildren();
    if(bindings)for(const [action,n] of Object.entries(bindings)){
      const row=el('div',null,{class:'ccg-pad-binding'});row.append(el('span',names[action]??action));
      const b=button(label(n),()=>{notice='';if(runtime.beginCapture(slot,selected(),action))refresh();else{notice='Cannot start capture for this controller.';refresh();}});b.dataset.focusKey=action;b.setAttribute('aria-label',`Change ${names[action]??action}: ${label(n)}`);b.disabled=capturing||confirmReset;row.append(b);list.append(row);
    }
    let message=notice||(!usable?(singlePlayer?(p?'This device cannot be safely remapped with the browser’s controller profile. Existing compatible controls remain available.':'Controller remapping requires a detected standard-mapped controller. You can still use touch or configure keyboard shortcuts below.'):'Connect a standard-mapped controller to configure this player.'):'Choose an action to change its button.');
    if(capturing){
      const action=names[s.action]??s.action;
      const add=(text,fn,key)=>{const b=button(text,fn);b.dataset.focusKey=key;controls.append(b);};
      if(s.phase==='release'||s.phase==='retry-release')message=s.phase==='retry-release'?'Release controls. Use one action button, not the D-pad or a combination.':`Release all buttons and sticks before changing ${action}.`;
      if(s.phase==='capture')message=`Press one action button for ${action}.`;
      if(s.phase==='conflict'){message=`${label(s.button)} is assigned to ${names[s.conflict]??s.conflict}. Swap assignments?`;add('Swap assignments',()=>{runtime.acceptSwap();refresh();},'swap');}
      if(s.phase==='review'){message=`${action}: ${label(s.button)}. Release controls, then save.`;add('Save assignment',()=>{const result=runtime.applyCapture(selected());notice=result.ok?(result.persisted?'Assignment saved.':'Assignment changed for this session only.'):(result.reason==='release-controls'?'Release all controls before saving.':`Assignment not saved: ${result.reason}.`);refresh();},'save');}
      if(s.phase!=='review')add('Unassign action',()=>{runtime.unassign();refresh();},'unassign');
      add('Cancel change',()=>{runtime.cancelCapture();notice='Assignment unchanged.';refresh();},'cancel');
    }else if(confirmReset){message='Restore default action buttons and movement deadzone for this player and controller?';controls.append(button('Confirm reset',()=>{const result=runtime.resetProfile(slot,selected());confirmReset=false;notice=result.ok?(result.persisted?'Default assignments restored.':'Defaults restored for this session only.'):'Could not restore defaults.';refresh();}),button('Keep assignments',()=>{confirmReset=false;refresh();}));}
    if(s.phase==='review'&&notice)message=notice;
    status.textContent=message;
    const equivalent=previous&&Array.from(dialog.querySelectorAll('[data-focus-key]')).find(b=>b.dataset.focusKey===previous&&!b.disabled);
    if(equivalent)equivalent.focus({preventScroll:true});else if(capturing&&!dialog.contains(doc.activeElement))controls.querySelector('button')?.focus({preventScroll:true});
  }
  function update(snapshot){
    pads=Array.from(snapshot??[]).filter(Boolean);if(!open)return;
    const s=runtime.captureStatus();if(activePhase(s)){runtime.pollCapture(selected());if(runtime.captureStatus().phase==='cancelled')notice='Controller changed or disconnected; assignment cancelled.';}render();
    const phase=runtime.captureStatus().phase;
    // P1 normally owns settings navigation; P2 may operate the UI when P1 is absent.
    // This never changes either player's gameplay reservation.
    const menuPad=runtime.reserved().map(key=>{const matches=pads.filter(p=>padIdentity(p)===key&&p?.connected!==false);return key!==null&&matches.length===1&&pads.filter(p=>p.index===matches[0].index).length===1?matches[0]:null;}).find(Boolean);
    const command=navigation.sample(menuPad,{context:JSON.stringify([slot,phase,confirmReset]),enabled:!doc.hidden&&!['release','capture','retry-release'].includes(phase)});
    if(!command)return;
    if(command==='back'){
      if(activePhase(runtime.captureStatus())){runtime.cancelCapture();notice='Assignment unchanged.';render(true);}
      else if(confirmReset){confirmReset=false;render(true);}else close();return;
    }
    const available=Array.from(dialog.querySelectorAll('button:not([disabled]),select:not([disabled]),summary')).filter(node=>node.getClientRects().length&&getComputedStyle(node).visibility!=='hidden');
    if(!available.length)return;
    const focused=doc.activeElement;
    if(command==='confirm'){if(available.includes(focused)&&['BUTTON','SUMMARY'].includes(focused.tagName))focused.click();return;}
    if(focused?.tagName==='SELECT'&&(command==='left'||command==='right')){
      const index=focused.selectedIndex;focused.selectedIndex=(index+(command==='left'?-1:1)+focused.options.length)%focused.options.length;
      focused.dispatchEvent(new doc.defaultView.Event('change',{bubbles:true}));return;
    }
    const index=available.indexOf(focused),step=command==='up'||command==='left'?-1:1;
    const next=available[index<0?(step>0?0:available.length-1):(index+step+available.length)%available.length];
    next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'});
  }
  function show(){if(open)return false;clearNavigation();open=true;notice='';confirmReset=false;lastSignature='';onModalChange(true);onRelease(runtime.clear());try{dialog.showModal();render(true);(singlePlayer?title:selector).focus();return true;}catch(error){open=false;onModalChange(false);throw error;}}
  function close(){if(!open)return false;clearNavigation();runtime.cancelCapture();onRelease(runtime.clear());open=false;confirmReset=false;dialog.close();onModalChange(false);return true;}
  deadzone.addEventListener('change',()=>{if(deadzone.disabled)return;const result=runtime.setDeadzone(slot,selected(),Number(deadzone.value));notice=result.ok?(result.persisted?'Movement deadzone saved.':'Movement deadzone changed for this session only.'):'Could not change movement deadzone.';refresh();});
  selector.addEventListener('change',()=>{runtime.cancelCapture();slot=Number(selector.value);notice='';confirmReset=false;refresh();});
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  // Also recover if host code closes the native dialog directly.
  dialog.addEventListener('close',()=>{if(open&&!dialog.open)close();});
  return Object.freeze({show,close,update,isOpen:()=>open,element:dialog,destroy(){close();doc.defaultView?.removeEventListener('blur',clearNavigation);doc.removeEventListener('visibilitychange',onVisibility);dialog.remove();}});
}
