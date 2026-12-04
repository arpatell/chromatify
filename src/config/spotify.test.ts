import { createHash, webcrypto } from 'crypto';
import { TextEncoder } from 'util';
import { CLIENT_ID, REDIRECT_URI, SCOPES, createPkceChallenge, getSpotifyAuthUrl } from './spotify';

const originalCrypto = window.crypto;
const originalEncoder = global.TextEncoder;

beforeAll(() => {
  // jsdom lacks SubtleCrypto and TextEncoder; Node's are the same Web APIs.
  Object.defineProperty(window, 'crypto', { configurable: true, value: webcrypto });
  Object.defineProperty(global, 'TextEncoder', { configurable: true, value: TextEncoder });
});
afterAll(() => {
  Object.defineProperty(window, 'crypto', { configurable: true, value: originalCrypto });
  Object.defineProperty(global, 'TextEncoder', { configurable: true, value: originalEncoder });
});
beforeEach(() => localStorage.clear());

const sha256Base64Url = (value: string) => createHash('sha256').update(value).digest('base64url');

test('the PKCE challenge is the unpadded base64url SHA-256 of the verifier', async () => {
  const verifier = 'a'.repeat(43) + 'Z9';
  const challenge = await createPkceChallenge(verifier);
  expect(challenge).toBe(sha256Base64Url(verifier));
  expect(challenge).not.toMatch(/[+/=]/);
});

test('the authorize URL requests only the approved scope with an S256 challenge for the stored verifier', async () => {
  const url = new URL(await getSpotifyAuthUrl());
  const verifier = localStorage.getItem('spotify_pkce_verifier');

  expect(url.origin + url.pathname).toBe('https://accounts.spotify.com/authorize');
  expect(url.searchParams.get('client_id')).toBe(CLIENT_ID);
  expect(url.searchParams.get('response_type')).toBe('code');
  expect(url.searchParams.get('redirect_uri')).toBe(REDIRECT_URI);
  expect(url.searchParams.get('scope')).toBe(SCOPES.join(' '));
  expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  expect(verifier).toMatch(/^[A-Za-z0-9]{64}$/);
  expect(url.searchParams.get('code_challenge')).toBe(sha256Base64Url(verifier as string));
});

test('each login attempt gets a fresh verifier', async () => {
  await getSpotifyAuthUrl();
  const first = localStorage.getItem('spotify_pkce_verifier');
  await getSpotifyAuthUrl();
  expect(localStorage.getItem('spotify_pkce_verifier')).not.toBe(first);
});

test('local development redirects to the loopback IP Spotify still allows', () => {
  expect(REDIRECT_URI).toMatch(/^http:\/\/127\.0\.0\.1(:\d+)?\/callback$/);
});
