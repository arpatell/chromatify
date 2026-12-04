import axios from 'axios';
import { normalizeDisplayName } from '../utils/sharing';

/** The user's public Spotify display name, or '' if it is unavailable. */
export async function fetchDisplayName(accessToken: string | null | undefined): Promise<string> {
  if (!accessToken) return '';
  try {
    const { data } = await axios.get<{ display_name?: string | null }>('https://api.spotify.com/v1/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
      timeout: 5000,
    });
    // Only the public display name becomes part of the shareable result.
    return normalizeDisplayName(data?.display_name);
  } catch {
    // A missing profile must not prevent generating or sharing an aura.
    return '';
  }
}
