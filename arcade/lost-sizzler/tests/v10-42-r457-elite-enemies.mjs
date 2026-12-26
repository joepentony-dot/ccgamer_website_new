import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const src=fs.readFileSync(new URL('../js/game-render.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('const r322EnemyPalettes='),src.indexOf('const r322EnemyCells='));
const cell=vm.runInNewContext(code+'\nr322EnemyCell');
const signatures=new Set();let count=0;
for(const kind of ['sigilWarden','floorGuardian','eliteChampion']){for(let row=0;row<8;row++)for(const state of ['idle','move','attack','hurt','death'])for(let frame=0;frame<4;frame++){const c=cell(kind,row,state,frame);assert.equal(c.pixels.length,840);assert(c.pixels.some(x=>x>0));assert(c.pixels.every(x=>x<c.colours.length));count++;}signatures.add(String(cell(kind,0,'idle',0).pixels));assert.notEqual(String(cell(kind,0,'attack',2).pixels),String(cell(kind,0,'idle',0).pixels));}assert.equal(signatures.size,3);console.log(`${count} elite sprite cells qualified`);
