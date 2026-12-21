import { useEffect } from 'react';

// ---------- Som de vitória (gerado na hora, sem arquivo de áudio) ----------

let ctx: AudioContext | null = null;

/** Chamar num toque do usuário: o navegador só libera áudio depois de uma interação. */
export function unlockAudio(): void {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    // sem áudio: segue o jogo
  }
}

export function playWinSound(): void {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const start = ctx.currentTime + 0.05;
    notes.forEach((freq, i) => {
      const t = start + i * 0.13;
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + (i === notes.length - 1 ? 0.6 : 0.12));
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.7);
    });
    navigator.vibrate?.([120, 60, 120, 60, 300]);
  } catch {
    // ignora
  }
}

// ---------- Tela sempre acesa ----------

/** Mantém a tela acesa enquanto `active` for true (onde o navegador suporta). */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        if (document.visibilityState !== 'visible') return;
        lock = await navigator.wakeLock.request('screen');
        if (cancelled) void lock.release();
      } catch {
        // bateria fraca ou navegador sem suporte
      }
    };
    void request();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void request();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release();
    };
  }, [active]);
}
