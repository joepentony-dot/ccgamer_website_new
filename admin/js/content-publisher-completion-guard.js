const THUMBNAIL_PREFIX = 'resources/images/thumbnails/all/';
const form = document.querySelector('[data-game-form]');
const titleInput = document.querySelector('[data-game-field="title"]');
const slugInput = document.querySelector('[data-game-field="slug"]');
const thumbnailPathInput = document.querySelector('[data-game-field="thumbnail"]');
const thumbnailFileInput = document.querySelector('[data-game-thumbnail-file]');

if (form) {
  installCanonicalThumbnailGuard();
}

function installCanonicalThumbnailGuard() {
  const sync = () => {
    if (!thumbnailPathInput || !thumbnailFileInput?.files?.[0]) return;
    const slug = slugify(slugInput?.value || titleInput?.value || '');
    if (!slug) return;
    const file = thumbnailFileInput.files[0];
    const editing = document.querySelector('[data-game-edit-mode]')?.value === 'edit';
    const extension = editing
      ? (imageExtensionFromMime(file.type) || imageExtension(file.name) || 'webp')
      : 'webp';
    const expected = `${THUMBNAIL_PREFIX}${slug}.${extension === 'jpeg' ? 'jpg' : extension}`;
    if (thumbnailPathInput.value !== expected) {
      thumbnailPathInput.value = expected;
      thumbnailPathInput.dispatchEvent(new Event('input', { bubbles: true }));
      thumbnailPathInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };

  thumbnailFileInput?.addEventListener('change', sync);
  slugInput?.addEventListener('input', sync);
  titleInput?.addEventListener('input', sync);
  form.addEventListener('submit', sync, { capture: true });
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
}

function imageExtension(value) {
  const match = String(value || '').trim().toLowerCase().match(/\.(png|jpe?g|webp)$/i);
  return match ? match[1] : '';
}

function imageExtensionFromMime(value) {
  const mime = String(value || '').toLowerCase();
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return '';
}
