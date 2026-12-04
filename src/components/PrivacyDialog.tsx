import { Dialog, DialogContent, DialogTitle } from '@mui/material';
import Icon from './Icon';

interface PrivacyDialogProps {
  open: boolean;
  onClose: () => void;
}

const POINTS: Array<{ title: string; body: string }> = [
  {
    title: 'We don’t collect your data.',
    body: 'Chromatify has no accounts, no database and no server of its own. Everything runs in your browser and talks directly to Spotify.',
  },
  {
    title: 'Sign-in happens on Spotify.',
    body: 'You log in on Spotify’s own page, so Chromatify never sees your password. It asks for one permission only: reading your top tracks.',
  },
  {
    title: 'Your access stays on this device.',
    body: 'Spotify’s access token is kept in this browser and expires after an hour. Disconnect removes it immediately.',
  },
  {
    title: 'Share links hold only what’s on your card.',
    body: 'The aura, its colors, up to five track titles and artists, your Spotify display name and the date. Anyone with the link can see those.',
  },
  {
    title: 'Color names use hex codes only.',
    body: 'To name your swatches, color values like #E85D75 are sent to Color.pizza. Nothing about you or your music goes with them.',
  },
  {
    title: 'Analytics are anonymous page counts.',
    body: 'Vercel Analytics records which pages load, with link details and sign-in codes stripped first. No cookies, no profiles.',
  },
];

export default function PrivacyDialog({ open, onClose }: PrivacyDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" className="app-dialog privacy-dialog" aria-labelledby="privacy-title">
      <DialogTitle id="privacy-title" component="div"><div className="dialog-heading"><h2>Privacy</h2><button type="button" className="icon-button" onClick={onClose} aria-label="Close privacy"><Icon name="close" /></button></div></DialogTitle>
      <DialogContent>
        <ul className="privacy-list">
          {POINTS.map((point) => <li key={point.title}><strong>{point.title}</strong><p>{point.body}</p></li>)}
        </ul>
        <p className="privacy-revoke">You can remove Chromatify’s access at any time from <a href="https://www.spotify.com/account/apps/" target="_blank" rel="noopener noreferrer">your Spotify account’s Apps page<Icon name="external" size={14} /></a>.</p>
      </DialogContent>
    </Dialog>
  );
}
