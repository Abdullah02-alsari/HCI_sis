import { useEffect, useRef, useState } from 'react';
import type { ZiyadVoice } from './ziyadVoice';
import type { AvatarFraming, AvatarMood, AvatarReport, ZiyadAvatarEngine } from './avatar/ZiyadAvatarEngine';

export const ZIYAD_MODEL_URL = '/ziyad/ziyad.glb';

export type AvatarStatus = 'off' | 'loading' | 'ready' | 'unavailable';

interface Props {
  enabled: boolean;
  mood: AvatarMood;
  framing: AvatarFraming;
  voice: ZiyadVoice;
  speaking: boolean;
  state: 'idle' | 'listening' | 'thinking' | 'speaking';
  onStatus?: (status: AvatarStatus, report?: AvatarReport) => void;
  modelUrl?: string;
}

/**
 * Ziyad's face: the 3D avatar when it is available and switched on, otherwise an animated
 * orb (the same look as the voice assistants on phones) that reacts to his voice.
 * The 3D engine and three.js are loaded only when the avatar is first shown.
 */
export function ZiyadAvatar({ enabled, mood, framing, voice, speaking, state, onStatus, modelUrl = ZIYAD_MODEL_URL }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ZiyadAvatarEngine | null>(null);
  const [status, setStatus] = useState<AvatarStatus>(enabled ? 'loading' : 'off');
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;

  useEffect(() => {
    if (!enabled) {
      setStatus('off');
      onStatusRef.current?.('off');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let engine: ZiyadAvatarEngine | null = null;
    setStatus('loading');
    onStatusRef.current?.('loading');
    (async () => {
      try {
        const probe = await fetch(modelUrl, { method: 'HEAD' });
        const type = probe.headers.get('content-type') || '';
        if (!probe.ok || type.includes('text/html')) throw new Error('model missing');
        const { ZiyadAvatarEngine } = await import('./avatar/ZiyadAvatarEngine');
        if (cancelled) return;
        engine = new ZiyadAvatarEngine(canvas);
        engineRef.current = engine;
        engine.visemeSource = dt => voice.lipSync.update(dt);
        const report = await engine.load(modelUrl);
        if (cancelled) return;
        (window as any).__ziyadAvatar = report;
        setStatus('ready');
        onStatusRef.current?.('ready', report);
      } catch (error) {
        if (cancelled) return;
        console.info('[Ziyad] 3D avatar not shown:', error instanceof Error ? error.message : error);
        engine?.dispose();
        engineRef.current = null;
        setStatus('unavailable');
        onStatusRef.current?.('unavailable');
      }
    })();
    return () => {
      cancelled = true;
      engine?.dispose();
      engineRef.current = null;
    };
  }, [enabled, modelUrl, voice]);

  useEffect(() => { engineRef.current?.setMood(mood); }, [mood, status]);
  useEffect(() => { engineRef.current?.setFraming(framing); }, [framing, status]);
  useEffect(() => { if (engineRef.current) engineRef.current.speaking = speaking; }, [speaking, status]);

  useEffect(() => {
    if (status !== 'ready') return;
    const move = (e: PointerEvent) => engineRef.current?.setPointer(e.clientX, e.clientY);
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, [status]);

  const showOrb = status !== 'ready';
  return (
    <div className="zy-avatar" data-status={status}>
      <canvas ref={canvasRef} className="zy-canvas" aria-hidden="true" style={{ opacity: showOrb ? 0 : 1 }} />
      {showOrb && <ZiyadOrb state={state} loading={status === 'loading'} />}
    </div>
  );
}

/** The fallback "voice orb": layered gradients that swirl, and swell with the voice. */
export function ZiyadOrb({ state, loading }: { state: Props['state']; loading?: boolean }) {
  // Its size follows the --zy-level CSS variable (live loudness) set by the assistant.
  return (
    <div className="zy-orb-sphere" data-state={state} data-loading={loading ? 'true' : 'false'} aria-hidden="true">
      <span className="zy-orb-blob zy-orb-blob-a" />
      <span className="zy-orb-blob zy-orb-blob-b" />
      <span className="zy-orb-blob zy-orb-blob-c" />
      <span className="zy-orb-gloss" />
    </div>
  );
}
