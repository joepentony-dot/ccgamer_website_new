"""Private qualification helper for one freshly exported first-slot save.

No untrusted general save parser, no arbitrary guest path, no public endpoint
or persistence. Use only with a save produced by the owner's own isolated
Colditz session and an independently recorded exact SHA-256.
"""
import hashlib
import os
from pathlib import Path
import re
import stat

SIZE = 100202
SLOT = "colditz_01.sav"
SHA = re.compile(r"[a-f0-9]{64}")


def verify_generated_save(path: Path, expected_sha: str) -> bytes:
    if not SHA.fullmatch(expected_sha) or path.is_symlink() or not path.is_file():
        raise ValueError("A regular local generated-save file and exact SHA-256 are required")
    # Verify the opened file, not a separate path stat; bound the read even
    # if the file grows while being inspected. Never follow a final symlink.
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_BINARY", 0)
    try:
        fd = os.open(path, flags)
    except OSError as exc:
        raise ValueError("A regular local generated-save file is required") from exc
    with os.fdopen(fd, "rb") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode):
            raise ValueError("A regular local generated-save file is required")
        if info.st_size != SIZE:
            raise ValueError("Only the qualified first-slot save size is accepted")
        data = stream.read(SIZE + 1)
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
      const dir = ROOT + '/home/username/.wine/drive_c/files';
      const path = dir + '/colditz_01.sav';
      const start = document.getElementById('startbtn');
      let started = false;
      const markStarted = () => { started = true; };
      function assertSafeSlot() {
        if (started || !start || start !== document.getElementById('startbtn') ||
            !start.isConnected || start.disabled || start.hidden ||
            start.style.display === 'none' || !start.getClientRects().length ||
            ROOT !== '/root/app/ccg-colditz-private.zip')
          throw Error('Save must be preloaded before Start');
        if (FS.analyzePath(path).exists) throw Error('Refusing to overwrite existing save');
      }
      assertSafeSlot();
      const bytes = Uint8Array.from(data);
      const hex = b => [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
      start.addEventListener('click', markStarted, true);
      try {
        if (bytes.length !== 100202 || hex(await crypto.subtle.digest('SHA-256',bytes)) !== sha)
          throw Error('Save checksum mismatch');
        // SHA-256 is async: Start may have been clicked or another import may
        // have created the slot while it ran. Recheck both before any write.
        // The commit and exact readback are synchronous, with no await between.
        assertSafeSlot();
        FS.mkdirTree(dir);
        // Emscripten FS uses Linux numeric O_WRONLY | O_CREAT | O_EXCL.
        // Do not use a truncating mode or depend on 'wx' string support.
        FS.writeFile(path, bytes, {flags:1|64|128});
        const readback = FS.readFile(path);
        if (readback.length !== bytes.length || !readback.every((value,i)=>value===bytes[i]))
          throw Error('Save readback mismatch');
        return {slot:'colditz_01.sav',size:readback.length,sha};
      } finally {
        start.removeEventListener('click', markStarted, true);
      }
    }""", {"data":list(data), "sha":expected_sha})
