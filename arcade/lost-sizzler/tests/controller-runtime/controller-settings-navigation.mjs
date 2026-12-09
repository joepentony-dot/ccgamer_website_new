/* Consume the host's existing snapshot; never start a second poller.
 * Fixed menu controls are deliberately independent of gameplay remapping.
 * Activate on release, not press: saving a binding requires neutral input.
 */
import {standardNeutral} from './input-ownership.mjs';
import {padIdentity} from './controller-slots.mjs';
export function createSettingsNavigation(){
  let contextKey=null,armed=false,pending=null,lastDirection=null;
  function reset(){contextKey=null;armed=false;pending=null;lastDirection=null;}
  function sample(pad,{context='',enabled=true}={}){
    const id=padIdentity(pad);
    if(!enabled||!id||pad.mapping!=='standard'||!pad.connected||pad.axes?.length<2||!pad.buttons?.length||!Array.from(pad.axes).every(v=>Number.isFinite(v)&&Math.abs(v)<=1)||!Array.from(pad.buttons).every(b=>b&&typeof b.pressed==='boolean'&&Number.isFinite(b.value)&&b.value>=0&&b.value<=1)){reset();return null;}
    const key=JSON.stringify([id,context]);
    if(key!==contextKey){reset();contextKey=key;}
    if(!armed){if(standardNeutral(pad))armed=true;return null;}
    const pressed=i=>!!pad.buttons[i]&&(pad.buttons[i].pressed||pad.buttons[i].value>.55);
    const buttons=Array.from(pad.buttons,(b,i)=>pressed(i)?i:-1).filter(i=>i>=0);
    const x=(pressed(14)||pressed(15))?Number(pressed(15))-Number(pressed(14)):Math.abs(pad.axes[0])>=.6?Math.sign(pad.axes[0]):0;
    const y=(pressed(12)||pressed(13))?Number(pressed(13))-Number(pressed(12)):Math.abs(pad.axes[1])>=.6?Math.sign(pad.axes[1]):0;
    if(pending){
      const b=pending==='confirm'?0:1;
      if(standardNeutral(pad)){const action=pending;pending=null;return action;}
      if(buttons.some(i=>i!==b)||!pressed(b)||!Array.from(pad.axes).every(v=>Math.abs(v)<.20)){pending=null;armed=false;}
      return null;
    }
    if(buttons.length===1&&(buttons[0]===0||buttons[0]===1)&&Array.from(pad.axes).every(v=>Math.abs(v)<.20)){pending=buttons[0]===0?'confirm':'back';lastDirection=null;return null;}
    if(buttons.some(i=>i<12||i>15)||(x&&y)){armed=false;lastDirection=null;return null;}
    const direction=y<0?'up':y>0?'down':x<0?'left':x>0?'right':null;
    if(direction===lastDirection)return null;
    lastDirection=direction;return direction;
  }
  return Object.freeze({sample,reset});
}
