import {readFileSync,writeFileSync} from "node:fs";
const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
const art=read("player-frame-art.mjs").replace(/^export /gm,"");
const runtime=read("player-frame-runtime.mjs").replace(/^import .*?;\s*$/m,"").replace(/^export /gm,"");
const text='/* Dungeon Carnage original whole-actor sprite bundle — generated from checkpoint modules. */\n(()=>{\n"use strict";\nif(window.CCGDungeonPlayerFrameArt)return;\n'+art+"\n"+runtime+'\nwindow.CCGDungeonPlayerFrameArt=createPlayerFrameRuntime();\n})();\n';
writeFileSync(new URL("player-frame-runtime.bundle.js",import.meta.url),text);
