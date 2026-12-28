// The captured genuine gameplay viewport is x39..342, y104..231; the
// white player droid is centred at (191,168). Enemy droids use black
// pixels in that viewport. Group nearby dark pixels and aim using the
// normal eight-way port-2 joystick. This is a search heuristic, not a
// claim that a particular route has already scored.
function aim(m){
 const pixels=m.vic2.frameBuffer;
 if(!pixels||pixels.length!==384*272*4)return null;
 let best=null;
 for(let y=112;y<225;y+=4)for(let x=48;x<336;x+=4){
  const dx=x-191,dy=y-168,dist=Math.hypot(dx,dy);
  if(dist<14||dist>151)continue;
  let count=0;
  for(let oy=-5;oy<=5;oy++)for(let ox=-5;ox<=5;ox++){
   const i=((y+oy)*384+x+ox)*4;
   if(pixels[i]===0&&pixels[i+1]===0&&pixels[i+2]===0)count++;
  }
  if(count<10)continue;
  const weight=dist-Math.min(count,50)*0.28;
  if(!best||weight<best.weight)best={dx,dy,dist,weight};
 }
 return best;
}
function direction(dx,dy){
 let mask=0;
 if(Math.abs(dx)>=Math.abs(dy)*0.42&&dx!==0)mask|=dx>0?8:4;
 if(Math.abs(dy)>=Math.abs(dx)*0.42&&dy!==0)mask|=dy>0?2:1;
 return mask;
}
const tactics=[
 {name:"early-diagonal-fire",start:1280,approach:65,cycle:26,patrol:[10,2,8,1,4,5,9,6]},
 {name:"close-aimed-pulses",start:1320,approach:35,cycle:18,patrol:[2,10,8,9,1,5,4,6]},
 {name:"distant-aimed-fire",start:1260,approach:100,cycle:34,patrol:[8,2,4,1,10,5,9,6]},
 {name:"alternate-retreat",start:1350,approach:50,cycle:22,patrol:[10,8,2,4,1,5,9,6]}
];
function aimedInput(m,tactic,frame,mask){
  if((frame-tactic.start)%tactic.cycle===0){
   const target=aim(m);
   const phase=Math.floor((frame-tactic.start)/tactic.cycle);
   if(target){
    const toward=direction(target.dx,target.dy);
    if(target.dist<22&&phase%3===0)mask=direction(-target.dx,-target.dy);
    else if(target.dist>tactic.approach&&phase%3===0)mask=toward;
    else mask=toward|16;
   }else mask=tactic.patrol[Math.floor(phase/4)%tactic.patrol.length]|(phase%4===3?16:0);
  }else if((frame-tactic.start)%tactic.cycle===tactic.cycle-2)mask=0;
 return mask;
}
export {aim,direction,tactics,aimedInput};
