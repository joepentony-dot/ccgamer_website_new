import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'about.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'resources/css/about.css'), 'utf8');
const main = html.match(/<main\b[\s\S]*?<\/main>/)?.[0];
const images = [...main.matchAll(/<img\b[^>]*>/g)].map(([tag]) =>
    Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([,k,v])=>[k,v])));
const originals = [
    'JOE_MICHELLE.jpg', 'JOEJONATHAN2.jpg', 'JOEJONATHAN3.jpg', 'JOEJONATHAN4.jpg',
    'JOEJONATHAN5.jpg', 'ROOM.png', 'JOE_DAD.jpg', 'JOE_JOHNROMERO.webp',
    'JOE_OLIVER_TWINS.webp', 'JOE_MARTYN.webp', 'JOE_WARRENDAVIES.webp',
    'JOE_YELLOWBELLY.webp', 'JOE_DAN_WOOD.webp', 'JOE_DOMINIK_DIAMOND.webp',
    'JOE_EUGENE_JARVIS_PAUL_DRURY.webp', 'JOE_JIMBAGLEY.webp'
];

function dimensions(buffer) {
    if (buffer.toString('ascii',0,4)==='RIFF' && buffer.toString('ascii',8,12)==='WEBP') {
        for(let pos=12;pos+8<=buffer.length;) {
            const kind=buffer.toString('ascii',pos,pos+4), size=buffer.readUInt32LE(pos+4), start=pos+8;
            if(kind==='VP8X') return [1+buffer.readUIntLE(start+4,3),1+buffer.readUIntLE(start+7,3)];
            if(kind==='VP8 ') return [buffer.readUInt16LE(start+6)&0x3fff,buffer.readUInt16LE(start+8)&0x3fff];
            if(kind==='VP8L') {
                const packed=buffer.readUInt32LE(start+1);
                return [1+(packed&0x3fff),1+((packed>>>14)&0x3fff)];
            }
            pos=start+size+(size%2);
        }
    }
    if(buffer[0]===0xff && buffer[1]===0xd8) {
        for(let pos=2;pos+4<buffer.length;) {
            if(buffer[pos++]!==0xff) throw Error('Invalid JPEG marker');
            while(buffer[pos]===0xff) pos++;
            const marker=buffer[pos++], size=buffer.readUInt16BE(pos);
            if([0xc0,0xc1,0xc2,0xc3].includes(marker)) return [buffer.readUInt16BE(pos+5),buffer.readUInt16BE(pos+3)];
            pos+=size;
        }
    }
    if(buffer.toString('ascii',1,4)==='PNG')return [buffer.readUInt32BE(16),buffer.readUInt32BE(20)];
    throw Error('Unsupported image format');
}

test('portrait is the only eager main photo and all image dimensions match actual bytes',()=>{
    assert.equal(images.length,17);
    assert.equal(images[0].src,'resources/images/aboutme/JOE_PROFILE_2026.webp');
    assert.equal(images[0].loading,'eager');
    assert.equal(images[0].fetchpriority,'high');
    for(const [i,img] of images.entries()) {
        assert.ok(img.alt && img.alt.length>10);
        assert.equal(img.decoding,'async');
        if(i>0) assert.equal(img.loading,'lazy');
        const buffer=fs.readFileSync(path.join(root,img.src));
        assert.deepEqual([Number(img.width),Number(img.height)],dimensions(buffer),img.src);
        assert.ok(buffer.length<250*1024,img.src+' exceeds photo budget');
    }
});

test('every archival photograph remains available through a safe original link',()=>{
    for(const file of originals) {
        const rel='resources/images/aboutme/'+file;
        assert.ok(fs.existsSync(path.join(root,rel)),rel);
        assert.ok(main.includes('href="'+rel+'" target="_blank" rel="noopener noreferrer"'),rel);
    }
    assert.match(main,/AI-assisted restoration of the studio photo/);
    assert.match(main,/ROOM_ENHANCED_2026\.webp/);
});

test('navigation sections, audio, responsive containment, and current metadata remain present',()=>{
    for(const id of ['my-story','jonathan','studio','legends','community']) {
        assert.ok(main.includes('href="#'+id+'"') && main.includes('id="'+id+'"'));
    }
    assert.match(main,/<audio[^>]*controls preload="none"/);
    assert.match(main,/master-of-magic\.mp3/);
    assert.match(css,/object-fit:\s*contain/);
    assert.match(css,/\.about-photo--shadow/);
    assert.match(css,/@media \(max-width: 720px\)/);
    assert.match(html,/<link rel="canonical" href="https:\/\/www\.cheekycommodoregamer\.co\.uk\/about\.html">/);
    assert.match(html,/data-ccg-sitewide-schema="about-html"/);
    assert.match(html,/about\.css\?v=20261221-profile/);
});

test('social sharing titles match the page title',()=>{
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(title);
    assert.equal(html.match(/<meta property="og:title" content="([^"]+)"/)?.[1],title);
    assert.equal(html.match(/<meta name="twitter:title" content="([^"]+)"/)?.[1],title);
});
