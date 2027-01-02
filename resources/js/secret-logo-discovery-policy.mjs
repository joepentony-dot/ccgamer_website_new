// Local discovery presentation policy only. No account award or persistence writes.
export function secretLogoOpportunity({visits,discovered,lastShownAt,now,random,reducedMotion=false}){
 if(discovered||reducedMotion||!Number.isSafeInteger(visits)||visits<3)return false;
 if(!Number.isFinite(now)||!Number.isFinite(lastShownAt)||lastShownAt<0||now-lastShownAt<86400000)return false;
 return Number.isFinite(random)&&random>=0&&random<0.15;
}
export function secretLogoDiscoveryAllowed({visible,explicitActivation,discovered}){
 return visible===true&&explicitActivation===true&&discovered===false;
}
