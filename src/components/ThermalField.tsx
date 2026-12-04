import { useEffect, useMemo, useRef, useState } from 'react';
import { buildThermalStops, createThermalRenderer, motionBudget, seedFromColors, supportsWebGL, type ThermalLayout } from '../services/thermal';
import type { Hex, RGB } from '../types';

interface ThermalFieldProps {
  colors: Hex[];
  /** Explicit band colors, ground to core, in place of a ramp built from colors. */
  stops?: RGB[];
  layout?: ThermalLayout;
  /** Render one frame and never animate (exports, previews). */
  still?: boolean;
  /** Canvas pixels per CSS pixel. The field is soft, so a fraction of full resolution is enough. */
  resolution?: number;
  className?: string;
}

const MAX_SIDE = 420;

/** Static stand-in when WebGL is missing or the context is lost: the same stops as soft radial pools. */
const fallbackBackground = (stops: RGB[]) => {
  const [, ring, a, b, c, core] = stops.map(([r, g, bl]) => `rgb(${r} ${g} ${bl})`);
  return [
    `radial-gradient(ellipse 60% 45% at 30% 8%, ${core} 0%, ${c} 22%, ${b} 42%, ${a} 60%, ${ring} 76%, transparent 92%)`,
    `radial-gradient(ellipse 50% 40% at 95% 100%, ${c} 0%, ${b} 30%, ${a} 55%, ${ring} 74%, transparent 90%)`,
  ].join(', ');
};

export default function ThermalField({ colors, stops, layout = 'card', still = false, resolution = 0.5, className = '' }: ThermalFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(() => !supportsWebGL());
  const key = colors.join(',');
  const options = useMemo(() => {
    const palette = key.split(',').filter(Boolean);
    return { stops: stops ?? buildThermalStops(palette), seed: seedFromColors(palette), layout, groundAlpha: layout === 'card' ? 1 : 0 };
  }, [key, layout, stops]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || failed) return undefined;
    const renderer = createThermalRenderer(canvas);
    if (!renderer) {
      setFailed(true);
      return undefined;
    }

    const fps = still ? 0 : motionBudget();
    const start = performance.now() - options.seed * 1000;
    let frame = 0;
    let last = 0;
    let visible = true;

    const draw = (now: number) => renderer.draw((now - start) / 1000, options);
    const loop = (now: number) => {
      frame = 0;
      if (!visible || document.hidden) return;
      if (now - last >= 1000 / fps) {
        last = now;
        draw(now);
      }
      frame = requestAnimationFrame(loop);
    };
    const resume = () => {
      if (fps > 0 && !frame && visible && !document.hidden) frame = requestAnimationFrame(loop);
    };

    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      const scale = Math.min(resolution, MAX_SIDE / Math.max(width, height, 1));
      canvas.width = Math.max(2, Math.round(width * scale));
      canvas.height = Math.max(2, Math.round(height * scale));
      draw(performance.now());
    };

    const sizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
    sizeObserver?.observe(canvas);
    const viewObserver = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      resume();
    });
    viewObserver?.observe(canvas);
    const lost = (event: Event) => {
      event.preventDefault();
      setFailed(true);
    };
    canvas.addEventListener('webglcontextlost', lost);
    document.addEventListener('visibilitychange', resume);

    resize();
    resume();
    return () => {
      cancelAnimationFrame(frame);
      sizeObserver?.disconnect();
      viewObserver?.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      document.removeEventListener('visibilitychange', resume);
      renderer.dispose();
    };
  }, [options, still, resolution, failed]);

  if (failed) {
    return <div className={`thermal-field thermal-field--fallback ${className}`} style={{ backgroundImage: fallbackBackground(options.stops) }} aria-hidden="true" />;
  }
  return <canvas ref={canvasRef} className={`thermal-field ${className}`} aria-hidden="true" />;
}
