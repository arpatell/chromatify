import { buildThermalStops, contrastRatio, GROUND, motionBudget, readableOn, seedFromColors } from './thermal';
import type { RGB } from '../types';

const hex = (rgb: RGB) => `#${rgb.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
const lum = ([r, g, b]: RGB) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

describe('buildThermalStops', () => {
  test('runs from the ground through the palette to a pale core', () => {
    const stops = buildThermalStops(['#f87163', '#3a2a8f', '#cdf564']);
    expect(stops).toHaveLength(6);
    expect(stops[0]).toEqual(GROUND);
    expect(hex(stops[2])).toBe('#3a2a8f');
    expect(hex(stops[3])).toBe('#f87163');
    expect(lum(stops[5])).toBeGreaterThan(lum(stops[4]));
    expect(lum(stops[4])).toBeGreaterThan(lum(stops[2]));
  });

  test('is built from the listener colors, not a fixed palette', () => {
    expect(buildThermalStops(['#ff0000', '#00ff00'])).not.toEqual(buildThermalStops(['#0000ff', '#ffff00']));
  });

  test('ignores invalid colors and still returns a full ramp', () => {
    expect(buildThermalStops(['nope', '#zzzzzz'])).toHaveLength(6);
    expect(buildThermalStops([])).toHaveLength(6);
  });
});

describe('readableOn', () => {
  test.each(['#0a0323', '#45178e', '#001344', '#000000'])('lifts %s until it passes 4.5:1 on the ground', (color) => {
    const lifted = readableOn(color);
    const rgb = [1, 3, 5].map((i) => parseInt(lifted.slice(i, i + 2), 16)) as RGB;
    expect(contrastRatio(rgb, GROUND)).toBeGreaterThanOrEqual(4.5);
  });

  test('leaves colors that already read untouched', () => {
    expect(readableOn('#cdf564')).toBe('#cdf564');
    expect(readableOn('#f87163')).toBe('#f87163');
  });
});

test('each palette keeps a stable field shape', () => {
  expect(seedFromColors(['#aa0000', '#00aa00'])).toBe(seedFromColors(['#AA0000', '#00AA00']));
  expect(seedFromColors(['#aa0000'])).not.toBe(seedFromColors(['#00aa00']));
});

describe('motionBudget', () => {
  const matchMedia = window.matchMedia;
  afterEach(() => { window.matchMedia = matchMedia; });
  const stub = (reduce: boolean) => {
    window.matchMedia = ((query: string) => ({ matches: reduce && query.includes('reduce') })) as unknown as typeof window.matchMedia;
  };

  test('reduced motion means a still field', () => {
    stub(true);
    expect(motionBudget()).toBe(0);
  });

  test('weak devices animate at a lower frame rate', () => {
    stub(false);
    const cores = jest.spyOn(navigator, 'hardwareConcurrency', 'get').mockReturnValue(2);
    expect(motionBudget()).toBe(12);
    cores.mockReturnValue(12);
    expect(motionBudget()).toBe(24);
    cores.mockRestore();
  });
});
