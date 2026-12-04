import { renderHook } from '@testing-library/react';
import axios from 'axios';
import { useSpotifyAuth } from './useSpotifyAuth';

jest.mock('axios', () => ({ post: jest.fn() }));
const post = axios.post as jest.Mock;
const originalLocation = window.location;
const replace = jest.fn();

beforeAll(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: { search: '?code=public-authorization-code', replace } });
});
afterAll(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
});
beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  post.mockReturnValue(new Promise(() => {}));
});

test('a callback without its PKCE verifier returns to login without exchanging the code', () => {
  renderHook(() => useSpotifyAuth());
  expect(post).not.toHaveBeenCalled();
  expect(replace).toHaveBeenCalledWith('/');
});

test('browser token exchange includes the verifier and never a client secret', () => {
  localStorage.setItem('spotify_pkce_verifier', 'test-verifier');
  renderHook(() => useSpotifyAuth());
  expect(post).toHaveBeenCalledTimes(1);
  const [url, body] = post.mock.calls[0];
  expect(url).toBe('https://accounts.spotify.com/api/token');
  expect(body.get('code_verifier')).toBe('test-verifier');
  expect(body.has('client_secret')).toBe(false);
});
