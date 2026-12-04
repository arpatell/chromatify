import axios from 'axios';
import { DEFAULT_VIBRANT_COLOR, extractColor } from './colorService';
import type { RGB, TimeRange, Track } from '../types';

const api = axios.create({
  baseURL: 'https://api.spotify.com/v1/',
});

const TIME_RANGE_WINDOW_DAYS: Record<TimeRange, number> = {
  short_term: 30,
  medium_term: 180,
  long_term: 3650,
};

const RECENTLY_PLAYED_PAGE_SIZE = 50;
const MAX_RECENTLY_PLAYED_PAGES = 20;

interface RecentlyPlayedItem {
  played_at?: string;
  track?: { id?: string | null } | null;
}

// An expired token can't be refreshed in the browser, so drop it and return to login.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      localStorage.removeItem('spotify_access_token');
      localStorage.removeItem('token_expiry');
      window.location.reload();
    }
    return Promise.reject(error);
  }
);

const authHeaders = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` });

export const fetchTopSongs = async (accessToken: string, timeRange: TimeRange): Promise<Track[]> => {
  const response = await api.get<{ items: Track[] }>('/me/top/tracks', {
    headers: authHeaders(accessToken),
    params: {
      time_range: timeRange,
      limit: 12,
    },
  });
  return response.data.items;
};

const getRangeCutoffTimestamp = (timeRange: TimeRange): number => {
  const days = TIME_RANGE_WINDOW_DAYS[timeRange] || TIME_RANGE_WINDOW_DAYS.short_term;
  return Date.now() - days * 24 * 60 * 60 * 1000;
};

/**
 * Count plays of each top track inside the time range by paging back through
 * recently-played history. Needs the user-read-recently-played scope.
 */
export const getSongListenCounts = async (
  accessToken: string,
  songs: Track[],
  timeRange: TimeRange
): Promise<Record<string, number>> => {
  const trackIds = songs.map((song) => song.id).filter(Boolean);
  const listenCounts: Record<string, number> = Object.fromEntries(trackIds.map((id) => [id, 0]));
  const cutoffTimestamp = getRangeCutoffTimestamp(timeRange);

  if (!trackIds.length) {
    return listenCounts;
  }

  let beforeCursor = Date.now();
  let page = 0;
  let shouldContinue = true;

  while (shouldContinue && page < MAX_RECENTLY_PLAYED_PAGES) {
    const response = await api.get<{ items?: RecentlyPlayedItem[] }>('/me/player/recently-played', {
      headers: authHeaders(accessToken),
      params: {
        limit: RECENTLY_PLAYED_PAGE_SIZE,
        before: beforeCursor,
      },
    });

    const items = response?.data?.items || [];
    if (!items.length) {
      break;
    }

    let oldestInPage = Number.MAX_SAFE_INTEGER;

    items.forEach((item) => {
      const playedTrackId = item?.track?.id;
      const playedAt = item?.played_at ? Date.parse(item.played_at) : NaN;

      if (!Number.isNaN(playedAt) && playedAt < oldestInPage) {
        oldestInPage = playedAt;
      }

      if (Number.isNaN(playedAt) || playedAt < cutoffTimestamp) {
        return;
      }

      if (playedTrackId && Object.prototype.hasOwnProperty.call(listenCounts, playedTrackId)) {
        listenCounts[playedTrackId] += 1;
      }
    });

    if (oldestInPage <= cutoffTimestamp) {
      shouldContinue = false;
    }

    if (!Number.isFinite(oldestInPage) || oldestInPage <= 0) {
      break;
    }

    beforeCursor = oldestInPage;
    page += 1;
  }

  return listenCounts;
};

/** One representative color per track, from its largest album image. */
export const getSongColors = async (songs: Track[]): Promise<RGB[]> =>
  Promise.all(songs.map(async (song) => {
    const imageUrl = song?.album?.images?.[0]?.url;
    return imageUrl ? extractColor(imageUrl) : DEFAULT_VIBRANT_COLOR;
  }));
