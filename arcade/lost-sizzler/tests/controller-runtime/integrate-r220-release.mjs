/* R220 ordered startup and release identity. Exact-source-only transforms.
 * The actual repository candidate must use these together with R49/R95,
 * game-main/R30/gameplay and the generated classic bundle. No Git writes. */
import {createHash} from 'node:crypto';
export const bootstrapBlob='6315e7d59b03698b321ab738d4b043823317c3a5';
export const versionBlob='433a3c8d766e77585dd624fd0f502d5b4b1bcc1b';
export const oldBuild='V10.42 r219',newBuild='V10.42 r220',oldCache='20261209r219',newCache='20261209r220';
export function requireBlob(source,expected){const bytes=Buffer.from(source);const got=createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');if(got!==expected)throw new Error('Source drift: '+got);}
function once(source,anchor,replacement){if(source.split(anchor).length!==2)throw new Error('Anchor drift: '+anchor);return source.replace(anchor,replacement);}
export const finalOwnerCheck=`      const controllerHost=window.CCGDungeonControllerHost,controllerPoller=window.CCGLostSizzlerV141R49GamepadInput;
      if(typeof controllerHost?.frame!=="function"||typeof controllerHost.isSuspended!=="function"||typeof controllerPoller?.processSnapshot!=="function"||controllerPoller.state?.r220SharedHost!==true||!(controllerPoller.state?.raf>0))throw new Error("R220 controller input owner did not initialise");`;
export function transformBootstrap(source){requireBlob(source,bootstrapBlob);
 source=once(source,`const BUILD="${oldBuild}";`,`const BUILD="${newBuild}";`);
 source=once(source,`const CACHE="${oldCache}";`,`const CACHE="${newCache}";`);
 const last='    ["v10-42-bug-reporter.js","CCGLostSizzlerBugReporter"]';
 source=once(source,last,last+',\n    ["v10-42-r220-controller-install.js","CCGDungeonControllerHost"],\n    ["v10-41-r49-gamepad-input-polish.js","CCGLostSizzlerV141R49GamepadInput"]');
 return once(source,'      observeControllerSeal();','      observeControllerSeal();\n'+finalOwnerCheck);
}
export function stampEntry(source){
 // Called only on a successful exact-blob transformEntry. Preserve all R219
 // historical change notes while adding a single factual R220 change line.
 source=once(source,'Latest Build Changes · V10.42 R219','Latest Build Changes · V10.42 R220');
 source=once(source,'ACTIVE BUILD: V10.42 R219','ACTIVE BUILD: V10.42 R220');
 const old='<li>R219 expands inventory to five starting and eight maximum slots, reduces ordinary potion availability, and equips chest gear into empty matching equipment positions.</li>';
 source=once(source,old,'<li>R220 adds configurable controller controls, saved button assignments, adjustable analogue deadzone and shared keyboard, touch and controller input ownership.</li>\n              '+old);
 if(!source.includes(oldBuild)||!source.includes(oldCache))throw new Error('Missing predecessor identity');
 return source.replaceAll(oldBuild,newBuild).replaceAll(oldCache,newCache);
}
export function transformVersion(source){requireBlob(source,versionBlob);const prior=JSON.parse(source);if(prior.build!==oldBuild||prior.cacheToken!==oldCache||prior.releaseVersion!=='V10.42')throw Error('Version contract changed');
 return once(once(source,`"build": "${oldBuild}"`,`"build": "${newBuild}"`),`"cacheToken": "${oldCache}"`,`"cacheToken": "${newCache}"`);
}
