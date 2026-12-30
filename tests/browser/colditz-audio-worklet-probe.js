// Private experiment only. Keep CSP intact. Redirect only the exact known
// upstream AudioWorklet Blob to the same-origin, verified derived module.
(() => {
  const approved = new Set(['90702d5654dbd4cd06097b282002e5cc5cbe07815c3bb3baf96a33a603a53ee6',
    '1953d4b6197dcaf863e693fd303aac7dc58f9d747fea87ae236f52d3b6bb2ebc']);
  const localName = 'ccg-verified-audio-worklet.js';
  if (!globalThis.AudioWorklet || !crypto.subtle) return;
  const create = URL.createObjectURL;
  const revoke = URL.revokeObjectURL;
  const original = AudioWorklet.prototype.addModule;
  const candidates = new Map();
  URL.createObjectURL = function (object) {
    const url = create.call(URL, object);
    if (object instanceof Blob && object.size === 3288 && object.type === 'text/javascript') {
      candidates.set(url, object);
    }
    return url;
  };
  URL.revokeObjectURL = function (url) {
    candidates.delete(url);
    return revoke.call(URL, url);
  };
  AudioWorklet.prototype.addModule = async function (url, options) {
    const blob = candidates.get(url);
    if (!blob) return original.call(this, url, options);
    const bytes = await blob.arrayBuffer();
    const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
      .map(b => b.toString(16).padStart(2, '0')).join('');
    if (!approved.has(digest)) return original.call(this, url, options);
    const moduleUrl = new URL(localName, location.href);
    if (moduleUrl.origin !== location.origin) throw Error('Unexpected audio module origin');
    const result = await original.call(this, moduleUrl.href, options);
    console.log('CCG verified same-origin AudioWorklet loaded');
    return result;
  };
})();
