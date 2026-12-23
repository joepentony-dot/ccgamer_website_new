import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Content Publisher 3D box optimiser uses the shared image decoder', () => {
  const source = read('admin/js/content-publisher-image-optimizer.js');

  assert.match(
    source,
    /async function optimiseBox3dSelectedImage\(status\)[\s\S]*source = await decodeImage\(original\)/,
    '3D box optimisation must decode the selected file before WebP encoding'
  );
  assert.doesNotMatch(
    source,
    /\bloadImage\s*\(/,
    '3D box optimisation must not call the removed/undefined loadImage helper'
  );
  assert.match(
    source,
    /finally\s*\{\s*closeDecodedImage\(source\);\s*setBusy\('box', false\);\s*\}/,
    'decoded 3D box images should be released after optimisation'
  );
});


function harness(editing = false) {
  function node(initial = {}) {
    const listeners = new Map();
    return {
      value: '', files: [], dataset: {}, disabled: false, readOnly: false,
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      dispatchEvent(event) { for (const fn of listeners.get(event.type) || []) fn(event); },
      setAttribute() {},
      insertAdjacentElement(_where, child) { this.status = child; },
      ...initial
    };
  }
  const thumbnail = node(), box = node(), button = node(), form = node();
  const destination = node({ value: 'resources/images/thumbnails/all/old.png' });
  const slug = node({ value: 'dungeon-master' });
  const title = node({ value: 'Dungeon Master' });
  const mode = node({ value: editing ? 'edit' : 'new' });
  const doc = node({ body: { dataset: {} } });
  const encodes = [];
  let released = 0;
  const nodes = {
    '[data-game-thumbnail-file]': thumbnail,
    '[data-game-box3d-file]': box,
    '[data-game-field="thumbnail"]': destination,
    '[data-game-field="slug"]': slug,
    '[data-game-field="title"]': title,
    '[data-publish-game]': button,
    '[data-game-form]': form,
    '[data-game-edit-mode]': mode
  };
  doc.querySelector = key => key === '[data-thumbnail-optimization-status]'
    ? thumbnail.status : (nodes[key] || null);
  doc.createElement = tag => tag !== 'canvas' ? node() : {
    getContext(_kind, options) {
      assert.equal(options.alpha, true);
      return { drawImage() {} };
    },
    toBlob(callback, mime, quality) {
      encodes.push({ width: this.width, height: this.height, quality });
      callback({ type: mime, size: Math.ceil(this.width * this.height * quality * 1.7) });
    }
  };
  class Event { constructor(type) { this.type = type; } }
  class File {
    constructor(parts, name, options) {
      this.name = name;
      this.type = options.type;
      this.lastModified = options.lastModified;
      this.size = parts.reduce((sum, part) => sum + part.size, 0);
    }
  }
  class DataTransfer {
    constructor() {
      this.files = [];
      this.items = { add: file => this.files.push(file) };
    }
  }
  const decode = async file => ({
    width: file.width, height: file.height, close() { released += 1; }
  });
  // Execute the actual imported guard before the actual optimiser, as in the browser.
  new Function('document', 'Event',
    read('admin/js/content-publisher-completion-guard.js'))(doc, Event);
  const source = read('admin/js/content-publisher-image-optimizer.js').replace(/^import .*;\n/gm, '');
  const api = new Function('document', 'Event', 'File', 'DataTransfer',
    'createImageBitmap', source + '\nreturn { optimiseSelectedImage, optimiseBox3dSelectedImage };'
  )(doc, Event, File, DataTransfer, decode);
  return { thumbnail, box, destination, slug, button, form, doc, api, encodes,
    get released() { return released; } };
}

const sourceImage = (name, type, width, height) =>
  ({ name, type, width, height, size: 8 * 1024 * 1024, lastModified: 1 });

