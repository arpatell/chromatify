import { buildShareUrl, readSharedAura, normalizeDisplayName, normalizeCreatedAt, getCreationDateLabel } from './sharing';
import type { AuraResult } from '../types';

const result: AuraResult = {
  auraColor: '#ac86ed',
  auraName: 'Vivid Violet',
  timeRange: 'medium_term',
  top3Colors: ['#ac86ed', '#ed997e', '#8fc4b0'],
  topSongs: [{ id: 'private-track-id', name: 'A song | with - punctuation & more', artists: [{ name: 'Artist & friends' }], album: { images: [{ url: 'private-art-url' }] } }],
};

const restore = (search: string): AuraResult => {
  const aura = readSharedAura(search);
  if (!aura) throw new Error(`Expected a shared aura for ${search}`);
  return aura;
};
const restoreUrl = (url: string): AuraResult => restore(new URL(url).search);

test('share links preserve song punctuation without exposing tokens or album URLs', () => {
  const url = buildShareUrl(result, 'https://chromatify.example');
  const restored = restoreUrl(url);
  expect(restored.auraColor).toBe(result.auraColor);
  expect(restored.top3Colors).toEqual(result.top3Colors);
  expect(restored.topSongs[0].name).toBe(result.topSongs[0].name);
  expect(restored.topSongs[0].artists).toEqual(result.topSongs[0].artists);
  expect(restored.timeRange).toBe('medium_term');
  expect(url).not.toContain('private-track-id');
  expect(url).not.toContain('private-art-url');
});

test('invalid shared colors do not become CSS values', () => {
  expect(readSharedAura('?aura=red;display:none')).toBeNull();
  const restored = restore('?aura=abc123&palette=bad-ff2233-ffffff&range=unknown&songs=null');
  expect(restored.top3Colors).toEqual(['#ff2233', '#ffffff']);
  expect(restored.timeRange).toBe('short_term');
  expect(restored.topSongs).toEqual([]);
});

test('old shared links still render their song list', () => {
  const restored = restore('?aura=ac86ed&songs=First%20-%20Artist%20%7C%20Second%20-%20Another');
  expect(restored.topSongs.map((song) => song.name)).toEqual(['First', 'Second']);
  expect(restored.top3Colors).toEqual(['#ac86ed']);
});

test('public Spotify IDs round-trip for artwork lookup while arbitrary URLs stay out', () => {
  const id = '4uLU6hMCjMI75M1A2tKUQC';
  const url = buildShareUrl({ ...result, topSongs: [{ ...result.topSongs[0], id }] }, 'https://chromatify.example');
  const song = restoreUrl(url).topSongs[0];
  expect(song.id).toBe(id);
  expect(song.external_urls?.spotify).toBe(`https://open.spotify.com/track/${id}`);
  expect(song.album).toBeUndefined();
  expect(url).not.toContain('private-art-url');
});

test('owner display names survive a shared link without including account identifiers or email', () => {
  const named = { ...result, ownerName: 'Zoë O’Connor 🎧', email: 'private@example.com', account_id: 'private-account' };
  const url = buildShareUrl(named, 'https://chromatify.example');
  expect(restoreUrl(url).ownerName).toBe(named.ownerName);
  expect(url).not.toContain('private%40example.com');
  expect(url).not.toContain('private-account');
});

test('absent names stay anonymous, and long or control-character names are normalized', () => {
  expect(new URL(buildShareUrl(result, 'https://chromatify.example')).searchParams.has('owner')).toBe(false);
  expect(restore('?aura=ac86ed').ownerName).toBe('');
  expect(normalizeDisplayName('  Alex\u0000  Smith  ')).toBe('Alex Smith');
  expect(normalizeDisplayName(null)).toBe('');
  expect(Array.from(normalizeDisplayName('🎧'.repeat(100)))).toHaveLength(80);
});

test('re-sharing preserves the original creator and creation date', () => {
  const original = { ...result, ownerName: 'Alex', createdAt: '2026-10-21T10:00:00.000Z' };
  const first = restoreUrl(buildShareUrl(original, 'https://chromatify.example'));
  const reshared = restoreUrl(buildShareUrl(first, 'https://another.example'));
  expect(reshared.ownerName).toBe(original.ownerName);
  expect(reshared.createdAt).toBe(original.createdAt);
  expect(reshared.auraName).toBe(original.auraName);
});

test('missing or invalid creation dates remain absent', () => {
  expect(restore('?aura=ac86ed').createdAt).toBe('');
  expect(normalizeCreatedAt('not a date')).toBe('');
  expect(normalizeCreatedAt('2026-02-31T10:00:00Z')).toBe('');
  expect(getCreationDateLabel('')).toBe('');
  expect(getCreationDateLabel('2026-10-21T10:00:00Z')).toMatch(/2026/);
});
