/** An sRGB color as three 0-255 channels. */
export type RGB = [number, number, number];

/** A `#rrggbb` color string. */
export type Hex = string;

/** Spotify's listening windows for top-item endpoints. */
export type TimeRange = 'short_term' | 'medium_term' | 'long_term';

export type ColorMode = 'light' | 'dark';

export interface SpotifyImage {
  url: string;
  width?: number | null;
  height?: number | null;
}

export interface SpotifyArtist {
  name: string;
  id?: string;
}

/** The subset of a Spotify track object the app reads. */
export interface Track {
  id: string;
  name: string;
  artists?: SpotifyArtist[];
  album?: { images?: SpotifyImage[] };
  external_urls?: { spotify?: string };
}

/** A generated or shared aura, everything the dashboard and share card render. */
export interface AuraResult {
  auraColor: Hex;
  auraName: string;
  timeRange: TimeRange;
  top3Colors: Hex[];
  top3Names?: string[];
  topSongs: Track[];
  ownerName?: string;
  createdAt?: string;
  songColors?: Record<string, Hex>;
}

export type Notify = (message: string) => void;
