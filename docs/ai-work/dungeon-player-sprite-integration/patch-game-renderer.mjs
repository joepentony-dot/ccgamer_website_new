// Exact-source preparation patch only. Do not automatically run on production.
// Fresh successor integration must re-check changes against newly merged main.
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
const KNOWN_RENDERER="7a375274add040167b01c7275d67297fd8bff25f";
export function blobSha(source){const b=Buffer.from(source);return createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex")}
const onlyOnce=(s,old,next)=>{if(s.split(old).length!==2)throw new Error("Expected unique exact renderer anchor: "+old.slice(0,100));return s.replace(old,next)};
export function patchGameRenderer(source){
  if(blobSha(source)!==KNOWN_RENDERER)throw new Error("Renderer is not the reviewed preparation baseline; reconcile manually against fresh main, do not apply blindly");
  let result=source;
  const branch='  const replacement=lostSizzlerPixelAssets.playerReplacement,punyReady=';
  result=onlyOnce(result,branch,`  // Whole-actor artwork: one prepared, bounded-cache sprite draw. Preserve
  // an explicitly owner-selected legacy sheet and other arcade game modes.
  const playerArt=window.CCGDungeonPlayerFrameArt,customSheet=Boolean(window.CCG_ASSET_OVERRIDES?.images?.visuals?.playerSheet);
  const specialPlayerMode=String(window.CCGLostSizzlerSpecialModes?.active?.type||document.body?.dataset?.specialMode||"");
  const weaponVisual=r286WeaponPresentation(p,now);
  const prepared=(!customSheet&&!specialPlayerMode)?playerArt?.draw?.(ctx,p,{cx,cy,tile:C.tile,pose,visual:weaponVisual,now,still}):null;
  if(prepared){
    if(pose.state==="melee")r291DrawAuthoredMeleeSweep(p,cx,cy,now,still);
    if(pose.state==="fire"&&prepared.muzzle&&weaponVisual.firing){
      ctx.save();try{
        ctx.translate(prepared.muzzle.x,prepared.muzzle.y);ctx.rotate(prepared.muzzle.angle);ctx.scale(C.tile/42,C.tile/42);
        r291MuzzleFx(-1,weaponVisual,still);
      }finally{ctx.restore()}
    }
  }else{
    // Legacy path only if new art is unavailable, explicit replacement sheet
    // is selected, or another arcade mode is active. No overlay on new art.
    playerArt?.forget?.(p);
`+branch);
  const ending='  r286DrawCarriedTorch(p,cx,cy,d,now,still);\n  if(hurt)';
  result=onlyOnce(result,ending,'  r286DrawCarriedTorch(p,cx,cy,d,now,still);\n  }\n  if(pose.state==="hurt")');
  const light='const pose=r286PlayerPresentationPose(focus,moving,now,!animateFx),origin=r291CarriedTorchOrigin(';
  result=onlyOnce(result,light,'const pose=r286PlayerPresentationPose(focus,moving,now,!animateFx),origin=window.CCGDungeonPlayerFrameArt?.lastTorchOrigin?.(focus,now,C.tile)||r291CarriedTorchOrigin(');
  return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const input=process.argv[2],output=process.argv[3];
  if(!input||!output||input===output)throw new Error("Pass reviewed game-render.js and a distinct scratch output path");
  const source=readFileSync(input,"utf8");
  writeFileSync(output,patchGameRenderer(source));console.log("Prepared isolated patch from "+blobSha(source));
}
