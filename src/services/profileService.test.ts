import axios from 'axios';
import { fetchDisplayName } from './profileService';

jest.mock('axios', () => ({ get: jest.fn() }));
const get = axios.get as jest.Mock;
beforeEach(() => jest.clearAllMocks());

test('extracts only the public display name from the authenticated Spotify profile', async () => {
  get.mockResolvedValue({ data: { display_name: '  Zoë  O’Connor 🎧  ', email: 'private@example.com', id: 'private-user-id' } });
  expect(await fetchDisplayName('test-token')).toBe('Zoë O’Connor 🎧');
  expect(get).toHaveBeenCalledWith('https://api.spotify.com/v1/me', {
    headers: { Authorization: 'Bearer test-token' }, timeout: 5000,
  });
});

test('profile failure or unavailable names fall back without blocking the aura', async () => {
  get.mockRejectedValueOnce(new Error('Profile unavailable'));
  expect(await fetchDisplayName('test-token')).toBe('');
  get.mockResolvedValueOnce({ data: { display_name: null } });
  expect(await fetchDisplayName('test-token')).toBe('');
});

test('does not request a profile for public visitors', async () => {
  expect(await fetchDisplayName(null)).toBe('');
  expect(get).not.toHaveBeenCalled();
});
