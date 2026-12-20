"""Private qualification helper for one freshly exported first-slot save.

No untrusted general save parser, no arbitrary guest path, no public endpoint
or persistence. Use only with a save produced by the owner's own isolated
Colditz session and an independently recorded exact SHA-256.
"""
import hashlib
from pathlib import Path
import re

SIZE = 100202
SLOT = "colditz_01.sav"
SHA = re.compile(r"[a-f0-9]{64}")


def verify_generated_save(path: Path, expected_sha: str) -> bytes:
    if not SHA.fullmatch(expected_sha) or path.is_symlink() or not path.is_file():
        raise ValueError("A regular local generated-save file and exact SHA-256 are required")
    if path.stat().st_size != SIZE:
        raise ValueError("Only the qualified first-slot save size is accepted")
    data = path.read_bytes()
    if len(data) != SIZE or hashlib.sha256(data).hexdigest() != expected_sha:
        raise ValueError("Generated save checksum mismatch")
    return data


def preload_first_slot(page, data: bytes, expected_sha: str):
    """Only before Start. No runtime/guest disk injection after launch."""
    if len(data) != SIZE or hashlib.sha256(data).hexdigest() != expected_sha:
        raise ValueError("Generated save checksum mismatch")
    return page.evaluate("""async ({data,sha}) => {
      if (typeof ROOT !== 'string' || ROOT !== '/root/app/ccg-colditz-private.zip')
        throw Error('Unexpected private root');
      const start = document.getElementById('startbtn');
      if (!start || start.disabled || start.style.display === 'none')
        throw Error('Save must be preloaded before Start');
      const dir = ROOT + '/home/username/.wine/drive_c/files';
      const path = dir + '/colditz_01.sav';
      if (FS.analyzePath(path).exists) throw Error('Refusing to overwrite existing save');
      const bytes = Uint8Array.from(data);
      const hex = b => [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
      if (bytes.length !== 100202 || hex(await crypto.subtle.digest('SHA-256',bytes)) !== sha)
        throw Error('Save checksum mismatch');
      FS.mkdirTree(dir);
      FS.writeFile(path, bytes);
      const readback = FS.readFile(path);
      if (hex(await crypto.subtle.digest('SHA-256',readback)) !== sha)
        throw Error('Save readback mismatch');
      return {slot:'colditz_01.sav',size:readback.length,sha};
    }""", {"data":list(data), "sha":expected_sha})
