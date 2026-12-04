import { fetchTopSongs, getSongColors, getSongListenCounts } from './spotifyService';
import { extractColor } from './colorService';
import type { Track } from '../types';

// spotifyService creates its axios client at import time, so the fake client lives in the mock factory.
jest.mock('axios', () => {
  const client = { get: jest.fn(), interceptors: { response: { use: jest.fn() } } };
  return { create: () => client, client };
});
jest.mock('./colorService', () => ({
  DEFAULT_VIBRANT_COLOR: [116, 96, 255],
  extractColor: jest.fn(),
}));

const { client } = jest.requireMock('axios') as { client: { get: jest.Mock; interceptors: { response: { use: jest.Mock } } } };
const get = client.get;
const [, rejectResponse] = client.interceptors.response.use.mock.calls[0] as [unknown, (error: unknown) => Promise<never>];

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-06-15T12:00:00Z');
const track = (id: string, image?: string): Track => ({ id, name: id, ...(image ? { album: { images: [{ url: image }] } } : {}) });
const play = (id: string, daysAgo: number) => ({ track: { id }, played_at: new Date(NOW - daysAgo * DAY).toISOString() });

beforeEach(() => {
  get.mockReset();
  // CRA resets mock implementations between tests, so set this one per test.
  (extractColor as jest.Mock).mockImplementation(async (url: string) => (url.endsWith('red') ? [255, 0, 0] : [0, 0, 255]));
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
});
afterEach(() => jest.restoreAllMocks());

test('top tracks are requested for the chosen range with the bearer token', async () => {
  get.mockResolvedValue({ data: { items: [track('a')] } });
  expect(await fetchTopSongs('token-1', 'medium_term')).toEqual([track('a')]);
  expect(get).toHaveBeenCalledWith('/me/top/tracks', {
    headers: { Authorization: 'Bearer token-1' },
    params: { time_range: 'medium_term', limit: 12 },
  });
});

test('listen counts only include top tracks played inside the range, and paging stops past the cutoff', async () => {
  get
    .mockResolvedValueOnce({ data: { items: [play('a', 1), play('b', 2), play('other', 3), play('a', 10)] } })
    .mockResolvedValueOnce({ data: { items: [play('a', 20), play('b', 40)] } })
    .mockResolvedValueOnce({ data: { items: [play('a', 50)] } });

  const counts = await getSongListenCounts('token', [track('a'), track('b')], 'short_term');

  expect(counts).toEqual({ a: 3, b: 1 });
  expect(get).toHaveBeenCalledTimes(2);
  // The next page starts before the oldest play seen so far.
  expect(get.mock.calls[1][1].params.before).toBe(NOW - 10 * DAY);
});

test('listen counts stop when history runs out', async () => {
  get.mockResolvedValueOnce({ data: { items: [play('a', 1)] } }).mockResolvedValueOnce({ data: { items: [] } });
  expect(await getSongListenCounts('token', [track('a')], 'long_term')).toEqual({ a: 1 });
  expect(get).toHaveBeenCalledTimes(2);
});

test('no tracks means no history requests', async () => {
  expect(await getSongListenCounts('token', [], 'short_term')).toEqual({});
  expect(get).not.toHaveBeenCalled();
});

test('song colors come from album art, with a default for tracks without images', async () => {
  expect(await getSongColors([track('a', 'https://i.scdn.co/red'), track('b'), track('c', 'https://i.scdn.co/blue')]))
    .toEqual([[255, 0, 0], [116, 96, 255], [0, 0, 255]]);
});

test('an expired token is cleared and the app reloads to sign in again', async () => {
  const reload = jest.fn();
  const originalLocation = window.location;
  Object.defineProperty(window, 'location', { configurable: true, value: { reload } });
  localStorage.setItem('spotify_access_token', 'expired');
  localStorage.setItem('token_expiry', '1');
  try {
    const error = { response: { status: 401 } };
    await expect(rejectResponse(error)).rejects.toBe(error);
    expect(localStorage.getItem('spotify_access_token')).toBeNull();
    expect(localStorage.getItem('token_expiry')).toBeNull();
    expect(reload).toHaveBeenCalledTimes(1);

    await expect(rejectResponse({ response: { status: 500 } })).rejects.toBeTruthy();
    expect(reload).toHaveBeenCalledTimes(1);
  } finally {
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  }
});
