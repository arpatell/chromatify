import type { MouseEvent } from 'react';
import Icon from './Icon';
import AuraMark from './AuraMark';

interface AppHeaderProps {
  onSupport: () => void;
  /** Show the home screen in place, even when signed in. */
  onHome: () => void;
  connected: boolean;
}

export default function AppHeader({ onSupport, onHome, connected }: AppHeaderProps) {
  const disconnect = () => {
    localStorage.removeItem('spotify_access_token');
    localStorage.removeItem('token_expiry');
    window.location.assign('/');
  };
  const goHome = (event: MouseEvent<HTMLAnchorElement>) => {
    // Modified clicks keep their usual meaning (new tab, new window).
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onHome();
  };
  return (
    <header className="app-header">
      <a className="wordmark" href="/" onClick={goHome} aria-label="Chromatify home"><span className="wordmark-text">Chromatify</span><AuraMark /></a>
      <nav className="header-actions" aria-label="App controls">
        <button type="button" className="icon-button coffee-button" onClick={onSupport} aria-label="Support development" title="Buy me a coffee"><Icon name="coffee" /></button>
        {connected && <button type="button" className="disconnect-button" onClick={disconnect}>Disconnect</button>}
      </nav>
    </header>
  );
}
