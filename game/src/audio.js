// Synthesised sound: no audio files, everything is WebAudio oscillators
// and filtered noise, created lazily on the first user gesture.

export function makeAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSrc = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      return false;
    }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    engineOsc.connect(lp).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const len = ctx.sampleRate * 0.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    skidSrc = ctx.createBufferSource();
    skidSrc.buffer = buf;
    skidSrc.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 0.8;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidSrc.connect(bp).connect(skidGain).connect(ctx.destination);
    skidSrc.start();
    return true;
  }

  function beep(freq, dur, type = 'square', vol = 0.12) {
    if (!ensure() || muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** Engine hum follows speed; skid noise follows slide amount. */
    update(speed01, slide01, racing) {
      if (!ensure() || muted) return;
      if (!racing) {
        engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
        skidGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
        return;
      }
      engineOsc.frequency.setTargetAtTime(55 + speed01 * 190, ctx.currentTime, 0.08);
      engineGain.gain.setTargetAtTime(0.035 + speed01 * 0.05, ctx.currentTime, 0.1);
      skidGain.gain.setTargetAtTime(slide01 > 0.35 ? 0.05 : 0, ctx.currentTime, 0.05);
    },
    countdown(final) {
      beep(final ? 880 : 440, final ? 0.4 : 0.16);
    },
    scrape() {
      beep(180 + Math.random() * 120, 0.07, 'sawtooth', 0.05);
    },
    finish() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.28, 'triangle', 0.12), i * 130));
    },
  };
}
