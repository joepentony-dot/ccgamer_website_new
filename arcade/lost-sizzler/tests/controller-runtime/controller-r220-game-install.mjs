/* Live-game bridge for the canonical R219 game. Install only from the ordered
 * protected loader after all R220 producers and the R49 poller are migrated.
 * No new polling loop, permission changes, gameplay simulation or global Set patches. */
import {createControllerHost} from './controller-r219-host.mjs';
const EDITABLE="input,textarea,select,[contenteditable='true'],[contenteditable='']";
export function installGameController({window:win,document:doc,input,storage,mode,player,direction,runIdentity,eligible,split,setAttackHeldInput,queueAttack,actions,settingsFactory,singlePlayerSettings=false}={}){
 if(win?.CCGDungeonControllerHost)throw new Error('Controller host already installed');
 if(!doc||!input?.clear||!input?.add||!input?.delete||!input?.has||typeof runIdentity!=='function'||typeof eligible!=='function')throw new TypeError('Missing canonical game owner');
 const launchers=['controller-settings-menu-btn','controller-settings-pause-btn'].map(id=>doc.getElementById(id));
 if(launchers.some(b=>!b))throw new Error('Both controller settings launchers are required');
 const priorClear=Object.getOwnPropertyDescriptor(input,'clear'),rawClear=input.clear.bind(input);
 const brokerInput={add:input.add.bind(input),delete:input.delete.bind(input),has:input.has.bind(input)};
 let controller,opener=null,resetting=false,disposed=false;
 // The original input object remains a Set. All intentional game clear paths
 // (pause, shops, world transitions, inventory, etc.) go through this instance
 // boundary. The broker uses raw per-key operations, avoiding recursion.
 function clearInput(){
  if(resetting)return rawClear();resetting=true;
  try{if(controller&&!controller.isSettingsOpen())controller.reset();}finally{rawClear();resetting=false;}
 }
 function onModalChange(open){
  if(open){rawClear();return;}
  rawClear();const button=opener;opener=null;
  if(button?.isConnected&&!button.disabled&&button.getClientRects().length)button.focus({preventScroll:true});
 }
 function blocked(){const el=doc.activeElement;return Boolean(el?.matches?.(EDITABLE)||el?.closest?.(EDITABLE));}
 controller=createControllerHost({storage,document:doc,input:brokerInput,mode,player,direction,context:runIdentity,eligible,split,setAttackHeldInput,queueAttack,actions,inputBlocked:blocked,legacyRouting:true,settingsFactory,onModalChange,singlePlayerSettings});
 const dialog=controller.settings.element;
 if(!dialog){controller.destroy();throw new Error('Missing controller settings dialog');}
 function open(event){
  const button=event.currentTarget,menu=button===launchers[0];
  if(disposed||controller.isSuspended()||controller.isSettingsOpen()||!(menu?mode()==='menu':mode()==='paused'))return;
  // Native dialog remains in the current fullscreen tree, without exiting
  // fullscreen or resuming the paused dungeon behind it.
  const root=doc.fullscreenElement||doc.body;
  if(dialog.parentElement!==root)root.append(dialog);
  opener=button;
  try{if(!controller.settings.show())opener=null;}catch(error){opener=null;win.console?.warn?.('[Dungeon] Controller settings unavailable',error);}
 }
 // Native keyboard interactions stay inside the dialog. The global capture
 // resume owner is separately guarded by the exact game-main transform.
 const shield=event=>{if(event.type==='keyup')controller.keyboardPort.up(event);event.stopPropagation();};
 const onFullscreen=()=>{if(controller.isSettingsOpen()&&mode()==='paused'&&!doc.fullscreenElement)controller.settings.close();};
 function destroy(){
  if(disposed)return;disposed=true;
  for(const button of launchers){button.removeEventListener('click',open);button.disabled=true;}
  dialog.removeEventListener('keydown',shield);dialog.removeEventListener('keyup',shield);
  doc.removeEventListener('fullscreenchange',onFullscreen);
  try{controller.destroy();}finally{
   if(input.clear===clearInput){if(priorClear)Object.defineProperty(input,'clear',priorClear);else delete input.clear;}
  }
 }
 const api=Object.freeze({...controller,destroy});
 try{
  Object.defineProperty(input,'clear',{configurable:true,writable:true,value:clearInput});
  dialog.addEventListener('keydown',shield);dialog.addEventListener('keyup',shield);
  doc.addEventListener('fullscreenchange',onFullscreen);
  for(const button of launchers)button.addEventListener('click',open);
  Object.defineProperty(win,'CCGDungeonControllerHost',{value:api,writable:false,configurable:false});
  for(const button of launchers){button.disabled=false;if(singlePlayerSettings)button.textContent="Controls & Keymap";}
 }catch(error){destroy();throw error;}
 return api;
}
