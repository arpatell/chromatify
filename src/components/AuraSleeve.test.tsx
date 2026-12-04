import { render, screen } from '@testing-library/react';
import { ColorPalette, SAMPLE_AURA, SAMPLE_PALETTE, AuraExportCard } from './AuraSleeve';
import { arrayToHex, calculateAuraColor } from '../services/colorService';
import { getColorNames } from '../services/colorNamesService';
import type { AuraResult } from '../types';

jest.mock('../services/colorNamesService', () => ({ getColorNames: jest.fn(), getCachedColorName: () => undefined }));
const mockedGetColorNames = getColorNames as jest.Mock;

test('homepage preview uses the generated aura hex rather than its first swatch', () => {
  expect(SAMPLE_AURA.auraColor).toBe(arrayToHex(calculateAuraColor(SAMPLE_PALETTE)));
  expect(SAMPLE_AURA.auraColor).not.toBe(SAMPLE_AURA.top3Colors[0]);
});

test('export cards retain the original creator name and creation date', async () => {
  mockedGetColorNames.mockResolvedValue(['Violet']);
  const result: AuraResult = { ...SAMPLE_AURA, ownerName: 'Alex', createdAt: '2026-10-21T10:00:00.000Z', top3Colors: ['#ac86ed'], topSongs: [] };
  const { container } = render(<AuraExportCard result={result} />);
  expect(screen.getByText('Alex’s aura')).toBeTruthy();
  expect(container.querySelector('time')?.getAttribute('dateTime')).toBe(result.createdAt);
  expect(await screen.findByText('Violet')).toBeTruthy();
});

test('current provider names replace old labels without changing swatch hex values', async () => {
  mockedGetColorNames.mockResolvedValue(['Dover Grey', 'Tin', 'Indian Reed']);
  const result = { top3Colors: ['#838484', '#8f8f8f', '#a37060'], top3Names: ['Lush Aqua', 'Lush Coral', 'Lush Coral'] };
  const { container } = render(<ColorPalette result={result} />);
  expect(await screen.findByText('Dover Grey')).toBeTruthy();
  expect(screen.getByText('Tin')).toBeTruthy();
  expect(screen.getByText('Indian Reed')).toBeTruthy();
  expect(screen.queryByText(/Lush/)).toBeNull();
  expect(screen.getByText('#838484')).toBeTruthy();
  expect(container.querySelector<HTMLElement>('.color-swatch')?.style.background).toBe('rgb(131, 132, 132)');
});

test('swatch names are set in their own color, lifted until they read on the dark ground', async () => {
  mockedGetColorNames.mockResolvedValue(['Ink', 'Coral']);
  render(<ColorPalette result={{ top3Colors: ['#0a0323', '#f87163'] }} />);
  const dark = await screen.findByText('Ink');
  const coral = screen.getByText('Coral');
  expect(dark.style.color).not.toBe('rgb(10, 3, 35)');
  expect(coral.style.color).toBe('rgb(248, 113, 99)');
});

test('copyable swatches announce their name and hex', async () => {
  mockedGetColorNames.mockResolvedValue(['Coral']);
  const onCopy = jest.fn();
  render(<ColorPalette result={{ top3Colors: ['#f87163'] }} onCopy={onCopy} />);
  (await screen.findByRole('button', { name: 'Copy Coral #f87163' })).click();
  expect(onCopy).toHaveBeenCalledWith('#f87163');
});
