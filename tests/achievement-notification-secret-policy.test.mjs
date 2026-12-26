import test from "node:test";
import assert from "node:assert/strict";
import {secretLogoOpportunity,secretLogoDiscoveryAllowed} from "../resources/js/secret-logo-discovery-policy.mjs";
const base={visits:3,discovered:false,lastShownAt:0,now:86400000,random:0.1};
test("repeat visits and chance threshold",()=>{assert.equal(secretLogoOpportunity(base),true);assert.equal(secretLogoOpportunity({...base,visits:2}),false);assert.equal(secretLogoOpportunity({...base,random:0.15}),false);});
test("cooldown and discovered state suppress appearance",()=>{assert.equal(secretLogoOpportunity({...base,lastShownAt:1}),false);assert.equal(secretLogoOpportunity({...base,discovered:true}),false);});
test("reduced motion suppresses animated opportunity",()=>assert.equal(secretLogoOpportunity({...base,reducedMotion:true}),false));
test("invalid timing and randomness fail closed",()=>{for(const v of [NaN,Infinity,-1])assert.equal(secretLogoOpportunity({...base,random:v}),false);assert.equal(secretLogoOpportunity({...base,now:NaN}),false);});
test("only explicit activation during visible undiscovered state qualifies",()=>{const a={visible:true,explicitActivation:true,discovered:false};assert.equal(secretLogoDiscoveryAllowed(a),true);for(const k of ["visible","explicitActivation"])assert.equal(secretLogoDiscoveryAllowed({...a,[k]:false}),false);assert.equal(secretLogoDiscoveryAllowed({...a,discovered:true}),false);});
