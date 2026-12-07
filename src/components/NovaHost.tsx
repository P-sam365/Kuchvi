import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { AGE_GROUP_CONFIGS, AgeGroup, HostMood } from '../types/quiz';

interface NovaHostProps {
  mood: HostMood;
  message: string;
  ageGroup: AgeGroup;
  isSpeaking: boolean;
  lipSyncLevel: number;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  onReplaySpeech?: () => void;
  compact?: boolean;
}

const MOOD_LABELS: Record<HostMood, string> = {
  idle: 'Ready on stage',
  thinking: 'Crafting question',
  speaking: 'Presenting',
  celebrating: 'Celebrating streak',
  encouraging: 'Guiding review',
  impressed: 'Tier advanced',
  urgent: 'Final seconds',
};

export function NovaHost({
  mood,
  message,
  ageGroup,
  isSpeaking,
  lipSyncLevel,
  voiceEnabled,
  onToggleVoice,
  onReplaySpeech,
  compact = false,
}: NovaHostProps) {
  const [blinking, setBlinking] = useState(false);
  const [simulatedMouth, setSimulatedMouth] = useState(0);

  // Natural blinking rhythm
  useEffect(() => {
    let blinkTimeout: ReturnType<typeof setTimeout>;
    const scheduleBlink = () => {
      const delay = 2600 + Math.random() * 2600;
      blinkTimeout = setTimeout(() => {
        setBlinking(true);
        setTimeout(() => {
          setBlinking(false);
          scheduleBlink();
        }, 140);
      }, delay);
    };
    scheduleBlink();
    return () => clearTimeout(blinkTimeout);
  }, []);

  // Rhythmic simulated mouth motion whenever Nova delivers fresh dialogue without active TTS audio
  useEffect(() => {
    if (!message || (isSpeaking && lipSyncLevel > 0.02)) {
      setSimulatedMouth(0);
      return;
    }
    let active = true;
    let step = 0;
    const maxSteps = Math.min(26, Math.max(8, Math.floor(message.length / 4)));
    const interval = setInterval(() => {
      if (!active) return;
      step += 1;
      if (step >= maxSteps) {
        setSimulatedMouth(0);
        clearInterval(interval);
      } else {
        const wave = Math.abs(Math.sin(step * 1.15)) * 0.72 + (step % 3 === 0 ? 0.15 : 0);
        setSimulatedMouth(Math.min(0.88, wave));
      }
    }, 95);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [message, isSpeaking, lipSyncLevel]);

  const mouthOpen = isSpeaking && lipSyncLevel > 0.02 ? lipSyncLevel : simulatedMouth;
  const ageCfg = AGE_GROUP_CONFIGS[ageGroup];

  // Expressive head & brow kinematics per mood
  const headRotate =
    mood === 'thinking'
      ? -3.5
      : mood === 'celebrating'
      ? 2.5
      : mood === 'impressed'
      ? 2
      : mood === 'encouraging'
      ? -2
      : 0;

  const headY = mood === 'celebrating' ? -4 : mood === 'urgent' ? -2 : 0;

  const leftBrowPath =
    mood === 'thinking'
      ? 'M 118 112 Q 132 105 145 112'
      : mood === 'celebrating' || mood === 'impressed'
      ? 'M 118 106 Q 132 98 146 105'
      : mood === 'encouraging'
      ? 'M 118 111 Q 132 106 146 108'
      : mood === 'urgent'
      ? 'M 118 108 Q 132 108 146 113'
      : 'M 118 110 Q 132 104 146 109';

  const rightBrowPath =
    mood === 'thinking'
      ? 'M 174 108 Q 188 101 202 109'
      : mood === 'celebrating' || mood === 'impressed'
      ? 'M 174 105 Q 188 98 202 106'
      : mood === 'encouraging'
      ? 'M 174 108 Q 188 106 202 111'
      : mood === 'urgent'
      ? 'M 174 113 Q 188 108 202 108'
      : 'M 174 109 Q 188 104 202 110';

  const eyeShiftX = mood === 'thinking' ? 3 : mood === 'urgent' ? 0 : -1.5;
  const eyeShiftY = mood === 'thinking' ? -2.5 : 0;

  // Dynamic mouth SVG geometry driven by real-time amplitude
  const mouthHeight = Math.max(2, mouthOpen * 16);
  const isWarmSmile = mood === 'celebrating' || mood === 'impressed' || mood === 'idle' || mood === 'speaking';

  const pinColor =
    mood === 'celebrating'
      ? '#10B981'
      : mood === 'urgent'
      ? '#F43F5E'
      : mood === 'impressed'
      ? '#38BDF8'
      : '#F59E0B';

  return (
    <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl overflow-hidden flex flex-col">
      {/* Studio Backdrop + Animated Humanoid Stage */}
      <div
        className={`relative bg-gradient-to-b from-[#111C33] via-[#172542] to-[#0F172A] overflow-hidden ${
          compact ? 'h-56' : 'h-64 sm:h-72'
        }`}
      >
        {/* Architectural brass geometric gridlines in studio background */}
        <svg
          aria-hidden="true"
          viewBox="0 0 320 280"
          className="w-full h-full object-contain select-none"
          preserveAspectRatio="xMidYMax meet"
        >
          <defs>
            <linearGradient id="novaSkin" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#B87654" />
              <stop offset="100%" stopColor="#94593C" />
            </linearGradient>
            <linearGradient id="novaSkinShadow" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#7C452C" />
              <stop offset="100%" stopColor="#663722" />
            </linearGradient>
            <linearGradient id="novaBlazer" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E3050" />
              <stop offset="100%" stopColor="#0F1B33" />
            </linearGradient>
            <linearGradient id="novaPodium" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#C8A36A" />
              <stop offset="50%" stopColor="#E6C892" />
              <stop offset="100%" stopColor="#B3894E" />
            </linearGradient>
            <radialGradient id="studioAura" cx="50%" cy="38%" r="55%">
              <stop offset="0%" stopColor={pinColor} stopOpacity="0.22" />
              <stop offset="70%" stopColor="#0284C7" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle architectural backdrop lines */}
          <rect x="0" y="0" width="320" height="280" fill="url(#studioAura)" />
          <g stroke="#E2C088" strokeOpacity="0.14" strokeWidth="1">
            <line x1="28" y1="24" x2="292" y2="24" />
            <line x1="28" y1="24" x2="28" y2="220" />
            <line x1="292" y1="24" x2="292" y2="220" />
            <circle cx="160" cy="128" r="88" fill="none" strokeDasharray="3 5" />
            <circle cx="160" cy="128" r="108" fill="none" strokeOpacity="0.08" />
          </g>

          {/* Animated Torso + Shoulders + Breathing Motion */}
          <motion.g
            animate={{ y: [0, -2, 0] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
          >
            {/* Neck */}
            <path d="M 143 172 L 177 172 L 180 202 L 140 202 Z" fill="url(#novaSkinShadow)" />

            {/* Tailored Studio Blazer */}
            <path
              d="M 74 268 C 78 216 106 196 140 192 L 160 226 L 180 192 C 214 196 242 216 246 268 Z"
              fill="url(#novaBlazer)"
              stroke="#334B73"
              strokeWidth="1.2"
            />

            {/* Crisp White Studio Shirt + Navy Tie */}
            <polygon points="140,192 160,236 180,192 172,188 160,204 148,188" fill="#F8FAFC" />
            <polygon points="155,202 165,202 167,246 160,254 153,246" fill="#0F264A" />
            <polygon points="156,196 164,196 165,204 155,204" fill="#1D4ED8" fillOpacity="0.65" />

            {/* Lapels */}
            <path d="M 140 192 L 122 214 L 136 220 L 154 246 L 160 236 Z" fill="#162540" />
            <path d="M 180 192 L 198 214 L 184 220 L 166 246 L 160 236 Z" fill="#162540" />

            {/* Illuminated Hexagonal AI Host Lapel Pin */}
            <motion.polygon
              points="196,214 203,218 203,226 196,230 189,226 189,218"
              fill={pinColor}
              animate={{ opacity: isSpeaking || mood === 'celebrating' ? [0.75, 1, 0.75] : 0.92 }}
              transition={{ duration: 1.2, repeat: Infinity }}
            />
            <polygon
              points="196,217 200,219.5 200,224.5 196,227 192,224.5 192,219.5"
              fill="#FFFFFF"
              fillOpacity="0.65"
            />

            {/* Expressive Animated Right Hand Gesture */}
            <motion.g
              animate={
                mood === 'celebrating'
                  ? { y: [-8, -16, -8], rotate: [-6, 4, -6] }
                  : mood === 'speaking' || isSpeaking
                  ? { y: [0, -5, 0], rotate: [0, -3, 0] }
                  : { y: 0, rotate: 0 }
              }
              transition={{ duration: mood === 'celebrating' ? 0.75 : 1.6, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '88px', originY: '240px' }}
            >
              <path
                d="M 76 248 Q 62 224 72 204 Q 77 198 81 205 L 80 218 L 87 200 Q 92 197 94 204 L 90 220 L 97 206 Q 102 205 102 212 L 95 232 Q 92 246 84 252 Z"
                fill="url(#novaSkin)"
                stroke="#6E3E26"
                strokeWidth="1"
              />
            </motion.g>

            {/* Animated Head Group */}
            <motion.g
              animate={{ rotate: headRotate, y: headY }}
              transition={{ type: 'spring', stiffness: 170, damping: 18 }}
              style={{ originX: '160px', originY: '150px' }}
            >
              {/* Ears */}
              <ellipse cx="109" cy="134" rx="7.5" ry="12" fill="url(#novaSkinShadow)" />
              <ellipse cx="211" cy="134" rx="7.5" ry="12" fill="url(#novaSkinShadow)" />

              {/* Head Contour */}
              <path
                d="M 112 114 C 112 76 208 76 208 114 C 208 156 188 184 160 184 C 132 184 112 156 112 114 Z"
                fill="url(#novaSkin)"
              />

              {/* Subtle Golden Cyber-Editorial Facial Filigree */}
              <g stroke="#F5C77A" strokeWidth="1" strokeOpacity="0.5" fill="none">
                <path d="M 116 126 L 123 132 L 123 142" />
                <path d="M 204 126 L 197 132 L 197 142" />
                <path d="M 122 96 L 128 104" />
                <path d="M 198 96 L 192 104" />
              </g>

              {/* Sculpted Hair with Warm Studio Highlights */}
              <path
                d="M 108 116 C 103 82 124 58 160 58 C 196 58 217 82 212 116 C 207 96 196 86 184 84 C 172 78 148 78 136 84 C 124 86 113 96 108 116 Z"
                fill="#1A181D"
              />
              <path
                d="M 126 74 Q 146 62 172 68 M 148 64 Q 174 58 194 74"
                stroke="#D4A359"
                strokeWidth="1.5"
                strokeOpacity="0.55"
                fill="none"
                strokeLinecap="round"
              />

              {/* Studio Broadcast Headset Mic */}
              <path
                d="M 107 132 Q 108 160 144 162"
                stroke="#0F172A"
                strokeWidth="2.6"
                fill="none"
                strokeLinecap="round"
              />
              <ellipse cx="146" cy="162" rx="4.5" ry="3" fill="#0F172A" stroke="#64748B" strokeWidth="0.8" />

              {/* Expressive Eyebrows */}
              <path d={leftBrowPath} stroke="#1F1614" strokeWidth="3.2" strokeLinecap="round" fill="none" />
              <path d={rightBrowPath} stroke="#1F1614" strokeWidth="3.2" strokeLinecap="round" fill="none" />

              {/* Eyes with Blink & Gaze */}
              {blinking ? (
                <g stroke="#1E1410" strokeWidth="2.4" strokeLinecap="round" fill="none">
                  <path d="M 122 126 Q 134 131 146 126" />
                  <path d="M 174 126 Q 186 131 198 126" />
                </g>
              ) : (
                <g>
                  {/* Left Eye */}
                  <ellipse cx="134" cy="126" rx="11" ry="6.5" fill="#F8FAFC" />
                  <circle cx={134 + eyeShiftX} cy={126 + eyeShiftY} r="4.8" fill="#B4691E" />
                  <circle cx={134 + eyeShiftX} cy={126 + eyeShiftY} r="2.3" fill="#171210" />
                  <circle cx={136 + eyeShiftX} cy={124 + eyeShiftY} r="1.3" fill="#FFFFFF" />
                  <path d="M 122 125 Q 134 118 146 125" stroke="#1E1410" strokeWidth="1.8" fill="none" />

                  {/* Right Eye */}
                  <ellipse cx="186" cy="126" rx="11" ry="6.5" fill="#F8FAFC" />
                  <circle cx={186 + eyeShiftX} cy={126 + eyeShiftY} r="4.8" fill="#B4691E" />
                  <circle cx={186 + eyeShiftX} cy={126 + eyeShiftY} r="2.3" fill="#171210" />
                  <circle cx={188 + eyeShiftX} cy={124 + eyeShiftY} r="1.3" fill="#FFFFFF" />
                  <path d="M 174 125 Q 186 118 198 125" stroke="#1E1410" strokeWidth="1.8" fill="none" />
                </g>
              )}

              {/* Nose Bridge */}
              <path
                d="M 160 124 L 157 143 Q 160 146 164 143"
                stroke="#7A442A"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />

              {/* Dynamic Lip-Synced Mouth */}
              {mouthOpen > 0.14 ? (
                <g>
                  <path
                    d={`M 143 158 Q 160 ${154 - mouthHeight * 0.2} 177 158 Q 160 ${160 + mouthHeight} 143 158 Z`}
                    fill="#4A1B1A"
                    stroke="#6B2D26"
                    strokeWidth="1.2"
                  />
                  {/* Upper teeth subtle highlight */}
                  <path
                    d="M 148 158 Q 160 160.5 172 158"
                    stroke="#F8FAFC"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </g>
              ) : isWarmSmile ? (
                <path
                  d={
                    mood === 'celebrating'
                      ? 'M 141 155 Q 160 170 179 155'
                      : 'M 144 157 Q 160 166 176 157'
                  }
                  stroke="#5E2721"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  fill="none"
                />
              ) : (
                <path
                  d="M 148 159 Q 160 161 172 159"
                  stroke="#5E2721"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  fill="none"
                />
              )}
            </motion.g>
          </motion.g>

          {/* Studio Desk & Audio-Reactive Brass Soundbar */}
          <path d="M 24 252 Q 160 238 296 252 L 308 280 L 12 280 Z" fill="#182235" />
          <path d="M 24 252 Q 160 238 296 252" stroke="url(#novaPodium)" strokeWidth="2.8" fill="none" />

          {/* Audio-reactive studio wave bars embedded in desk front */}
          <g transform="translate(116, 263)">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => {
              const distFromCenter = Math.abs(idx - 4);
              const baseH = 3 + (4 - distFromCenter) * 1.1;
              const liveBoost = mouthOpen * (14 - distFromCenter * 2.2);
              const barH = Math.max(2.5, baseH + liveBoost);
              return (
                <rect
                  key={idx}
                  x={idx * 10.5}
                  y={-barH / 2}
                  width="5"
                  height={barH}
                  rx="2.5"
                  fill={mouthOpen > 0.1 ? pinColor : '#64748B'}
                  fillOpacity={mouthOpen > 0.1 ? 0.92 : 0.45}
                />
              );
            })}
          </g>
        </svg>

        {/* Studio voice controls in corner */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {voiceEnabled && onReplaySpeech && (
            <button
              type="button"
              onClick={onReplaySpeech}
              title="Replay host voice"
              className="p-2 rounded-lg bg-slate-900/75 hover:bg-slate-900 text-slate-200 border border-white/10 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleVoice}
            title={voiceEnabled ? 'Mute Nova AI voice' : 'Enable Nova AI voice (Gemini TTS)'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/75 hover:bg-slate-900 text-xs font-medium text-slate-100 border border-white/10 transition-colors whitespace-nowrap"
          >
            {voiceEnabled ? <Volume2 className="w-3.5 h-3.5 text-amber-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
            {voiceEnabled ? 'Voice On' : 'Voice Off'}
          </button>
        </div>
      </div>

      {/* Dialogue & Host Identity Footer (Clean Unboxed Metadata) */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="font-display font-semibold text-sm text-slate-900 dark:text-white">
              Nova
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {ageCfg.hostRole} · {MOOD_LABELS[mood]}
            </span>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            “{message}”
          </p>
        </div>
      </div>
    </div>
  );
}
