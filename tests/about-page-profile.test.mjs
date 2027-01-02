import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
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
    assert.equal(images.length,23);
    assert.equal(images[0].src,'resources/images/aboutme/JOE_PROFILE_REFINED_2026.webp');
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
        assert.ok(main.includes('href="'+rel+'" rel="noopener noreferrer"'),rel);
    }
    assert.doesNotMatch(main,/AI-assisted restoration|ROOM_ENHANCED_2026\.webp/);
    assert.match(main,/Samuel Tze Wing \(Sam\) &amp; Gizmo/);
    assert.match(main,/not to feed him after midnight/);
});

test('all ten owner-supplied photographs are displayed unaltered with safe full-size links',()=>{
    const ownerPhotos = {
        'JOE_MICHELLE_HD_2026.webp': '09ec6c1af8292c9281d4e93ccd43f8e6f0a3f7cefad55ce96c52cf414981cacf',
        'JOE_FAMILY_CHRISTMAS_2026.webp': '5da824be2a849c424a95d684416c142615ed59c9f586d2d2bc08418cc4c46e9b',
        'JONATHAN_MONO_2026.webp': 'f6c71c7faa07d5b5891cfc8dbb246b103d5cc277a50da669ae5642de42c7e5b7',
        'JOE_JONATHAN_HD_2026.webp': '6754b48c1f66f8239d89f32b3104d33848a922d639ff254341c2ab88e2f52fb0',
        'STUDIO_OVERVIEW_HD_2026.webp': '0999495ff86e58c99a280541b9079fa2841d52ced8cde864165511320cf8573e',
        'STUDIO_DESK_HD_2026.webp': '2c1b71f67421d67ef7cb21f2f5d98adc42e65f657c5e73c806c4ea38c539aaaa',
        'STUDIO_COLLECTION_HD_2026.webp': 'b0fe8a7099734501d4cccc8a0e5fe7adfde4785c7756fd0e5ef26ae83eb333ba',
        'JOE_MARTYN_HD_2026.webp': '651c62ede30584722cda27c1ab198256cf437b0c4f6ce9e7506fd633b6e3cc12',
        'JOE_YELLOWBELLY_HD_2026.webp': '368a519e9f3960a985f4ce4f3d5fc8502b4f9e188925785a0682f6fc5c838120',
        'JOE_SAM_WING_GIZMO_2026.webp': '59e1d1f4621946fabd8f14a0edbf655435a992e5cdf9dfe6e973d5b724160215'
    };
    for(const [file,sha] of Object.entries(ownerPhotos)) {
        const rel='resources/images/aboutme/'+file;
        assert.ok(main.includes('href="'+rel+'" rel="noopener noreferrer"'),rel);
        assert.ok(images.some(img=>img.src===rel && img.class.includes('about-photo--original')),rel);
        assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,rel))).digest('hex'),sha,rel);
    }
    assert.match(css,/\.about-photo--original\s*\{\s*filter:\s*none/);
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
    assert.match(html,/about\.css\?v=20261231-viewer/);
});

test('social sharing titles match the page title',()=>{
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(title);
    assert.equal(html.match(/<meta property="og:title" content="([^"]+)"/)?.[1],title);
    assert.equal(html.match(/<meta name="twitter:title" content="([^"]+)"/)?.[1],title);
});

test('all photo and archive links have same-tab fallbacks and one deferred viewer', () => {
    const photos = [...main.matchAll(/<a\b[^>]*href="resources\/images\/aboutme\/[^"]+"[^>]*>/g)];
    assert.equal(photos.length, 26);
    for (const [tag] of photos) {
        assert.match(tag, /class="about-(photo|archive)-link"/);
        assert.doesNotMatch(tag, /target=/);
    }
    assert.doesNotMatch(main, /in a new tab/);
    assert.match(html, /<script src="js\/about\.js\?v=20261231-viewer" defer>/);
    const dialog = html.match(/<dialog class="about-viewer"[\s\S]*?<\/dialog>/)?.[0];
    assert.match(dialog, /<button[^>]*autofocus[^>]*>.*Close/);
    assert.doesNotMatch(dialog, /<img[^>]+src=/);
});

test('Back closes without extra traversal, Forward restores, and explicit dismissal consumes only the photo entry', async () => {
    const { runInNewContext } = await import('node:vm');
    const events = new Map();
    const on = name => (type, handler) => events.set(name + ':' + type, handler);
    const emit = (name, event = {}) => events.get(name)(event);
    const photo = { removeAttribute(key) { delete this[key]; } };
    const button = { addEventListener: on('button') };
    const viewer = {
        addEventListener: on('viewer'),
        querySelector: selector => selector === 'img' ? photo : button,
        showModal() { this.open = true; },
        close() { this.open = false; }
    };
    let focus, y, backs = 0;
    const link = {
        href: 'resources/images/aboutme/JOE_DAD.jpg',
        addEventListener: on('link'), setAttribute() {}, closest() {},
        querySelector: () => ({ alt: 'Joe with his father' }),
        focus() { focus = this; }
    };
    const history = {
        length: 2, state: null,
        pushState(state) { this.state = state; },
        back() { backs++; this.state = null; emit('window:popstate'); }
    };
    const document = {
        querySelector: () => viewer,
        querySelectorAll: selector => selector === '[data-about-sfx]' ? [] : [link]
    };
    const window = { addEventListener: on('window'), scrollY: 420, scrollTo(opts) { y = opts.top; } };
    runInNewContext(fs.readFileSync(path.join(root, 'js/about.js'), 'utf8'), {
        history, document, window, requestAnimationFrame: cb => cb()
    });
    emit('link:click', { button: 0, ctrlKey: true });
    assert.equal(history.state, null);
    let prevented = false;
    emit('link:click', { button: 0, preventDefault() { prevented = true; } });
    assert.ok(prevented && viewer.open);
    assert.equal(photo.src, link.href);
    const entry = history.state;
    history.back();
    assert.equal(backs, 1);
    assert.equal(viewer.open, false);
    assert.equal(focus, link);
    assert.equal(y, 420);
    for (const close of ['button:click', 'viewer:cancel', 'viewer:click']) {
        history.state = entry;
        emit('window:popstate');
        assert.ok(viewer.open);
        emit('viewer:click', { target: photo });
        assert.ok(viewer.open);
        emit(close, { target: viewer, preventDefault() {} });
        assert.equal(viewer.open, false);
        assert.equal(history.state, null);
    }
    assert.equal(backs, 4);
});
