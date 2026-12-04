import type { AuraResult, Hex, TimeRange, Track } from '../types';

export const TIME_RANGES: ReadonlyArray<{ value: TimeRange; label: string }> = [
  { value: 'short_term', label: 'Last month' },
  { value: 'medium_term', label: 'Last 6 months' },
  { value: 'long_term', label: 'All time' },
];

export const isTimeRange = (value: unknown): value is TimeRange => TIME_RANGES.some((range) => range.value === value);

export const getTimeRangeLabel = (value: string | null | undefined): string =>
  TIME_RANGES.find((range) => range.value === value)?.label || 'Last month';

const TRACK_ID = /^[a-zA-Z0-9]{22}$/;
const isTrackId = (id: unknown): id is string => typeof id === 'string' && TRACK_ID.test(id);
const isHex = (value: unknown): value is string => typeof value === 'string' && /^#?[a-f\d]{6}$/i.test(value);
const asHex = (value: string): Hex => `#${value.replace('#', '').toLowerCase()}`;

export const normalizeDisplayName = (value: unknown): string => {
  if (typeof value !== 'string') return '';
  const printable = Array.from(value).filter((character) => {
    const code = character.codePointAt(0) ?? 0;
    return code >= 32 && (code < 127 || code > 159);
  }).join('');
  const name = printable.replace(/\s+/g, ' ').trim();
  return Array.from(name).slice(0, 80).join('');
};

export const normalizeCreatedAt = (value: unknown): string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value.slice(0, 10)) return '';
  return date.toISOString();
};

export const getCreationDateLabel = (value: unknown): string => {
  const date = normalizeCreatedAt(value);
  return date ? new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(date)) : '';
};

export const buildShareUrl = (result: AuraResult, origin: string = window.location.origin): string => {
  const params = new URLSearchParams({
    aura: result.auraColor.replace('#', ''),
    aura_name: result.auraName,
    range: result.timeRange,
    palette: result.top3Colors.map((color) => color.replace('#', '')).join('-'),
    palette_names: JSON.stringify(result.top3Names || []),
    songs: JSON.stringify(result.topSongs.slice(0, 5).map((song) => ({
      ...(isTrackId(song.id) ? { id: song.id } : {}),
      name: song.name,
      artist: song.artists?.[0]?.name || 'Unknown artist',
    }))),
  });
  const ownerName = normalizeDisplayName(result.ownerName);
  if (ownerName) params.set('owner', ownerName);
  const createdAt = normalizeCreatedAt(result.createdAt);
  if (createdAt) params.set('created', createdAt);
  return `${origin}/?${params.toString()}`;
};

interface SharedSong {
  id?: unknown;
  name?: unknown;
  artist?: unknown;
}

const parseSongs = (raw: string): SharedSong[] => {
  try {
    const songs: unknown = JSON.parse(raw);
    return Array.isArray(songs) ? songs : [];
  } catch {
    // Also accept links produced by the previous dashboard.
    return raw.split(' | ').filter(Boolean).map((song) => {
      const [name, ...artist] = song.split(' - ');
      return { name, artist: artist.join(' - ') };
    });
  }
};

/** Rebuild an aura from share-link query params, discarding anything that isn't safe to render. */
export const readSharedAura = (search: string): AuraResult | null => {
  const params = new URLSearchParams(search);
  const aura = params.get('aura');
  if (!isHex(aura)) return null;

  const auraColor = asHex(aura);
  const palette = (params.get('palette') || '').split('-').filter(isHex).slice(0, 3).map(asHex);
  const range = params.get('range');
  let paletteNames: string[] = [];
  try {
    const names: unknown = JSON.parse(params.get('palette_names') || '[]');
    if (Array.isArray(names)) paletteNames = names.slice(0, 3).map((name) => typeof name === 'string' ? name.slice(0, 80) : 'Color');
  } catch { /* Older links did not include palette names. */ }
  const songs = parseSongs((params.get('songs') || '').slice(0, 6000));

  return {
    auraColor,
    ownerName: normalizeDisplayName(params.get('owner')),
    createdAt: normalizeCreatedAt(params.get('created')),
    auraName: (params.get('aura_name') || 'Music aura').slice(0, 80),
    timeRange: isTimeRange(range) ? range : 'short_term',
    top3Colors: palette.length ? palette : [auraColor],
    top3Names: paletteNames,
    topSongs: songs
      .filter((song): song is SharedSong & { name: string } => Boolean(song) && typeof song.name === 'string')
      .slice(0, 5)
      .map((song, index): Track => ({
        id: isTrackId(song.id) ? song.id : `shared-${index}`,
        ...(isTrackId(song.id) ? { external_urls: { spotify: `https://open.spotify.com/track/${song.id}` } } : {}),
        name: song.name.slice(0, 150),
        artists: [{ name: typeof song.artist === 'string' ? song.artist.slice(0, 150) : 'Unknown artist' }],
      })),
  };
};

export const copyText = async (text: string): Promise<void> => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Some browsers expose clipboard access but reject the permission.
  }
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const input = document.createElement('textarea');
  input.value = text;
  input.setAttribute('readonly', '');
  input.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand('copy');
  input.remove();
  previousFocus?.focus();
  if (!copied) throw new Error('Copy is unavailable. Select and copy the text manually.');
};