test('new-game PNG and JPEG uploads cannot bypass progressive WebP optimisation', async () => {
  for (const [name, mime] of [['artwork.png', 'image/png'], ['original.jpg', 'image/jpeg']]) {
    const h = harness();
    h.thumbnail.files = [sourceImage(name, mime, 4000, 3000)];
    h.slug.dispatchEvent({ type: 'input' });
    assert.equal(h.destination.value, 'resources/images/thumbnails/all/dungeon-master.webp');
    h.destination.value = 'resources/images/thumbnails/all/old.png';
    const pending = h.api.optimiseSelectedImage();
    assert.equal(h.button.disabled, true);
    assert.equal(h.box.disabled, true);
    await pending;
    assert.equal(h.thumbnail.files[0].type, 'image/webp');
    assert.ok(h.thumbnail.files[0].size <= 500 * 1024);
    assert.equal(h.destination.value, 'resources/images/thumbnails/all/dungeon-master.webp');
    assert.ok(h.encodes.some(entry => entry.width < 1280));
    assert.equal(h.button.disabled, false);
    assert.equal(h.box.disabled, false);
    assert.equal(h.released, 1);
  }
});

test('existing-game PNG replacement remains unchanged', async () => {
  const h = harness(true);
  const original = sourceImage('original.png', 'image/png', 460, 215);
  h.thumbnail.files = [original];
  h.slug.dispatchEvent({ type: 'input' });
  assert.equal(h.destination.value, 'resources/images/thumbnails/all/dungeon-master.png');
  await h.api.optimiseSelectedImage();
  assert.equal(h.thumbnail.files[0], original);
  assert.equal(h.encodes.length, 0);
});

test('oversized 3D box is progressively compressed and blocks premature submission', async () => {
  const h = harness();
  h.box.files = [sourceImage('original-box.png', 'image/png', 2400, 3600)];
  const pending = h.api.optimiseBox3dSelectedImage(h.box.status);
  assert.equal(h.button.disabled, true);
  let prevented = false, stopped = false;
  h.doc.dispatchEvent({ type: 'submit', target: h.form,
    preventDefault() { prevented = true; }, stopImmediatePropagation() { stopped = true; } });
  assert.equal(prevented && stopped, true);
  await pending;
  assert.equal(h.box.files[0].type, 'image/webp');
  assert.equal(h.box.files[0].name, 'dungeon-master.webp');
  assert.ok(h.box.files[0].size <= 500 * 1024);
  assert.ok(h.encodes.some(entry => entry.width < 960));
  assert.equal(h.released, 1);
  assert.equal(h.button.disabled, false);
});

test('failed optional box conversion blocks publication until replacement or removal', async () => {
  const h = harness();
  h.box.files = [sourceImage('invalid.gif', 'image/gif', 100, 100)];
  await h.api.optimiseBox3dSelectedImage(h.box.status);
  let stopped = false;
  const submit = { type: 'submit', target: h.form, preventDefault() {},
    stopImmediatePropagation() { stopped = true; } };
  h.doc.dispatchEvent(submit);
  assert.equal(stopped, true);
  h.box.files = [];
  await h.api.optimiseBox3dSelectedImage(h.box.status);
  stopped = false;
  h.doc.dispatchEvent(submit);
  assert.equal(stopped, false);
});

test('cleared thumbnail cannot reappear after an asynchronous optimisation finishes', async () => {
  const h = harness();
  h.thumbnail.files = [sourceImage('old-game.png', 'image/png', 4000, 3000)];
  const pending = h.api.optimiseSelectedImage();
  h.thumbnail.files = [];
  h.slug.value = 'next-game';
  h.destination.value = 'resources/images/thumbnails/all/next-game.webp';
  await h.api.optimiseSelectedImage();
  await pending;
  assert.deepEqual(h.thumbnail.files, []);
  assert.equal(h.destination.value, 'resources/images/thumbnails/all/next-game.webp');
  assert.equal(h.released, 1);
});
test('cleared 3D artwork cannot be assigned to a newly selected game', async () => {
  const h = harness();
  h.box.files = [sourceImage('old-box.png', 'image/png', 2400, 3600)];
  const pending = h.api.optimiseBox3dSelectedImage(h.box.status);
  h.box.files = [];
  h.slug.value = 'next-game';
  await h.api.optimiseBox3dSelectedImage(h.box.status);
  await pending;
  assert.deepEqual(h.box.files, []);
  assert.match(h.box.status.textContent, /No optional 3D box selected/);
  assert.equal(h.released, 1);
});
