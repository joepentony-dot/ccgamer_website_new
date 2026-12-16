// Evidence-only joystick policy for the exact original Gauntlet code.
// Never import in the browser or write cartridge RAM. No level skip keys.
// Archived frame1050, one-player-first-failure, original SHA-pinned CRT.
// $20 selects spear sprite 2 (right-moving) or 3 (left-moving).
// The original routine at $6373 chooses $ce (high) or $e0 (low) sprite Y.
// C64 instructions: joystick UP jumps, DOWN ducks.
const signature=Uint8Array.from('ad1bd42904d008a9ce8d07d04c9e63a9e08d07d04c9e63ad1bd42908d008a9ce8d05d04c9e63a9e08d05d0'.match(/../g),b=>parseInt(b,16));
export function gauntletInput({ram,regs,screenBase,lead=80}={}){
 if(!(ram instanceof Uint8Array)||ram.length!==65536||!regs||screenBase!==0x400||regs[0x11]!==27||regs[0x16]!==216||regs[0x18]!==30||ram[8]!==1||ram[2]>4||!Number.isInteger(lead)||lead<16||lead>160)return 0;
 if(!signature.every((b,i)=>ram[0x6373+i]===b))return 0;
 const direction=ram[0x20];
 if(direction!==1&&direction!==2)return 0;
 const spear=direction===1?2:3;
 if((regs[0x15]&(1<<spear))===0)return 0;
 const x=i=>regs[2*i]+((regs[0x10]&(1<<i))?256:0);
 const distance=direction===1?(x(0)-x(spear)+512)%512:(x(spear)-x(0)+512)%512;
 if(distance>lead)return 0;
 const height=regs[2*spear+1];
 return height===0xce?2:height===0xe0?1:0;
}
