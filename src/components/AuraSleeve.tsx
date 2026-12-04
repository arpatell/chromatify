import { useEffect, useState, type CSSProperties, type Ref } from 'react';
import { getTimeRangeLabel, getCreationDateLabel } from '../utils/sharing';
import { getAuraName } from '../services/auraNaming';
import { getCachedColorName, getColorNames } from '../services/colorNamesService';
import AuraMark from './AuraMark';
import ThermalField from './ThermalField';
import Icon from './Icon';
import { PRODUCTION_SITE_HOST } from '../config/site';
import { calculateAuraColor, arrayToHex } from '../services/colorService';
import { readableOn, renderThermalStill } from '../services/thermal';
import type { AuraResult, Hex, RGB } from '../types';

// The example aura uses Wrapped 2026's thermal colors: rust, green and blue.
export const SAMPLE_PALETTE: RGB[] = [[196, 82, 72], [47, 210, 124], [79, 128, 227]];
const sampleColors = SAMPLE_PALETTE.map(arrayToHex);
const sampleAuraColor = arrayToHex(calculateAuraColor(SAMPLE_PALETTE));

export const SAMPLE_AURA: AuraResult = {
  auraColor: sampleAuraColor, auraName: getAuraName({ auraColor: sampleAuraColor, palette: sampleColors }), timeRange: 'short_term',
  top3Colors: sampleColors,
  top3Names: [], topSongs: [],
};

const fieldColors = (result: Pick<AuraResult, 'top3Colors' | 'auraColor'>): Hex[] =>
  [...(result.top3Colors.length ? result.top3Colors : []), result.auraColor];

/** A still frame for exports: html2canvas copies an <img> reliably, a live WebGL canvas it does not. */
function ThermalStill({ colors }: { colors: Hex[] }) {
  // Same 4:5 shape as the live card, so the exported field is the one people saw on screen.
  const src = renderThermalStill(colors, 560, 700);
  return src
    ? <div className="thermal-field thermal-field--still" style={{ backgroundImage: `url(${src})` }} aria-hidden="true" />
    : <ThermalField colors={colors} still />;
}

interface AuraSleeveProps {
  result: AuraResult;
  compact?: boolean;
  still?: boolean;
  /** Explicit field bands, ground to core (the example aura's Wrapped ramp). */
  stops?: RGB[];
}

export function AuraSleeve({ result, compact = false, still = false, stops }: AuraSleeveProps) {
  const colors = fieldColors(result);
  const style = { '--aura-ink': readableOn(result.auraColor) } as CSSProperties;
  return (
    <div className={`aura-sleeve${compact ? ' aura-sleeve--compact' : ''}${still ? ' aura-sleeve--still' : ''}`} style={style}>
      {still ? <ThermalStill colors={colors} /> : <ThermalField colors={colors} stops={stops} />}
      <div className="sleeve-content">
        <h2 className={`aura-name${result.auraName.split(' ').some((word) => word.length > 8) ? ' aura-name--long' : ''}`}>{result.auraName.split(' ').map((word, index) => <span key={`${word}-${index}`}>{word} </span>)}</h2>
        <div className="sleeve-meta"><span>{result.auraColor.toUpperCase()}</span><span>{getTimeRangeLabel(result.timeRange)}</span></div>
      </div>
    </div>
  );
}

interface ColorPaletteProps {
  result: Pick<AuraResult, 'top3Colors'>;
  onCopy?: (color: Hex) => void;
}

export function ColorPalette({ result, onCopy }: ColorPaletteProps) {
  const key = result.top3Colors.join(',');
  const [resolved, setResolved] = useState<{ key: string; names: string[] }>({ key: '', names: [] });
  useEffect(() => {
    let active = true;
    getColorNames(key.split(',').filter(Boolean)).then((names) => {
      if (active) setResolved({ key, names });
    });
    return () => { active = false; };
  }, [key]);
  return (
    <div className="color-palette" aria-label="Top three colors">
      {result.top3Colors.map((color, index) => {
        const colorName = (resolved.key === key ? resolved.names[index] : getCachedColorName(color)) || 'Finding name...';
        const content = <><span className="color-rank" aria-hidden="true">{index + 1}</span><span className="color-swatch" style={{ background: color }} /><span className="color-details"><span className="color-name" style={{ color: readableOn(color) }}>{colorName}</span><span className="color-hex">{color.toUpperCase()}</span></span>{onCopy && <Icon name="copy" size={18} className="color-copy" />}</>;
        return onCopy
          ? <button type="button" className="palette-color" key={`${color}-${index}`} onClick={() => onCopy(color)} aria-label={`Copy ${colorName} ${color}`} title="Copy color">{content}</button>
          : <div className="palette-color" key={`${color}-${index}`}>{content}</div>;
      })}
    </div>
  );
}

export function SpotifyAttribution() {
  return <span className="spotify-attribution"><span>Made with</span><img src="/spotify-logo-white.png" alt="Spotify" width="70" height="21" /></span>;
}

interface AuraExportCardProps {
  result: AuraResult;
  cardRef?: Ref<HTMLDivElement>;
}

export function AuraExportCard({ result, cardRef }: AuraExportCardProps) {
  const creationDate = getCreationDateLabel(result.createdAt);
  return (
    <div className="export-card" ref={cardRef}>
      <div className="export-grain" style={{ backgroundImage: `url(${process.env.PUBLIC_URL}/grain.png)` }} aria-hidden="true" />
      <div className="export-wordmark"><AuraMark /><span className="export-wordmark-text">Chromatify</span></div>
      <div className="export-intro"><h1>{result.ownerName ? `${result.ownerName}’s aura` : 'Your aura'}</h1>{creationDate && <time dateTime={result.createdAt}>Created {creationDate}</time>}</div>
      <AuraSleeve result={result} compact still />
      <h2 className="export-heading export-heading--colors">Top three colors</h2>
      <ColorPalette result={result} />
      <h2 className="export-heading export-heading--tracks">Top tracks</h2>
      <ol className="export-tracks">
        {result.topSongs.slice(0, 3).map((song, index) => {
          const art = song.album?.images?.[2]?.url || song.album?.images?.[1]?.url || song.album?.images?.[0]?.url;
          return <li className="export-track" key={song.id}><span className="export-track-rank">{index + 1}</span>{art ? <img className="export-track-art" src={art} alt="" width="26" height="26" crossOrigin="anonymous" /> : <span className="export-track-art" style={{ background: result.songColors?.[song.id] || result.top3Colors[index % result.top3Colors.length] }} />}<div><strong>{song.name}</strong><span>{song.artists?.[0]?.name || 'Unknown artist'}</span></div></li>;
        })}
      </ol>
      <div className="export-footer"><span>{PRODUCTION_SITE_HOST}</span><SpotifyAttribution /></div>
    </div>
  );
}
