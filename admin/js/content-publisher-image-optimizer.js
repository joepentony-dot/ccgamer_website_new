import './content-publisher-source-preflight.mjs?v=publisher-20260924-completion-guard';
import './content-publisher-status-reconciler.js?v=publisher-20261220-collections-receipt-v2';
import './content-publisher-completion-guard.js?v=publisher-20261211-source-preflight';

const MAX_WIDTH = 1280;
const MAX_HEIGHT = 960;
const TARGET_BYTES = 350 * 1024;
const HARD_BYTES = 500 * 1024;
const PRIMARY_QUALITY = 0.9;
const SECONDARY_QUALITY = 0.84;
const FINAL_QUALITY = 0.8;
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const THUMBNAIL_PREFIX = 'resources/images/thumbnails/all/';
const BOX3D_PREFIX = 'resources/images/games/boxes-3d/';
const BOX3D_MAX_WIDTH = 960;
const BOX3D_MAX_HEIGHT = 1440;
const BOX3D_HARD_BYTES = 500 * 1024;

const fileInput = document.querySelector('[data-game-thumbnail-file]');
const pathInput = document.querySelector('[data-game-field="thumbnail"]');
const slugInput = document.querySelector('[data-game-field="slug"]');
const publishButton = document.querySelector('[data-publish-game]');
const gameForm = document.querySelector('[data-game-form]');
const boxFileInput = document.querySelector('[data-game-box3d-file]');
const activeOptimisations = new Set();
let savedControlState = null;
let boxOptimisationFailed = false;

function isEditingExistingGame() {
  return document.querySelector('[data-game-edit-mode]')?.value === 'edit';
}

// Document capture runs before the existing-game form submit interceptor.
document.addEventListener('submit', (event) => {
  if (event.target !== gameForm) return;
  if (activeOptimisations.size || (boxOptimisationFailed && boxFileInput?.files?.length)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (activeOptimisations.size) setStatus('Wait for artwork optimisation to finish.', 'working');
  }
}, { capture: true });

if (fileInput && pathInput && publishButton) {
  const status = document.createElement('small');
  status.dataset.thumbnailOptimizationStatus = 'true';
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'New game uploads are optimised to WebP for the Lighthouse performance contract. Existing-game non-WebP paths can still be preserved when no new game is being created.';
  fileInput.insertAdjacentElement('afterend', status);

  fileInput.addEventListener('change', () => {
    void optimiseSelectedImage();
  });

  gameForm?.addEventListener('submit', () => {
    const selected = fileInput.files?.[0] || null;
    const current = String(pathInput.value || '').trim();
    if (selected?.type === 'image/webp' && (!isEditingExistingGame() || !current || /\.webp$/i.test(current))) {
      updateThumbnailPathToWebp(selected.name);
    }
  }, { capture: true });
}

if (boxFileInput && publishButton) {
  const status = document.createElement('small');
  status.dataset.box3dOptimizationStatus = 'true';
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'Optional 3D boxes are converted locally to WebP before the Git commit.';
  boxFileInput.insertAdjacentElement('afterend', status);
  boxFileInput.addEventListener('change', () => { void optimiseBox3dSelectedImage(status); });
}

async function optimiseBox3dSelectedImage(status) {
  const original = boxFileInput?.files?.[0] || null;
  boxOptimisationFailed = false;
  if (!original) {
    status.textContent = 'No optional 3D box selected.';
    return;
  }
  if (!ALLOWED_TYPES.has(original.type)) {
    boxOptimisationFailed = true;
    status.textContent = '3D box must be PNG, JPEG or WebP.';
    return;
  }
  setBusy('box', true);
  status.textContent = 'Optimising 3D box locally…';
  let source = null;
  try {
    source = await decodeImage(original);
    const width = Number(source.width || source.naturalWidth || 0);
    const height = Number(source.height || source.naturalHeight || 0);
    if (!width || !height) throw new Error('Image dimensions could not be read.');
    const { blob: output } = await encodeWithinBudget(source, width, height, {
      maxWidth: BOX3D_MAX_WIDTH, maxHeight: BOX3D_MAX_HEIGHT,
      targetBytes: BOX3D_HARD_BYTES, hardBytes: BOX3D_HARD_BYTES
    });
    if (boxFileInput?.files?.[0] !== original) return;
    const slug = String(slugInput?.value || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!slug) throw new Error('Enter the game slug before selecting a 3D box.');
    const file = new File([output], `${slug}.webp`, { type: 'image/webp', lastModified: Date.now() });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    boxFileInput.files = transfer.files;
    status.textContent = `3D box ready: ${BOX3D_PREFIX}${slug}.webp · ${formatBytes(file.size)}.`;
  } catch (error) {
    if (boxFileInput?.files?.[0] !== original) return;
    boxOptimisationFailed = true;
    status.textContent = `3D box optimisation stopped safely: ${error.message || error}. Select a replacement or clear the optional file before publishing.`;
  } finally {
    closeDecodedImage(source);
    setBusy('box', false);
  }
}

