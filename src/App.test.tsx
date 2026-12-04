import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

// Jest 27 can't resolve package "exports" subpaths, so this mock stands in for the module entirely.
jest.mock('@vercel/analytics/react', () => ({ Analytics: () => null }), { virtual: true });
jest.mock('html2canvas', () => jest.fn());
jest.mock('./services/colorNamesService', () => ({
  getColorNames: async (colors: string[]) => colors.map(() => 'Lilac'),
  getCachedColorName: () => undefined,
}));

const originalLocation = window.location;
const visit = (search: string) => {
  Object.defineProperty(window, 'location', { configurable: true, value: { ...originalLocation, search, origin: 'https://chromatify.example' } });
};

// The palette names resolve asynchronously; waiting for them keeps updates inside act().
const paletteNamesSettled = () => screen.findAllByText('Lilac');

beforeEach(() => {
  localStorage.clear();
  visit('');
});
afterAll(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
});

test('signed-out visitors see the Spotify connect screen with a sample aura', async () => {
  render(<App />);
  await paletteNamesSettled();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Discover your musical aura.');
  expect(screen.getByRole('button', { name: 'Connect Spotify' })).toBeEnabled();
  expect(screen.getByLabelText('Top three colors')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Disconnect' })).not.toBeInTheDocument();
});

test('a shared aura link opens the shared view without signing in', async () => {
  visit('?aura=ac86ed&aura_name=Velvet%20Echo&owner=Alex&range=long_term&palette=ac86ed-ed997e&songs=%5B%7B%22name%22%3A%22First%22%2C%22artist%22%3A%22Band%22%7D%5D');
  render(<App />);
  expect(await screen.findByRole('heading', { level: 1, name: 'Alex’s Chromatify' })).toBeInTheDocument();
  expect(screen.getAllByText('Velvet').length).toBeGreaterThan(0);
  expect(screen.getAllByText('First').length).toBeGreaterThan(0);
  expect(screen.getByRole('link', { name: 'Make your aura' })).toHaveAttribute('href', '/');
  await paletteNamesSettled();
});

test('a stored, unexpired token goes straight to the generator', () => {
  localStorage.setItem('spotify_access_token', 'token');
  localStorage.setItem('token_expiry', String(Date.now() + 60_000));
  render(<App />);
  expect(screen.getByRole('button', { name: 'Generate my aura' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Disconnect' })).toBeInTheDocument();
});

test('the wordmark returns a signed-in listener to the home screen, and Connect goes straight back', async () => {
  localStorage.setItem('spotify_access_token', 'token');
  localStorage.setItem('token_expiry', String(Date.now() + 60_000));
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: 'Chromatify home' }));
  await paletteNamesSettled();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Discover your musical aura.');
  expect(screen.getByRole('button', { name: 'Disconnect' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Connect Spotify' }));
  expect(screen.getByRole('button', { name: 'Generate my aura' })).toBeInTheDocument();
});

test('the wordmark leaves a shared aura for the home screen', async () => {
  visit('?aura=ac86ed&aura_name=Velvet%20Echo&owner=Alex&range=long_term&palette=ac86ed-ed997e&songs=%5B%7B%22name%22%3A%22First%22%2C%22artist%22%3A%22Band%22%7D%5D');
  render(<App />);
  await screen.findByRole('heading', { level: 1, name: 'Alex’s Chromatify' });
  fireEvent.click(screen.getByRole('link', { name: 'Chromatify home' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Discover your musical aura.' })).toBeInTheDocument();
  await paletteNamesSettled();
});

test('an expired token is discarded', async () => {
  localStorage.setItem('spotify_access_token', 'token');
  localStorage.setItem('token_expiry', String(Date.now() - 1));
  render(<App />);
  await paletteNamesSettled();
  expect(screen.getByRole('button', { name: 'Connect Spotify' })).toBeInTheDocument();
  expect(localStorage.getItem('spotify_access_token')).toBeNull();
});

test('the footer privacy link explains what is and is not collected', async () => {
  render(<App />);
  await paletteNamesSettled();
  fireEvent.click(screen.getByRole('button', { name: 'Privacy' }));
  const dialog = await screen.findByRole('dialog', { name: 'Privacy' });
  expect(dialog).toHaveTextContent('We don’t collect your data.');
  expect(dialog).toHaveTextContent('Sign-in happens on Spotify.');
  expect(screen.getByRole('link', { name: /Apps page/ })).toHaveAttribute('href', 'https://www.spotify.com/account/apps/');
});

test('the app is dark-only, with no theme toggle', async () => {
  render(<App />);
  await paletteNamesSettled();
  expect(screen.queryByRole('button', { name: /Switch to (light|dark) mode/ })).not.toBeInTheDocument();
});
