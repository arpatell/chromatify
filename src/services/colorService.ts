import ColorThief from 'colorthief';
import convert from 'color-convert';
import type { Hex, RGB } from '../types';

export const DEFAULT_VIBRANT_COLOR: RGB = [116, 96, 255];

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

const hueDistance = (h1: number, h2: number): number => {
  const diff = Math.abs(h1 - h2);
  return Math.min(diff, 360 - diff);
};

const toHsl = (rgbColor: RGB): RGB => convert.rgb.hsl(rgbColor);

const getChannelSpread = (rgbColor: RGB): number => Math.max(...rgbColor) - Math.min(...rgbColor);

export const isRgb = (value: unknown): value is RGB => Array.isArray(value) && value.length === 3;

const isLowQualityColor = (rgbColor: RGB): boolean => {
  const [, saturation, lightness] = toHsl(rgbColor);
  const channelSpread = getChannelSpread(rgbColor);
  return saturation < 26 || lightness < 17 || lightness > 88 || channelSpread < 18;
};

const getVibrancyScore = (rgbColor: RGB): number => {
  const [, saturation, lightness] = toHsl(rgbColor);
  const channelSpread = getChannelSpread(rgbColor);
  const balancedLightness = 1 - Math.abs(lightness - 56) / 56;
  return saturation * 1.65 + channelSpread * 0.55 + balancedLightness * 42;
};

interface RankedColor {
  rgb: RGB;
  score: number;
  hsl: RGB;
}

const getDistinctColors = (colors: RGB[], limit = 3): RGB[] => {
  const ranked: RankedColor[] = colors
    .map((rgb) => ({ rgb, score: getVibrancyScore(rgb), hsl: toHsl(rgb) }))
    .sort((a, b) => b.score - a.score);

  const selected: RankedColor[] = [];
  for (const entry of ranked) {
    const isDistinct = selected.every((existing) => {
      const hueGap = hueDistance(existing.hsl[0], entry.hsl[0]);
      const satGap = Math.abs(existing.hsl[1] - entry.hsl[1]);
      const lightGap = Math.abs(existing.hsl[2] - entry.hsl[2]);
      return hueGap > 22 || satGap > 12 || lightGap > 12;
    });

    if (isDistinct) {
      selected.push(entry);
    }
    if (selected.length === limit) {
      break;
    }
  }

  if (selected.length < limit) {
    for (const entry of ranked) {
      if (selected.find((existing) => existing.rgb.join(',') === entry.rgb.join(','))) {
        continue;
      }
      selected.push(entry);
      if (selected.length === limit) {
        break;
      }
    }
  }

  return selected.map((entry) => entry.rgb);
};

/** Order colors by vibrancy, dropping washed-out, near-black and near-white picks when anything better exists. */
const scorePalette = (palette: readonly unknown[]): RGB[] => {
  const candidates = palette.filter(isRgb);
  if (!candidates.length) {
    return [];
  }

  const colorfulCandidates = candidates.filter((color) => !isLowQualityColor(color));
  const effectivePool = colorfulCandidates.length ? colorfulCandidates : candidates;

  return effectivePool
    .map((rgb) => ({ rgb, score: getVibrancyScore(rgb) }))
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.rgb);
};

/** The most vibrant color in an album cover, or a default violet if the image can't be read. */
export const extractColor = async (url: string): Promise<RGB> => {
  try {
    const image = new Image();
    image.crossOrigin = 'Anonymous';
    image.src = url;

    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
    });

    const colorThief = new ColorThief();
    const palette = colorThief.getPalette(image, 10, 5) || [];
    const rankedPalette = scorePalette(palette);

    if (rankedPalette.length > 0) {
      return rankedPalette[0];
    }

    const fallbackColor = colorThief.getColor(image);
    return fallbackColor || DEFAULT_VIBRANT_COLOR;
  } catch (error) {
    console.error('Error extracting color:', error);
    return DEFAULT_VIBRANT_COLOR;
  }
};

/** Blend song colors into one aura: a weighted circular hue mean, kept saturated and mid-light. */
export const calculateAuraColor = (songColors: readonly unknown[] | null | undefined): RGB => {
  if (!songColors?.length) {
    return DEFAULT_VIBRANT_COLOR;
  }

  const vividColors = scorePalette(songColors).slice(0, 6);
  if (!vividColors.length) {
    return DEFAULT_VIBRANT_COLOR;
  }

  let hueX = 0;
  let hueY = 0;
  let satSum = 0;
  let lightnessSum = 0;
  let totalWeight = 0;

  vividColors.forEach((rgbColor) => {
    const [hue, saturation, lightness] = toHsl(rgbColor);
    const vibrancyWeight = Math.max(0.1, getVibrancyScore(rgbColor) / 100);
    const saturationWeight = Math.pow(saturation / 100, 1.22);
    const lightnessBalance = clamp(1 - Math.abs(lightness - 56) / 60, 0.2, 1);
    const weight = vibrancyWeight * saturationWeight * lightnessBalance;

    const hueRadians = (hue * Math.PI) / 180;
    hueX += Math.cos(hueRadians) * weight;
    hueY += Math.sin(hueRadians) * weight;
    satSum += saturation * weight;
    lightnessSum += lightness * weight;
    totalWeight += weight;
  });

  if (!totalWeight) {
    return DEFAULT_VIBRANT_COLOR;
  }

  const blendedHue = (Math.atan2(hueY, hueX) * 180) / Math.PI;
  const normalizedHue = Math.round((blendedHue + 360) % 360);
  const blendedSat = clamp(Math.round((satSum / totalWeight) * 1.12), 58, 95);
  const blendedLightness = clamp(Math.round((lightnessSum / totalWeight) * 0.98 + 4), 42, 69);

  return convert.hsl.rgb([normalizedHue, blendedSat, blendedLightness]);
};

export const getTop3Colors = async (songColors: RGB[] | null | undefined): Promise<RGB[]> => {
  if (!songColors?.length) {
    return [];
  }
  return getDistinctColors(songColors, 3);
};

export const arrayToHex = (rgbColor: readonly number[] | null | undefined): Hex => {
  if (!rgbColor) {
    return '';
  }
  return `#${rgbColor
    .map((channelValue) => {
      const bounded = clamp(Math.round(channelValue), 0, 255);
      const hex = bounded.toString(16);
      return hex.length === 1 ? `0${hex}` : hex;
    })
    .join('')}`;
};