async function optimiseSelectedImage() {
  const original = fileInput.files?.[0] || null;
  if (!original) {
    setStatus('No local thumbnail selected. Existing repository image will be used if the path is valid.', 'idle');
    return;
  }

  if (!ALLOWED_TYPES.has(original.type)) {
    setStatus('Automatic optimisation supports PNG, JPEG and WebP only. Choose a supported image.', 'error');
    clearSelectedFile();
    return;
  }

  const requestedExtension = imageExtension(pathInput.value);
  const selectedExtension = imageExtensionFromMime(original.type);
  if (isEditingExistingGame() && requestedExtension && requestedExtension !== 'webp') {
    if (!extensionsMatch(requestedExtension, selectedExtension)) {
      setStatus(`Thumbnail path ends in .${requestedExtension}, but the selected file is ${selectedExtension ? `.${selectedExtension}` : original.type}. Keep the path and file format the same.`, 'error');
      clearSelectedFile();
      return;
    }

    const state = original.size <= HARD_BYTES ? 'ok' : 'warning';
    setStatus(
      `Using ${original.name} unchanged at the exact ${pathInput.value.trim()} path (${formatBytes(original.size)}). No WebP rename or conversion will be applied.`,
      state
    );
    return;
  }

  if (typeof DataTransfer !== 'function') {
    setStatus('This browser cannot safely replace the selected file after optimisation. The original selection has been left unchanged.', 'warning');
    return;
  }

  setBusy('thumbnail', true);
  setStatus(`Optimising ${formatBytes(original.size)} locally…`, 'working');

  let source = null;
  try {
    source = await decodeImage(original);
    const sourceWidth = Number(source.width || source.naturalWidth || 0);
    const sourceHeight = Number(source.height || source.naturalHeight || 0);
    if (!sourceWidth || !sourceHeight) throw new Error('Image dimensions could not be read.');

    const { blob: output, width: outputWidth, height: outputHeight } = await encodeWithinBudget(
      source, sourceWidth, sourceHeight, {
        maxWidth: MAX_WIDTH, maxHeight: MAX_HEIGHT,
        targetBytes: TARGET_BYTES, hardBytes: HARD_BYTES
      }
    );

    const alreadyWebp = original.type === 'image/webp';
    const noResize = outputWidth === sourceWidth && outputHeight === sourceHeight;
    const keepOriginalWebp = alreadyWebp && noResize && original.size <= output.size && original.size <= HARD_BYTES;
    const finalBlob = keepOriginalWebp ? original : output;
    const finalName = replaceExtension(original.name || 'thumbnail', 'webp');
    const finalFile = keepOriginalWebp
      ? original
      : new File([finalBlob], finalName, { type: 'image/webp', lastModified: original.lastModified || Date.now() });

    if (fileInput.files?.[0] !== original) return;
    replaceFileSelection(finalFile);
    updateThumbnailPathToWebp(finalFile.name);

    const saving = original.size > finalFile.size ? original.size - finalFile.size : 0;
    const savingPercent = original.size > 0 ? Math.round((saving / original.size) * 100) : 0;
    const dimensions = `${sourceWidth}×${sourceHeight}${sourceWidth !== outputWidth || sourceHeight !== outputHeight ? ` → ${outputWidth}×${outputHeight}` : ''}`;
    const message = keepOriginalWebp
      ? `Thumbnail already efficient: ${formatBytes(finalFile.size)} · ${dimensions}. Original WebP retained.`
      : `Optimised: ${formatBytes(original.size)} → ${formatBytes(finalFile.size)}${saving > 0 ? ` (${savingPercent}% smaller)` : ''} · ${dimensions} · WebP.`;
    setStatus(message, finalFile.size <= HARD_BYTES ? 'ok' : 'warning');
  } catch (error) {
    if (fileInput.files?.[0] !== original) return;
    setStatus(`Automatic thumbnail optimisation stopped safely: ${error.message || error}. The original file remains on your computer; choose another image before publishing.`, 'error');
    clearSelectedFile();
  } finally {
    closeDecodedImage(source);
    setBusy('thumbnail', false);
  }
}

