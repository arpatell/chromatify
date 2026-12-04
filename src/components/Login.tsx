import { useState } from 'react';
import { getSpotifyAuthUrl } from '../config/spotify';
import { readStoredToken } from '../hooks/useSpotifyAuth';
import { AuraSleeve, ColorPalette, SAMPLE_AURA } from './AuraSleeve';
import { WRAPPED_STOPS } from '../services/thermal';
import Icon from './Icon';

interface LoginProps {
  /** Return to the generator; used when the stored Spotify token is still valid. */
  onContinue: () => void;
}

export default function Login({ onContinue }: LoginProps) {
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState('');
  const handleLogin = async () => {
    if (readStoredToken()) { onContinue(); return; }
    setIsConnecting(true); setError('');
    try { window.location.assign(await getSpotifyAuthUrl()); }
    catch { setError('Spotify couldn’t open. Please try again.'); setIsConnecting(false); }
  };
  return (
    <main id="main-content" className="login-layout">
      <div className="login-copy"><h1>Discover your musical aura.</h1><p className="login-description">Chromatify pulls the colors from the album covers of your most-played songs and blends them into one aura.</p><button type="button" className="button button-primary connect-button" onClick={handleLogin} disabled={isConnecting}>{isConnecting ? 'Connecting…' : 'Connect Spotify'}<Icon name="arrow" size={20} /></button>{error && <p className="inline-error" role="alert">{error}</p>}</div>
      <div className="login-preview"><div className="preview-caption"><span>Example aura</span><Icon name="arrow" size={18} /></div><AuraSleeve result={SAMPLE_AURA} stops={WRAPPED_STOPS} /><ColorPalette result={SAMPLE_AURA} /></div>
    </main>
  );
}
