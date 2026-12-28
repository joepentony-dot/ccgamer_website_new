// Artwork-only observer for the original owner-authorised EasyFlash cartridge.
// No key inference, RAM writes, input injection, score access or emulator hooks.
// The program signatures are SHA-256 fingerprints, not game assets.
export const TURRICAN_ENTRY = "turrican-trilogy";
export const TURRICAN_SHA = "b5f78050c95a74ca03c4727ecfffa772a21e35568139fe166cc247aae74c1636";
export const TURRICAN_SLUGS = Object.freeze({1:"turrican",2:"turrican-2-the-final-fight"});
const states = [
  {value:"menu",bank:2,base:0x6400,windows:[[0x6580,"523b8e322eabd8b4e5febe9151aa4e92f94546894057159cf1b9c8461773a065"],[0xc000,"cf10c87812885108fb442aa6873005e1272ad9bd542924fe60df7d4c2d7f79fb"]]},
  {value:1,bank:46,base:0x400,windows:[[0x400,"99147818ef754d50b283087cdaf6acb6edbd4589c1e6a0b6e3362b23978c70e8"],[0x900,"333c783dafaa8b5ba91c3a4b8a607a9c02837a846281674f33ebd81d2911eb8a"]]},
  {value:2,bank:52,base:0x400,windows:[[0x450,"c27afd95f9a260c35ab5340609fff7c2cf0c8ce9394010e8fa8f6f311f4f04b8"],[0x8300,"251f2fa6342c90d986a2d26740f9b5d2a59a566f5235b454d6c58b5e3e5a9663"]]},
  {value:3,bank:18,base:0x400,windows:[[0x400,"9db0b67f2eff75e00fdd339647712dd7dfbb37b6f67e4b783b7340f3ec36012f"],[0x1200,"104c7a892f06e1a9708964b0e84502dfeda0faf7a4b7775565f77e2b428e9848"]]},
];
export function isTurricanEntry(entry) {
  return entry?.id === TURRICAN_ENTRY && entry.approved === true &&
    entry.format === "crt" && entry.sha256 === TURRICAN_SHA;
}
function screenBase(machine){
  return (machine.cia2.vicBank+((machine.vic2.regs[0x18]>>>4)&15)*1024)&65535;
}
export function isPossibleCompilationMenu(machine){
  const c=machine?.mem?.cartridge;
  return c?.bank===2 && c.mode==="none" && c.control===4 &&
    machine?.cia2 && machine?.vic2 && screenBase(machine)===0x6400;
}
export async function identifyTurricanSelection(machine, digest){
  const c=machine?.mem?.cartridge, ram=machine?.mem?.ram;
  if (!c || c.mode!=="none" || c.control!==4 || !(ram instanceof Uint8Array) ||
      ram.length!==65536 || !machine?.cia2 || !machine?.vic2) return null;
  const state=states.find(s=>s.bank===c.bank && s.base===screenBase(machine));
  if (!state) return null;
  // Snapshot the two windows synchronously before awaiting either hash.
  const snapshots=state.windows.map(([address,hash])=>({bytes:ram.slice(address,address+32),hash}));
  const matches=await Promise.all(snapshots.map(async s=>await digest(s.bytes)===s.hash));
  return matches.every(Boolean) && machine.mem.cartridge===c && c.mode==="none" &&
    c.control===4 && c.bank===state.bank && screenBase(machine)===state.base ? state.value : null;
}
// The latch is armed only by the actual menu, then a verified trainer. Gameplay
// changes banks and overwrites trainer RAM; the selected programme remains the
// same until the compilation menu returns or the owning media session ends.
// A cart replacement, unknown initial state or third choice never gains art.
export function createTurricanSelectionTracker(machine){
  const cartridge=machine?.mem?.cartridge;
  let armed=false, slot=null, epoch=0, disposed=false;
  return {
    get slot(){return slot;},
    get epoch(){return epoch;},
    get current(){return !disposed && Boolean(cartridge) && machine?.mem?.cartridge===cartridge;},
    async sample(digest){
      if(!this.current){this.dispose();return null;}
      const before=epoch;
      const possibleMenu=isPossibleCompilationMenu(machine);
      if(possibleMenu && slot!==null){slot=null;armed=false;epoch++;}
      const state=await identifyTurricanSelection(machine,digest);
      if(!this.current || (before!==epoch && !possibleMenu)) return null;
      if(state==="menu"){
        armed=true;
        if(slot!==null){slot=null;epoch++;}
      }else if(armed && [1,2,3].includes(state)){
        const next=state===3?null:state;
        // The selected programme can only change by returning to the menu.
        // Unexpected trainer evidence invalidates any previous title.
        if(slot!==null && slot!==next){slot=null;armed=false;epoch++;}
        else if(next!==slot){slot=next;epoch++;}
        if(state===3)armed=false;
      }
      return slot;
    },
    dispose(){disposed=true;armed=false;slot=null;epoch++;}
  };
}
