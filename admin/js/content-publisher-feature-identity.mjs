// Feature IDs are unique across the three feature collections, not across game editions.
export function findFeatureDuplicate(entry, datasets) {
  const types = ['retro-specials','retro-events','amiga-demo-music'];
  if (!types.includes(entry?.type) || !/^[A-Za-z0-9_-]{11}$/.test(entry?.youtubeId || '')) throw new Error('Invalid feature identity.');
  for (const type of types) {
    const records = datasets[type];
    if (!Array.isArray(records)) throw new Error(`Could not verify the ${type} catalogue.`);
    for (const record of records) {
      if (type === entry.type && String(record?.slug || '').toLowerCase() === String(entry.slug || '').toLowerCase()) return { type, record, reason: 'slug' };
      if (String(record?.youtubeId || '') === entry.youtubeId) return { type, record, reason: 'YouTube ID' };
    }
  }
  return null;
}
