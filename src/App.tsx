import { useEffect, useState, type CSSProperties } from 'react';
import { ThemeProvider, CssBaseline, Snackbar } from '@mui/material';
import { Analytics } from '@vercel/analytics/react';
import { useSpotifyAuth } from './hooks/useSpotifyAuth';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import { appTheme } from './theme';
import { readSharedAura } from './utils/sharing';
import AppHeader from './components/AppHeader';
import SupportDialog from './components/SupportDialog';
import PrivacyDialog from './components/PrivacyDialog';
import ThermalField from './components/ThermalField';
import { BRAND_STOPS } from './services/thermal';
import { SpotifyAttribution } from './components/AuraSleeve';
import Icon from './components/Icon';
import { sanitizeAnalyticsEvent } from './utils/analytics';

// The page-wide field uses the chrome palette; aura cards use each listener's own colors.
// Seeds the backdrop's shape; its bands are the orb logo's ramp.
const BACKDROP_COLORS = ['#5b49d6', '#7c8df0', '#f87163'];

const App = () => {
  const accessToken = useSpotifyAuth();
  const [supportOpen, setSupportOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [notice, setNotice] = useState<{ message: string; key: number } | null>(null);
  const [sharedAura, setSharedAura] = useState(() => readSharedAura(window.location.search));
  // The home screen can be shown while signed in (from the wordmark); Connect then returns to the generator.
  const [home, setHome] = useState(false);
  const notify = (message: string) => setNotice({ message, key: Date.now() });
  const showLogin = home || (!accessToken && !sharedAura);

  useEffect(() => {
    const restore = (event: PopStateEvent) => {
      setHome(Boolean((event.state as { home?: boolean } | null)?.home));
      setSharedAura(readSharedAura(window.location.search));
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  const goHome = () => {
    window.history.pushState({ home: true }, '', '/');
    setSharedAura(null);
    setHome(true);
  };
  const continueToApp = () => {
    window.history.pushState(null, '', '/');
    setHome(false);
  };

  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <div className="app-grain" style={{ '--grain': `url(${process.env.PUBLIC_URL}/grain.png)` } as CSSProperties} aria-hidden="true" />
      <div className={`app-backdrop${showLogin ? '' : ' app-backdrop--quiet'}`} aria-hidden="true"><ThermalField colors={BACKDROP_COLORS} stops={BRAND_STOPS} layout="backdrop" resolution={0.25} /></div>
      <div className="app-shell">
        <a className="skip-link" href="#main-content">Skip to content</a>
        <AppHeader onSupport={() => setSupportOpen(true)} onHome={goHome} connected={Boolean(accessToken)} />
        {showLogin ? <Login onContinue={continueToApp} /> : <Dashboard accessToken={accessToken} sharedAura={sharedAura} notify={notify} />}
        <footer className="app-footer"><SpotifyAttribution /><div className="footer-links"><button type="button" className="footer-link" onClick={() => setPrivacyOpen(true)}>Privacy</button><a className="icon-button" href="https://github.com/arpatell/Chromatify" target="_blank" rel="noopener noreferrer" aria-label="Chromatify on GitHub" title="View on GitHub"><Icon name="github" size={18} /></a></div></footer>
      </div>
      <SupportDialog open={supportOpen} onClose={() => setSupportOpen(false)} notify={notify} />
      <PrivacyDialog open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      <Snackbar key={notice?.key} open={Boolean(notice)} autoHideDuration={5000} onClose={() => setNotice(null)} message={notice?.message} action={<button type="button" className="icon-button icon-button--ink" onClick={() => setNotice(null)} aria-label="Dismiss message"><Icon name="close" size={18} /></button>} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} sx={{ bottom: { xs: 'calc(88px + env(safe-area-inset-bottom))', sm: 24 } }} />
      <Analytics beforeSend={sanitizeAnalyticsEvent} />
    </ThemeProvider>
  );
};

export default App;
