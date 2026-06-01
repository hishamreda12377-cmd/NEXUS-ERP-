/**
 * Pleasant sound utility for UI feedback
 */

// A short, pleasant "blip/chime" sound in base64
const SUCCESS_CHIME_B64 = "data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU9vT19vT18vXy9fPz8/Pz9fX19fXz8/Pz8/Pz9fX19fPz8/Pz8/Pz8/Pz8/X19fX19fX19fXz8/Pz8/Pz9fX19fPz8/Pz8/Pz9fX19fX19fX18/Pz8/Pz9fX19fPz8/Pz8/Pz9fX19fX19fX19fX19fPz8/Pz8/Pz9fX19fPz8/Pz8/Pz9fX19fXz8/Pz8/Pz9fX19fPz8/Pz8/Pz9fX19fPz8/Pz8/P19fX19fX19fX19fXz8/Pz8/Pz9fX19fX19fX19fX19fXz8/Pz9fX19fX19fPz8/X19fX19fXz8/";

let audioContext: AudioContext | null = null;
let successBuffer: AudioBuffer | null = null;

const initAudio = async () => {
  if (audioContext) return;
  
  try {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Synthesize a high-quality "Magic Sparkle" (Double-note Arpeggio)
    const sampleRate = audioContext.sampleRate;
    const duration = 0.5; 
    const buffer = audioContext.createBuffer(1, sampleRate * duration, sampleRate);
    const data = buffer.getChannelData(0);
    
    // Two clear, high-pitched notes for a "sparkle" effect (C6 and G6)
    const notes = [
      { freq: 1046.50, start: 0, end: 0.15 },
      { freq: 1567.98, start: 0.04, end: 0.3 }
    ];
    
    for (let i = 0; i < data.length; i++) {
        const t = i / sampleRate;
        let sample = 0;
        
        notes.forEach(note => {
          if (t >= note.start && t <= note.end) {
            const noteT = t - note.start;
            const attack = Math.min(1, noteT / 0.01);
            const decay = Math.exp(-12 * noteT);
            const envelope = attack * decay;
            
            // Add a bit of frequency modulation for a "vibrant" feel
            const vibrato = Math.sin(2 * Math.PI * 5 * noteT) * 2;
            sample += Math.sin(2 * Math.PI * (note.freq + vibrato) * noteT) * envelope;
          }
        });
        
        data[i] = sample * 0.15;
    }
    
    successBuffer = buffer;
  } catch (e) {
    console.warn("Audio initialization failed:", e);
  }
};

export const playAddItemSound = async () => {
  try {
    if (!audioContext) {
      await initAudio();
    }
    
    if (audioContext && audioContext.state === 'suspended') {
      await audioContext.resume();
    }
    
    if (audioContext && successBuffer) {
      const source = audioContext.createBufferSource();
      source.buffer = successBuffer;
      source.connect(audioContext.destination);
      source.start();
    }
  } catch (e) {
    // Ignore sound errors to not break UI flow
  }
};
