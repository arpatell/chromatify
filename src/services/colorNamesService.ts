import convert from 'color-convert';
import vocabulary from '../data/abstractColorVocabulary.json';
import type { Hex } from '../types';

type Lab = [number, number, number];
interface CatalogEntry {
  name: string;
  lab: Lab;
}
interface ProviderColor {
  requestedHex?: unknown;
  name?: unknown;
}

// Only hex values are sent to Color.pizza. Never send Spotify or account data.
const names = new Map<Hex, string>();
const pending = new Map<string, Promise<void>>();
const abstractWords = new Set<string>(vocabulary);
let catalogPromise: Promise<CatalogEntry[]> | undefined;
const normalize = (value: unknown): Hex | null => typeof value === 'string' && /^#?[0-9a-f]{6}$/i.test(value.trim()) ? `#${value.trim().replace('#', '').toUpperCase()}` : null;

export const getCachedColorName = (color: string): string | undefined => {
  const hex = normalize(color);
  return hex ? names.get(hex) : undefined;
};

/** True when every word of a name is in the vetted, non-food vocabulary. */
export const isAbstractColorName = (name: unknown): name is string => {
  if (typeof name !== 'string' || !name.trim() || name.length > 100) return false;
  const words = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z]+/g);
  return Boolean(words?.length && words.every((word) => abstractWords.has(word)));
};

async function closestAbstractName(hex: Hex): Promise<string> {
  // Lazy-load a broad, vetted subset of the same provider's full catalog.
  if (!catalogPromise) catalogPromise = import('../data/abstractColorNames.json').then(({ default: catalog }) => (catalog as Array<[string, string]>).map(([name, color]) => ({ name, lab: convert.hex.lab.raw(color.slice(1)) as Lab })));
  const catalog = await catalogPromise;
  const lab = convert.hex.lab.raw(hex.slice(1));
  let closest: string | undefined;
  let bestDistance = Infinity;
  catalog.forEach((entry) => {
    const distance = entry.lab.reduce((sum, channel, index) => sum + (channel - lab[index]) ** 2, 0);
    if (distance < bestDistance) { bestDistance = distance; closest = entry.name; }
  });
  return closest || hex;
}

const cacheName = (hex: Hex, name: string): void => {
  names.set(hex, name);
  if (names.size > 256) {
    const oldest = names.keys().next().value;
    if (oldest !== undefined) names.delete(oldest);
  }
};

/**
 * Human names for hex colors, in input order. Asks Color.pizza in one batched request,
 * then falls back to the nearest local catalog color so naming also works offline.
 */
export async function getColorNames(colors: readonly unknown[]): Promise<string[]> {
  const normalized = colors.map(normalize);
  const missing = [...new Set(normalized.filter((hex): hex is Hex => Boolean(hex) && !names.has(hex as Hex)))].sort();
  if (missing.length) {
    const key = missing.join(',');
    if (!pending.has(key)) {
      const request = (async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          const response = await fetch(`https://api.color.pizza/v1/?values=${missing.map((hex) => hex.slice(1)).join(',')}`, {
            signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
          });
          if (!response.ok) return;
          const data: { colors?: unknown } = await response.json();
          if (!Array.isArray(data.colors)) return;
          data.colors.forEach(({ requestedHex, name }: ProviderColor) => {
            const hex = normalize(requestedHex);
            if (hex && missing.includes(hex) && isAbstractColorName(name)) {
              cacheName(hex, name.trim());
            }
          });
        } catch {
          // The local provider catalog also supports offline naming.
        } finally {
          clearTimeout(timer);
          await Promise.all(missing.filter((hex) => !names.has(hex)).map(async (hex) => {
            try { cacheName(hex, await closestAbstractName(hex)); }
            catch { /* Keep the exact hex if the catalog chunk is unavailable too. */ }
          }));
        }
      })();
      pending.set(key, request);
      request.finally(() => pending.delete(key));
    }
    await pending.get(key);
  }
  return normalized.map((hex) => (hex && names.get(hex)) || hex || 'Unknown');
}
