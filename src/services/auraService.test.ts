import { generateAura, rankedColors, weightedColors } from './auraService';
import { fetchTopSongs, getSongColors, getSongListenCounts } from './spotifyService';
import { fetchDisplayName } from './profileService';
import { getColorNames } from './colorNamesService';
import type { RGB, Track } from '../types';

jest.mock('./spotifyService', () => ({ fetchTopSongs: jest.fn(), getSongColors: jest.fn(), getSongListenCounts: jest.fn() }));
jest.mock('./profileService', () => ({ fetchDisplayName: jest.fn() }));
jest.mock('./colorNamesService', () => ({ getColorNames: jest.fn() }));

const mocked = <T extends (...args: never[]) => unknown>(fn: T) => fn as unknown as jest.Mock;
const songs: Track[] = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: `Song ${id}`, artists: [{ name: 'Artist' }] }));
const RED: RGB = [230, 40, 60];
const BLUE: RGB = [40, 90, 230];
const GREEN: RGB = [40, 200, 90];
const GOLD: RGB = [240, 190, 40];

beforeEach(() => {
  jest.clearAllMocks();
  mocked(fetchTopSongs).mockResolvedValue(songs);
  mocked(getSongColors).mockResolvedValue([RED, BLUE, GREEN, GOLD]);
  mocked(getSongListenCounts).mockResolvedValue({ a: 0, b: 0, c: 0, d: 0 });
  mocked(fetchDisplayName).mockResolvedValue('Alex');
  mocked(getColorNames).mockImplementation(async (colors: string[]) => colors.map((_, index) => `Name ${index + 1}`));
});

describe('weightedColors', () => {
  test('without play counts, higher-ranked songs appear more often', () => {
    const pool = weightedColors(songs, [RED, BLUE, GREEN, GOLD], {});
    expect(pool.filter((color) => color === RED)).toHaveLength(4);
    expect(pool.filter((color) => color === GOLD)).toHaveLength(1);
  });

  test('with play counts, the most-played song dominates and every song keeps at least one entry', () => {
    const pool = weightedColors(songs, [RED, BLUE, GREEN, GOLD], { a: 1, b: 0, c: 10, d: 0 });
    expect(pool.filter((color) => color === GREEN)).toHaveLength(5);
    expect(pool.filter((color) => color === BLUE)).toHaveLength(1);
  });

  test('malformed colors are skipped', () => {
    expect(weightedColors(songs.slice(0, 2), [RED, [1, 2] as unknown as RGB], {})).toEqual([RED, RED]);
  });
});

describe('rankedColors', () => {
  test('returns at most three unique colors, most played first, then by rank', () => {
    expect(rankedColors(songs, [RED, RED, GREEN, GOLD], { a: 0, b: 0, c: 0, d: 7 })).toEqual([GOLD, RED, GREEN]);
  });
});

describe('generateAura', () => {
  test('returns null when Spotify has no top tracks', async () => {
    mocked(fetchTopSongs).mockResolvedValue([]);
    expect(await generateAura('token', 'short_term')).toBeNull();
    expect(getSongColors).not.toHaveBeenCalled();
  });

  test('builds a complete, shareable result from the listening data', async () => {
    const result = await generateAura('token', 'long_term');
    expect(result).toMatchObject({
      ownerName: 'Alex',
      timeRange: 'long_term',
      top3Colors: ['#e6283c', '#285ae6', '#28c85a'],
      top3Names: ['Name 1', 'Name 2', 'Name 3'],
      topSongs: songs,
      songColors: { a: '#e6283c', b: '#285ae6', c: '#28c85a', d: '#f0be28' },
    });
    expect(result?.auraColor).toMatch(/^#[0-9a-f]{6}$/);
    expect(result?.auraName.split(' ')).toHaveLength(2);
    expect(Number.isNaN(Date.parse(result?.createdAt ?? ''))).toBe(false);
    expect(fetchTopSongs).toHaveBeenCalledWith('token', 'long_term');
  });

  test('a listening-history failure falls back to chart rank instead of failing', async () => {
    mocked(getSongListenCounts).mockRejectedValue(new Error('403 scope not granted'));
    const result = await generateAura('token', 'short_term');
    expect(result?.top3Colors).toEqual(['#e6283c', '#285ae6', '#28c85a']);
  });

  test('the same listening data always produces the same aura', async () => {
    const first = await generateAura('token', 'short_term');
    const second = await generateAura('token', 'short_term');
    expect(second?.auraColor).toBe(first?.auraColor);
    expect(second?.auraName).toBe(first?.auraName);
  });
});
