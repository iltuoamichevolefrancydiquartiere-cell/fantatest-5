type SoundCue = 'click' | 'goal' | 'whistle' | 'victory' | 'notify' | 'card';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const W = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctor = W.AudioContext || W.webkitAudioContext;
    if (!Ctor) return null;
    if (!sharedCtx) sharedCtx = new Ctor();
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

export function playSoundCue(cue: SoundCue, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const tone = (freq: number, start: number, dur: number, vol: number, type: OscillatorType = 'sine') => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + start);
    gain.gain.setValueAtTime(0.001, now + start);
    gain.gain.exponentialRampToValueAtTime(vol, now + start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + start);
    osc.stop(now + start + dur + 0.02);
  };

  if (cue === 'click') {
    tone(520, 0, 0.06, 0.05, 'triangle');
  } else if (cue === 'notify') {
    tone(660, 0, 0.12, 0.07);
    tone(880, 0.09, 0.16, 0.07);
  } else if (cue === 'goal') {
    tone(440, 0, 0.14, 0.09, 'triangle');
    tone(554.37, 0.11, 0.14, 0.09, 'triangle');
    tone(659.25, 0.22, 0.26, 0.11, 'triangle');
  } else if (cue === 'victory') {
    tone(523.25, 0, 0.16, 0.09, 'triangle');
    tone(659.25, 0.12, 0.16, 0.09, 'triangle');
    tone(783.99, 0.24, 0.16, 0.1, 'triangle');
    tone(1046.5, 0.36, 0.35, 0.12, 'triangle');
  } else if (cue === 'whistle') {
    tone(2200, 0, 0.28, 0.04, 'sine');
    tone(2245, 0.02, 0.24, 0.03, 'sine');
  } else if (cue === 'card') {
    tone(310, 0, 0.14, 0.08, 'sawtooth');
    tone(220, 0.12, 0.22, 0.08, 'sawtooth');
  }
}
