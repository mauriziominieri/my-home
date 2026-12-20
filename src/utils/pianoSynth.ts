// Lightweight lazy Web Audio API synthesizer for the upright piano.
// Creates its AudioContext only when a key is actually played (zero idle overhead).

interface ActiveVoice {
  stop: (releaseSec: number) => void;
}

class PianoSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeVoices = new Map<number, ActiveVoice>();
  private sustain = false;
  private sustainedNotes = new Set<number>();

  private ensureContext(): { ctx: AudioContext; out: GainNode } | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;

      // Gentle master compressor prevents clipping when playing full chords
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.15;

      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.masterGain ? { ctx: this.ctx, out: this.masterGain } : null;
  }

  public setSustain(enabled: boolean): void {
    this.sustain = enabled;
    if (!enabled) {
      const toRelease = Array.from(this.sustainedNotes);
      this.sustainedNotes.clear();
      for (const midi of toRelease) {
        const voice = this.activeVoices.get(midi);
        if (voice) {
          voice.stop(0.32);
          this.activeVoices.delete(midi);
        }
      }
    }
  }

  public noteOn(midi: number, velocity = 0.85): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;

    // Retrigger cleanly if already sounding
    const existing = this.activeVoices.get(midi);
    if (existing) {
      existing.stop(0.03);
      this.activeVoices.delete(midi);
    }
    this.sustainedNotes.delete(midi);

    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const peakCutoff = Math.min(7200, Math.max(900, freq * 7.5));
    const settleCutoff = Math.min(3200, Math.max(420, freq * 2.6));
    filter.frequency.setValueAtTime(peakCutoff, now);
    filter.frequency.exponentialRampToValueAtTime(settleCutoff, now + 0.55);
    filter.Q.value = 0.8;

    const env = ctx.createGain();
    const peakGain = Math.min(1, Math.max(0.15, velocity));
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + 0.008);
    env.gain.exponentialRampToValueAtTime(peakGain * 0.42, now + 0.28);
    env.gain.exponentialRampToValueAtTime(0.0008, now + 2.8);

    // Upright piano warmth: slightly detuned triangle fundamental + soft 2nd & 3rd harmonics
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    osc2.detune.setValueAtTime(2.5, now);

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);
    osc3.detune.setValueAtTime(-2.0, now);

    const g1 = ctx.createGain();
    g1.gain.value = 0.72;
    const g2 = ctx.createGain();
    g2.gain.value = midi < 60 ? 0.3 : 0.2;
    const g3 = ctx.createGain();
    g3.gain.value = midi < 55 ? 0.14 : 0.06;

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    g1.connect(filter);
    g2.connect(filter);
    g3.connect(filter);
    filter.connect(env);
    env.connect(out);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    let stopped = false;
    const stop = (releaseSec: number) => {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      env.gain.cancelScheduledValues(t);
      env.gain.setValueAtTime(Math.max(0.0001, env.gain.value), t);
      env.gain.exponentialRampToValueAtTime(0.0001, t + releaseSec);
      const end = t + releaseSec + 0.04;
      try {
        osc1.stop(end);
        osc2.stop(end);
        osc3.stop(end);
      } catch {
        // Ignore already-stopped oscillators
      }
      window.setTimeout(() => {
        osc1.disconnect();
        osc2.disconnect();
        osc3.disconnect();
        g1.disconnect();
        g2.disconnect();
        g3.disconnect();
        filter.disconnect();
        env.disconnect();
      }, (releaseSec + 0.08) * 1000);
    };

    this.activeVoices.set(midi, { stop });
  }

  public noteOff(midi: number): void {
    if (this.sustain) {
      this.sustainedNotes.add(midi);
      return;
    }
    const voice = this.activeVoices.get(midi);
    if (voice) {
      voice.stop(0.28);
      this.activeVoices.delete(midi);
    }
  }

  public releaseAll(): void {
    this.sustainedNotes.clear();
    this.activeVoices.forEach((voice) => voice.stop(0.16));
    this.activeVoices.clear();
  }
}

export const pianoSynth = new PianoSynth();
