/** Exact-media transport contracts. Registration never enables public submission. */
export const ARENA_SCORE_PROFILES=Object.freeze({
 "c64-crossfire-sierra-online":Object.freeze({gameKey:"c64-crossfire-sierra-online",catalogId:"owner-crt-more-crossfiresierraonline-0c60e852f438",mediaSha256:"0c60e852f438ab9b6b325a1ecedb69ae1bbff9d1519584e52d6bb31df26c14ab",mediaBytes:65728,finalKind:"sierra-crt-local-final-candidate",minScore:0,maxScore:999999,maxFrames:120}),
 "c64-dropzone":Object.freeze({gameKey:"c64-dropzone",catalogId:"owner-crt-more-dropzone",mediaSha256:"0bed973b322510b8a8b717fc7305ec54246dc3b00c0aa0f701702864c92253c7",mediaBytes:82144,finalKind:"dropzone-crt-local-final-candidate",minScore:1,maxScore:9999999,maxFrames:100}),
 "c64-paradroid":Object.freeze({gameKey:"c64-paradroid",catalogId:"owner-crt-more-paradroid",mediaSha256:"996dce6db737481d2df473cc61247499cb19ce1c33597f4a01e3cf75314a18d8",mediaBytes:65728,finalKind:"paradroid-crt-local-final-candidate",minScore:1,maxScore:9999999,maxFrames:25}),
 "c64-aztec-challenge":Object.freeze({gameKey:"c64-aztec-challenge",catalogId:"owner-crt-more-aztec-challenge",mediaSha256:"5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795",mediaBytes:65728,finalKind:"aztec-crt-local-final-candidate",minScore:1,maxScore:99999999,maxFrames:25})
});
export function arenaScoreProfile(gameKey){
 return typeof gameKey==="string"&&Object.hasOwn(ARENA_SCORE_PROFILES,gameKey)?ARENA_SCORE_PROFILES[gameKey]:null;
}
export function exactArenaScoreProfile(candidate,{paradroidAdmission=false,aztecAdmission=false}={}){
 const p=arenaScoreProfile(candidate?.gameKey);
 if(!p||p.gameKey==="c64-paradroid"&&paradroidAdmission!==true||p.gameKey==="c64-aztec-challenge"&&aztecAdmission!==true)return false;
 return Object.keys(p).every(k=>candidate[k]===p[k]);
}
export function admittedArenaRunProfile(gameKey,{dropzoneAdmission=false,paradroidAdmission=false,aztecAdmission=false}={}){
 const p=arenaScoreProfile(gameKey);
 if(!p||gameKey==="c64-dropzone"&&dropzoneAdmission!==true||gameKey==="c64-paradroid"&&paradroidAdmission!==true||gameKey==="c64-aztec-challenge"&&aztecAdmission!==true)return null;
 return p;
}
