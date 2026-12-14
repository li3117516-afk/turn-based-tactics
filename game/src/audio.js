// 烬原棋局 — synthesized WebAudio sound: UI clicks, marching steps,
// sword / bow / tome / staff combat, phase stings and victory
// fanfare. No audio files, everything is oscillators and noise.
'use strict';

const Sound = (() => {
  let ctx = null, muted = false;
  function ensure() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* silent */ } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq, delay) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq || 900;
    const gain = ctx.createGain(); gain.gain.setValueAtTime(vol || 0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
  }
  return {
    get muted() { return muted; },
    toggle() { muted = !muted; return muted; },
    unlock() { ensure(); },
    select() { tone(660, 0.07, 'triangle', 0.07, 880); },
    cancel() { tone(440, 0.08, 'triangle', 0.06, 330); },
    step() { noise(0.05, 0.035, 500); },
    confirm() { tone(523, 0.1, 'triangle', 0.09); tone(784, 0.14, 'triangle', 0.09, null, 0.07); },
    sword() { noise(0.16, 0.16, 2600); tone(190, 0.12, 'square', 0.05, 90); },
    lance() { noise(0.12, 0.13, 1900); tone(240, 0.1, 'square', 0.05, 110); },
    axe() { noise(0.2, 0.18, 1100); tone(130, 0.18, 'square', 0.07, 60); },
    bow() { tone(900, 0.16, 'sawtooth', 0.045, 320); noise(0.1, 0.06, 3200, 0.05); },
    fire() { noise(0.34, 0.15, 700); tone(180, 0.3, 'sawtooth', 0.05, 60); },
    dark() { tone(320, 0.36, 'sawtooth', 0.06, 70); noise(0.3, 0.1, 420); },
    heal() { [659, 880, 1175].forEach((f, i) => tone(f, 0.22, 'sine', 0.08, null, i * 0.09)); },
    miss() { noise(0.14, 0.07, 3800); },
    crit() { tone(1175, 0.2, 'square', 0.09, 1760); noise(0.22, 0.16, 2400); },
    hurt() { tone(220, 0.14, 'square', 0.07, 140); },
    death() { tone(392, 0.5, 'triangle', 0.1, 98); },
    levelup() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.24, 'triangle', 0.1, null, i * 0.11)); },
    phaseEnemy() { tone(196, 0.32, 'sawtooth', 0.07); tone(147, 0.4, 'sawtooth', 0.07, null, 0.16); },
    phasePlayer() { tone(392, 0.22, 'triangle', 0.09); tone(587, 0.3, 'triangle', 0.09, null, 0.13); },
    victory() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, null, i * 0.15)); },
    defeat() { [392, 370, 349, 311].forEach((f, i) => tone(f, 0.42, 'triangle', 0.1, null, i * 0.24)); },
    horn() { tone(262, 0.4, 'sawtooth', 0.06); tone(392, 0.5, 'sawtooth', 0.06, null, 0.2); },
  };
})();
