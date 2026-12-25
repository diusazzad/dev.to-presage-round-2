import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { renderBeatFrame } from './canvasRenderer';
import type { AppPhase, BioMechanicsState, GameState, PulseClockState } from '../shared/types';

interface BeatCanvasProps {
  phaseRef: MutableRefObject<AppPhase>;
  clockRef: MutableRefObject<PulseClockState>;
  bioRef: MutableRefObject<BioMechanicsState>;
  gameRef: MutableRefObject<GameState>;
}

export function BeatCanvas({ phaseRef, clockRef, bioRef, gameRef }: BeatCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reducedMotion = Boolean(mq?.matches);
    const onMqChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    mq?.addEventListener?.('change', onMqChange);

    let rafId = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const width = Math.max(320, Math.round(rect.width));
        const height = Math.max(320, Math.round(rect.height));
        if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
          canvas.width = width * dpr;
          canvas.height = height * dpr;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderBeatFrame(
          ctx,
          width,
          height,
          clockRef.current,
          bioRef.current,
          gameRef.current,
          phaseRef.current === 'playing',
          reducedMotion,
        );
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      mq?.removeEventListener?.('change', onMqChange);
    };
  }, [phaseRef, clockRef, bioRef, gameRef]);

  return <canvas ref={canvasRef} className="beat-canvas" aria-label="CardiacBeat rhythm lane" />;
}
