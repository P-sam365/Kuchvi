// Studio Web Audio synthesizer for crisp interactive feedback + real TTS amplitude analyzer for host lip-sync

let sharedAudioCtx: AudioContext | null = null;
let currentSource: AudioBufferSourceNode | null = null;
let lipSyncFrameId: number | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
  }
  if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playStudioTone(
  type: 'correct' | 'wrong' | 'tick' | 'streak' | 'complete' | 'select',
  enabled: boolean
) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const playNote = (freq: number, startOffset: number, duration: number, gainPeak: number, oscType: OscillatorType = 'sine') => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = oscType;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  switch (type) {
    case 'select':
      playNote(520, 0, 0.07, 0.05, 'triangle');
      break;
    case 'tick':
      playNote(880, 0, 0.045, 0.035, 'sine');
      break;
    case 'correct':
      playNote(523.25, 0, 0.16, 0.09, 'triangle');
      playNote(659.25, 0.08, 0.22, 0.09, 'triangle');
      break;
    case 'streak':
      playNote(523.25, 0, 0.14, 0.08, 'triangle');
      playNote(659.25, 0.07, 0.16, 0.08, 'triangle');
      playNote(783.99, 0.14, 0.24, 0.1, 'triangle');
      break;
    case 'wrong':
      playNote(246.94, 0, 0.16, 0.08, 'sine');
      playNote(207.65, 0.1, 0.22, 0.07, 'sine');
      break;
    case 'complete':
      playNote(440, 0, 0.15, 0.08, 'triangle');
      playNote(554.37, 0.1, 0.16, 0.08, 'triangle');
      playNote(659.25, 0.2, 0.18, 0.09, 'triangle');
      playNote(880, 0.3, 0.36, 0.1, 'triangle');
      break;
  }
}

export function stopHostAudio() {
  if (lipSyncFrameId !== null) {
    cancelAnimationFrame(lipSyncFrameId);
    lipSyncFrameId = null;
  }
  if (currentSource) {
    try {
      currentSource.stop();
    } catch {
      // already stopped
    }
    currentSource.disconnect();
    currentSource = null;
  }
}

export async function playBase64WavWithLipSync(
  base64Audio: string,
  onAmplitude: (level: number) => void,
  onEnd: () => void
): Promise<void> {
  stopHostAudio();
  const ctx = getAudioContext();
  if (!ctx) {
    onEnd();
    return;
  }

  try {
    const binary = atob(base64Audio);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const audioBuffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    source.connect(analyser);
    analyser.connect(ctx.destination);
    currentSource = source;

    const sampleLipSync = () => {
      analyser.getByteTimeDomainData(dataArray);
      let sumSquares = 0;
      for (let i = 0; i < dataArray.length; i++) {
        const normalized = (dataArray[i] - 128) / 128;
        sumSquares += normalized * normalized;
      }
      const rms = Math.sqrt(sumSquares / dataArray.length);
      const level = Math.min(1, rms * 4.5);
      onAmplitude(level);
      lipSyncFrameId = requestAnimationFrame(sampleLipSync);
    };

    source.onended = () => {
      if (lipSyncFrameId !== null) {
        cancelAnimationFrame(lipSyncFrameId);
        lipSyncFrameId = null;
      }
      currentSource = null;
      onAmplitude(0);
      onEnd();
    };

    source.start(0);
    lipSyncFrameId = requestAnimationFrame(sampleLipSync);
  } catch (err) {
    console.warn('Audio decode failed:', err);
    onAmplitude(0);
    onEnd();
  }
}