// Start with the largest allowed image. Try descending quality levels before
// reducing dimensions; retain the highest-quality hard-limit fallback.
async function encodeWithinBudget(source, sourceWidth, sourceHeight, {
  maxWidth, maxHeight, targetBytes, hardBytes
}) {
  if (!(sourceWidth > 0 && sourceHeight > 0)) throw new Error('Image dimensions could not be read.');
  let scale = Math.min(1, maxWidth / sourceWidth, maxHeight / sourceHeight);
  const qualities = [PRIMARY_QUALITY, SECONDARY_QUALITY, FINAL_QUALITY, 0.72, 0.64, 0.55];
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    let fallback = null;
    for (const quality of qualities) {
      const blob = await encodeWebp(source, width, height, quality);
      const result = { blob, width, height };
      if (blob.size <= targetBytes) return result;
      if (!fallback && blob.size <= hardBytes) fallback = result;
    }
    if (fallback) return fallback;
    if (width === 1 && height === 1) break;
    scale *= 0.8;
  }
  throw new Error(`Cannot encode artwork within the ${formatBytes(hardBytes)} hard limit.`);
}

async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // Fall back to a normal browser Image below for engines with partial createImageBitmap support.
    }
  }

  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('The selected image could not be decoded.'));
    };
    image.src = objectUrl;
  });
}

function closeDecodedImage(source) {
  if (source && typeof source.close === 'function') source.close();
}

async function encodeWebp(source, width, height, quality) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { alpha: true });
  if (!context) throw new Error('Canvas image processing is unavailable.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
  if (!blob || blob.type !== 'image/webp') throw new Error('This browser could not create a WebP thumbnail.');
  return blob;
}

function replaceFileSelection(file) {
  const transfer = new DataTransfer();
  transfer.items.add(file);
  fileInput.files = transfer.files;
}

function clearSelectedFile() {
  try {
    const transfer = new DataTransfer();
    fileInput.files = transfer.files;
  } catch {
    fileInput.value = '';
  }
}

function updateThumbnailPathToWebp(fileName = '') {
  const current = String(pathInput.value || '').trim();
  const editing = isEditingExistingGame();
  if (editing && current && !/\.webp$/i.test(current)) return;

  if (editing && current) {
    pathInput.value = replaceExtension(current, 'webp');
  } else {
    const slug = String(slugInput?.value || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    const fallback = replaceExtension(String(fileName || 'thumbnail').split(/[\\/]/).pop(), 'webp')
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-');
    pathInput.value = `${THUMBNAIL_PREFIX}${slug ? `${slug}.webp` : fallback}`;
  }
  pathInput.dispatchEvent(new Event('input', { bubbles: true }));
  pathInput.dispatchEvent(new Event('change', { bubbles: true }));
}

function imageExtension(value) {
  const match = String(value || '').trim().toLowerCase().match(/\.(png|jpe?g|webp)$/i);
  if (!match) return '';
  return match[1] === 'jpeg' ? 'jpg' : match[1];
}

function imageExtensionFromMime(value) {
  const mime = String(value || '').toLowerCase();
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return '';
}

function extensionsMatch(left, right) {
  return String(left || '').toLowerCase() === String(right || '').toLowerCase();
}

function replaceExtension(value, extension) {
  const text = String(value || '').trim();
  if (!text) return `thumbnail.${extension}`;
  if (/\.[a-z0-9]+$/i.test(text)) return text.replace(/\.[a-z0-9]+$/i, `.${extension}`);
  return `${text}.${extension}`;
}

function setBusy(kind, busy) {
  if (busy && !activeOptimisations.size) {
    savedControlState = {
      publish: publishButton?.disabled,
      thumbnail: fileInput?.disabled,
      box: boxFileInput?.disabled,
      path: pathInput?.readOnly
    };
  }
  if (busy) activeOptimisations.add(kind);
  else activeOptimisations.delete(kind);
  const running = activeOptimisations.size > 0;
  if (publishButton) publishButton.disabled = running || Boolean(savedControlState?.publish);
  if (fileInput) fileInput.disabled = running || Boolean(savedControlState?.thumbnail);
  if (boxFileInput) boxFileInput.disabled = running || Boolean(savedControlState?.box);
  if (pathInput) pathInput.readOnly = running || Boolean(savedControlState?.path);
  document.body.dataset.thumbnailOptimising = activeOptimisations.has('thumbnail') ? 'true' : 'false';
  document.body.dataset.box3dOptimising = activeOptimisations.has('box') ? 'true' : 'false';
  if (!running) savedControlState = null;
}

function setStatus(message, state) {
  const node = document.querySelector('[data-thumbnail-optimization-status]');
  if (!node) return;
  node.textContent = message;
  node.dataset.state = state;
}

function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}
