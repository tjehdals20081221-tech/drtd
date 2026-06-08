// Web Audio API Retro Sound Effects Synthesizer

let audioCtx: AudioContext | null = null;
let isMuted = false;

function getAudioContext(): AudioContext | null {
  if (isMuted) return null;
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch (e) {
      console.warn('Web Audio API not supported in this browser', e);
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

export const setMutedState = (muted: boolean) => {
  isMuted = muted;
  if (isMuted && audioCtx) {
    audioCtx.suspend();
  } else if (!isMuted && audioCtx) {
    audioCtx.resume();
  }
};

export const getMutedState = () => isMuted;

// Helper to create bandpass or lowpass noise
function createNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
  const bufferSize = ctx.sampleRate * duration;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export const playShootSound = (type: 'pistol' | 'shotgun' | 'rifle' | 'laser') => {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    
    if (type === 'laser') {
      // Direct steady-pitched laser beam
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.15);
      
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'pistol') {
      // Crisp electric pop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(700, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.12);
      
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === 'rifle') {
      // Rapid bass punch
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(450, now);
      osc.frequency.linearRampToValueAtTime(80, now + 0.1);
      
      // Mix slightly with noise
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.08);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.15, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
      
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      noise.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.1);
      noise.start(now);
      noise.stop(now + 0.08);
    } else if (type === 'shotgun') {
      // Huge explosive noise burst
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.35);
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.setValueAtTime(1000, now);
      noiseFilter.frequency.linearRampToValueAtTime(150, now + 0.3);
      
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.linearRampToValueAtTime(30, now + 0.25);
      
      oscGain.gain.setValueAtTime(0.4, now);
      oscGain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
      
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.6, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
      
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      
      noise.start(now);
      noise.stop(now + 0.35);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  } catch (err) {
    console.error('Error playing shoot sound:', err);
  }
};

export const playExplosionSound = (isBoss = false) => {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const duration = isBoss ? 0.9 : 0.45;
    
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, duration);
    
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isBoss ? 400 : 800, now);
    filter.frequency.exponentialRampToValueAtTime(40, now + duration);
    
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isBoss ? 0.7 : 0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);
    
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(isBoss ? 55 : 80, now);
    subOsc.frequency.exponentialRampToValueAtTime(20, now + duration);
    
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(isBoss ? 0.5 : 0.3, now);
    subGain.gain.exponentialRampToValueAtTime(0.01, now + duration);
    
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    
    subOsc.connect(subGain);
    subGain.connect(ctx.destination);
    
    noise.start(now);
    noise.stop(now + duration);
    subOsc.start(now);
    subOsc.stop(now + duration);
  } catch (err) {
    console.error('Error playing explosion sound:', err);
  }
};

export const playHurtSound = () => {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(80, now + 0.2);
    
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  } catch (err) {
    console.error('Error playing hurt sound:', err);
  }
};

export const playReloadSound = () => {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    
    // Simple click-clack using filtered noise or brief bandpass pings
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.frequency.setValueAtTime(1000, now);
    g1.gain.setValueAtTime(0.12, now);
    g1.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
    osc1.connect(g1);
    g1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.08);
    
    // Clack shortly after
    setTimeout(() => {
      const innerCtx = getAudioContext();
      if (!innerCtx) return;
      const tNow = innerCtx.currentTime;
      const osc2 = innerCtx.createOscillator();
      const g2 = innerCtx.createGain();
      osc2.frequency.setValueAtTime(600, tNow);
      g2.gain.setValueAtTime(0.15, tNow);
      g2.gain.exponentialRampToValueAtTime(0.01, tNow + 0.12);
      osc2.connect(g2);
      g2.connect(innerCtx.destination);
      osc2.start(tNow);
      osc2.stop(tNow + 0.12);
    }, 150);
  } catch (err) {
    console.error('Error playing reload sound:', err);
  }
};

export const playLevelUpSound = () => {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5 arpeggio
    
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.1);
      
      gain.gain.setValueAtTime(0.15, now + idx * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.005, now + idx * 0.1 + 0.3);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.1);
      osc.stop(now + idx * 0.1 + 0.3);
    });
  } catch (err) {
    console.error('Error playing level up sound:', err);
  }
};

export const playPurchaseSound = () => {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    
    // Positive double ding
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now); // D5
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    setTimeout(() => {
      const innerCtx = getAudioContext();
      if (!innerCtx) return;
      const tNow = innerCtx.currentTime;
      const osc2 = innerCtx.createOscillator();
      const gain2 = innerCtx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880, tNow); // A5
      gain2.gain.setValueAtTime(0.2, tNow);
      gain2.gain.exponentialRampToValueAtTime(0.01, tNow + 0.2);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(tNow);
      osc2.stop(tNow + 0.2);
    }, 80);
  } catch (err) {
    console.error('Error playing purchase sound:', err);
  }
};
