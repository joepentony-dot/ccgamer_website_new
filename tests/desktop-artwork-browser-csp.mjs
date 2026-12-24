// Browser fixtures use the checked-in hosting policy unchanged. No relaxation
// (and no claim that a local fixture establishes the deployed host's policy).
import assert from 'node:assert/strict';
import fs from 'node:fs';
const headers=fs.readFileSync('_headers','utf8');
const policies=[...headers.matchAll(/^\s+Content-Security-Policy:\s*(.+)$/gm)];
assert.equal(policies.length,1,'Reconcile changed hosting CSP before qualification');
const emulator=headers.match(/^\/emulator\/c64\/\*\r?\n((?:[ \t]+[^\r\n]+\r?\n?)+)/m)?.[1];
assert.ok(emulator,'Missing scoped emulator headers');
const scoped=Object.fromEntries(emulator.trim().split(/\r?\n/).map(line=>{
  const index=line.indexOf(':');
  assert.ok(index>0);
  return [line.slice(0,index).trim().toLowerCase(),line.slice(index+1).trim()];
}));
export const documentHeaders=Object.freeze({
  'content-security-policy':policies[0][1],
  ...scoped,
});
export async function observeCsp(page){
  await page.addInitScript(()=>{
    window.fixtureCspViolations=[];
    document.addEventListener('securitypolicyviolation',event=>{
      window.fixtureCspViolations.push({directive:event.violatedDirective,blocked:event.blockedURI});
    });
  });
}
export async function requireNoCspViolations(page){
  assert.deepEqual(await page.evaluate(()=>window.fixtureCspViolations),[],'Browser CSP violation');
}
