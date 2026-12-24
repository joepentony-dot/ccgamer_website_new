import {readFileSync, writeFileSync, realpathSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {C64Machine} from '../js/ccg-c64/core/machine.js';
import {CANVAS_W,CANVAS_H} from '../js/ccg-c64/core/vic2.js';
import {D64} from '../js/ccg-c64/core/media/d64.js';
import {KEY_MAP} from '../js/ccg-c64/core/cia.js';
const checkout=fileURLToPath(new URL('../',import.meta.url));
const root=fileURLToPath(new URL('../emulator/c64/firmware/',import.meta.url));
const dir=realpathSync(process.argv[3])+path.sep;
if(dir.startsWith(checkout))throw Error('off-checkout native evidence directory required');
const roms=Object.fromEntries(Object.entries({kernal:"kernal-901227-03.bin",basic:"basic-901226-01.bin",charRom:"chargen-901225-01.bin"}).map(([k,f])=>[k,new Uint8Array(readFileSync(root+f))]));
const hashes={'bcs-quest-for-tires':'c3e16e34157e2f3cf5e8eedf86e98a118aae272385ca84fc986c1c666c8ea40e','wonder-boy':'d2e14f702f18a86e127a4b9b4c51adaf4f55a16d5702e1791ba458ace556f7b7','master-of-magic':'7d4fb707a47ea2716018b1ff8658cfded6beeb75388e2fc877da44dd560f5838'};
const slug=process.argv[2];const crt=slug!=='master-of-magic';
const data=new Uint8Array(readFileSync(dir+slug+(crt?'.crt':'.d64')));const sha=b=>createHash('sha256').update(b).digest('hex');
if(sha(data)!==hashes[slug])throw Error('wrong media');
const m=new C64Machine();m.loadROMs(roms);
const run=n=>{for(let i=0;i<n;i++)if(!m.runFrame())throw Error('machine stop')};
if(crt)m.loadCartridge(data);else {m.setD64(new D64(data));m.setTrueDrive(false);run(180);let command='LOAD"*",8,1\r';while(command.length){const n=m.bufferKeyboardText(command);command=command.slice(n);run(10);}run(180);m.injectRun();}
const evidence=[];function capture(label){const frame=m.vic2.frameBuffer;writeFileSync(dir+slug+'-'+label+'.rgba',frame,{flag:'wx'});evidence.push({label,sha256:sha(frame),pc:m.cpu.pc,dimensions:[CANVAS_W,CANVAS_H]});}
run(250);capture('250');run(300);capture('550');run(450);capture('1000');run(500);capture('1500');
if(crt){m.joyPort2=0xef;run(12);m.joyPort2=255;run(160);capture('fire');}
function press(key){const [col,row]=KEY_MAP[key];m.cia1.setKey(col,row,true);run(20);m.cia1.setKey(col,row,false);run(150);}
if(slug==='master-of-magic'){press('Space');capture('space');run(450);capture('space-wait');press('Space');capture('space2');run(450);capture('space2-wait');}
if(slug==='wonder-boy'){press('F1');capture('f1');run(250);capture('f1-wait');}
writeFileSync(dir+slug+'-evidence.json',JSON.stringify({slug,mediaSHA256:sha(data),evidence},null,2),{flag:'wx'});console.log(slug,evidence);
