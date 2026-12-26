// The start cap is a definitive refusal, not a receipt or a network failure.
export function readArenaRateLimit(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==3||
  value.status!=='rate-limited'||value.publicRankingUpdated!==false||
  !Number.isSafeInteger(value.retryAfterSeconds)||value.retryAfterSeconds<1||value.retryAfterSeconds>3600)return null;
 return Object.freeze({status:'rate-limited',retryAfterSeconds:value.retryAfterSeconds,publicRankingUpdated:false});
}
export function arenaRateLimitMessage(seconds){
 if(!Number.isSafeInteger(seconds)||seconds<1||seconds>3600)return null;
 return 'RANKED LIMIT REACHED · TRY AGAIN IN ABOUT '+Math.ceil(seconds/60)+' MIN';
}
