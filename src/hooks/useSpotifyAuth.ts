import { useState, useEffect } from 'react';
import axios from 'axios';
import { CLIENT_ID, REDIRECT_URI } from '../config/spotify';

const TOKEN_KEY = 'spotify_access_token';
const EXPIRY_KEY = 'token_expiry';
const VERIFIER_KEY = 'spotify_pkce_verifier';

interface TokenResponse {
  access_token: string;
  expires_in?: number;
}

/** The stored access token if it hasn't expired; an expired one is cleared. */
export const readStoredToken = (): string | null => {
  const token = localStorage.getItem(TOKEN_KEY);
  const expiry = localStorage.getItem(EXPIRY_KEY);
  if (!token || !expiry || Date.now() > parseInt(expiry, 10)) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EXPIRY_KEY);
    return null;
  }
  return token;
};

/**
 * The current Spotify access token, or null. On the OAuth callback it exchanges
 * the `code` for a token using the stored PKCE verifier.
 */
export const useSpotifyAuth = (): string | null => {
  const [accessToken, setAccessToken] = useState<string | null>(readStoredToken);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('code');
    const codeVerifier = localStorage.getItem(VERIFIER_KEY);

    if (code) {
      // A browser client exchanges codes with PKCE, never a client secret.
      if (!codeVerifier) {
        window.location.replace('/');
        return;
      }
      const body = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: REDIRECT_URI,
        client_id: CLIENT_ID,
        code_verifier: codeVerifier,
      });

      axios.post<TokenResponse>('https://accounts.spotify.com/api/token', body, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then((response) => {
        const token = response.data.access_token;
        const expiresInMs = (response.data.expires_in || 3600) * 1000;
        localStorage.setItem(EXPIRY_KEY, String(Date.now() + expiresInMs));
        localStorage.setItem(TOKEN_KEY, token);
        localStorage.removeItem(VERIFIER_KEY);
        setAccessToken(token);
        window.history.pushState({}, '', '/');
      }).catch(() => {
        localStorage.removeItem(VERIFIER_KEY);
        window.location.assign('/');
      });
    }
  }, []);

  return accessToken;
};
