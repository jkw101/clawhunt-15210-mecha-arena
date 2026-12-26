import type { CombatEvent } from '../core/types';

export class SynthAudio {
  private ctx: AudioContext | null = null;

  public unlock(): void {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
      }
    } catch {
      this.ctx = null;
    }
  }

  public playEvents(events: CombatEvent[]): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    for (const ev of events) {
      try {
        switch (ev.type) {
          case 'PARRY':
            this.playTone(880, 1760, 0.18, 'triangle', 0.2);
            this.playTone(1320, 2200, 0.22, 'sine', 0.14);
            break;
          case 'GUARD':
            this.playTone(320, 190, 0.09, 'square', 0.1);
            break;
          case 'LAUNCH':
            this.playTone(180, 520, 0.16, 'sawtooth', 0.16);
            break;
          case 'HIT':
            if (ev.move === 'special') {
              this.playTone(140, 48, 0.28, 'sawtooth', 0.22);
            } else if (ev.move === 'heavy') {
              this.playTone(165, 62, 0.14, 'triangle', 0.18);
            } else {
              this.playTone(230, 95, 0.09, 'triangle', 0.14);
            }
            break;
          case 'OVERDRIVE':
            this.playTone(260, 980, 0.24, 'sawtooth', 0.15);
            break;
          case 'DASH':
            this.playTone(420, 160, 0.08, 'sine', 0.08);
            break;
          case 'KO':
            this.playTone(120, 38, 0.45, 'sawtooth', 0.24);
            break;
          default:
            break;
        }
      } catch {
        // Silent graceful fallback if WebAudio fails
      }
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec);
  }
}
