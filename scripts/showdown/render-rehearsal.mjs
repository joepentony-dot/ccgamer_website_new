// Original fictional names; no game assets, footage, music, uploads or actual votes.
import {renderFixturePack} from '../media-production/fixture-renderer.mjs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {rm} from 'node:fs/promises';
export function showdownFixture(){
 return {fixture:true,publishEnabled:false,brand:'CCG RETRO GAMING SHOWDOWN',audio:'none',
 scenes:[{id:'intro',heading:'ARCADE SHOWDOWN',line1:'Neon Courier vs Solar Racers',line2:'Two fictional contenders',accent:'cyan'},
 {id:'A',heading:'A - NEON COURIER',line1:'Original design placeholder',line2:'No actual gameplay footage',accent:'cyan'},
 {id:'B',heading:'B - SOLAR RACERS',line1:'Original design placeholder',line2:'No actual gameplay footage',accent:'amber'},
 {id:'vote',heading:'YOUR CHOICE - A OR B',line1:'48 hour demo voting window',line2:'No votes collected',accent:'cyan'}],
 variants:[{format:'shorts',width:1080,height:1920,durationMs:30000,segments:[['intro',0,2000],['A',2000,14000],['B',14000,26000],['vote',26000,30000]]},
 {format:'landscape',width:1920,height:1080,durationMs:42000,segments:[['intro',0,4000],['A',4000,20000],['B',20000,36000],['vote',36000,42000]]}],
 thumbnail:{heading:'WHICH GAME WINS?',line1:'A - Neon Courier',line2:'B - Solar Racers',accent:'amber'}};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=await renderFixturePack(showdownFixture());
 try{console.log(JSON.stringify(result,null,2));}
 finally{if(!process.argv.includes('--keep-local'))await rm(result.directory,{recursive:true,force:true});}
}
