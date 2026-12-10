/* Detached DC-PAD capture transaction. No DOM, game actions or save ownership. */
const reserved=new Set([12,13,14,15]);
const pressed=b=>Boolean(b&&(b.pressed||Number(b.value)>.55));
const neutral=p=>!Array.from(p.buttons||[]).some(pressed)&&Array.from(p.axes||[]).every(a=>Number.isFinite(a)&&Math.abs(a)<.28);
const identity=p=>p&&p.connected!==false?JSON.stringify([p.index,String(p.id||''),String(p.mapping||''),p.buttons?.length,p.axes?.length]):null;
export function createCapture(profiles){
  let session=null;
  function status(){return session?{phase:session.phase,action:session.action,button:session.button??null,conflict:session.conflict??null,reason:session.reason??null}: {phase:'idle'};}
  function begin(slot,pad,action){
    const bindings=profiles.get(slot,pad),id=identity(pad);
    if(!id||!bindings||!Object.hasOwn(bindings,action))return false;
    session={slot,id,action,base:bindings,phase:'release'};return true;
  }
  function same(pad){return session&&identity(pad)===session.id;}
  function fail(reason){session.phase='cancelled';session.reason=reason;return status();}
  function poll(pad){
    if(!session||!['release','capture','retry-release'].includes(session.phase))return status();
    if(!same(pad))return fail('device-changed');
    if(session.phase!=='capture'){
      if(neutral(pad)){session.phase='capture';session.reason=null;}return status();
    }
    const down=Array.from(pad.buttons||[],(b,i)=>pressed(b)?i:-1).filter(i=>i>=0);
    if(!down.length)return status();
    if(down.length!==1||reserved.has(down[0])||!Array.from(pad.axes||[]).every(a=>Number.isFinite(a)&&Math.abs(a)<.28)){
      session.phase='retry-release';session.reason='choose-one-action-button';return status();
    }
    session.button=down[0];session.conflict=Object.keys(session.base).find(a=>a!==session.action&&session.base[a]===session.button)??null;
    session.phase=session.conflict?'conflict':'review';return status();
  }
  function unassign(){if(!session||!['release','capture','retry-release','review','conflict'].includes(session.phase))return false;session.button=null;session.conflict=null;session.phase='review';return true;}
  function acceptSwap(){if(session?.phase!=='conflict')return false;session.phase='review';return true;}
  function apply(pad){
    if(session?.phase!=='review')return{ok:false,reason:'not-reviewed'};
    if(!same(pad)){fail('device-changed');return{ok:false,reason:'device-changed'};}
    if(!neutral(pad))return{ok:false,reason:'release-controls'};
    const live=profiles.get(session.slot,pad);
    if(!live||Object.keys(session.base).some(a=>live[a]!==session.base[a])){fail('profile-changed');return{ok:false,reason:'profile-changed'};}
    const next={...session.base,[session.action]:session.button};
    if(session.conflict)next[session.conflict]=session.base[session.action];
    const result=profiles.set(session.slot,pad,next);
    if(result.ok){session.phase='applied';session.reason=result.reason;}
    return result;
  }
  function cancel(){if(session){session.phase='cancelled';session.reason='user-cancelled';}return status();}
  return Object.freeze({begin,poll,unassign,acceptSwap,apply,cancel,status});
}
