import {
  Fish,
  Heart,
  MessageSquare,
  Mic,
  Milk,
  Music,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';

type TomMood =
  | 'idle'
  | 'listening'
  | 'talking'
  | 'happy'
  | 'laughing'
  | 'surprised'
  | 'drinking'
  | 'eating'
  | 'dancing';

const QUICK_PHRASES = [
  'Salom! Men Tomman!',
  'Menga mazali baliq bering!',
  'Aurelia gullari juda chiroyli!',
  'Aha-ha, qitiqlamang!',
];

export function TalkingTomGame() {
  const [mood, setMood] = useState<TomMood>('idle');
  const [happiness, setHappiness] = useState(82);
  const [energy, setEnergy] = useState(74);
  const [soundOn, setSoundOn] = useState(true);
  const [mouthOpen, setMouthOpen] = useState(0); // 0..1
  const [blink, setBlink] = useState(false);
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [speechBubble, setSpeechBubble] = useState('Menga teging yoki gapiring!');
  const [typedText, setTypedText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [micNote, setMicNote] = useState('');
  const [hearts, setHearts] = useState<{ id: number; x: number }[]>([]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const moodTimerRef = useRef<number | null>(null);
  const talkAnimRef = useRef<number | null>(null);
  const soundOnRef = useRef(soundOn);
  soundOnRef.current = soundOn;

  const getAudioCtx = useCallback((): AudioContext | null => {
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const setTemporaryMood = useCallback((nextMood: TomMood, durationMs = 1500) => {
    if (moodTimerRef.current) window.clearTimeout(moodTimerRef.current);
    setMood(nextMood);
    moodTimerRef.current = window.setTimeout(() => {
      setMood('idle');
      setMouthOpen(0);
    }, durationMs);
  }, []);

  const spawnHearts = useCallback(() => {
    const id = Date.now() + Math.random();
    const x = Math.round((Math.random() - 0.5) * 90);
    setHearts((prev) => [...prev.slice(-5), { id, x }]);
    window.setTimeout(() => {
      setHearts((prev) => prev.filter((h) => h.id !== id));
    }, 1100);
  }, []);

  // Natural blinking loop
  useEffect(() => {
    const timer = window.setInterval(() => {
      setBlink(true);
      window.setTimeout(() => setBlink(false), 140);
    }, 3400);
    return () => window.clearInterval(timer);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (moodTimerRef.current) window.clearTimeout(moodTimerRef.current);
      if (talkAnimRef.current) cancelAnimationFrame(talkAnimRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // ignore
      }
    };
  }, []);

  const playMeow = useCallback(
    (type: 'happy' | 'giggle' | 'surprised' | 'drink' | 'crunch' | 'dance') => {
      if (!soundOnRef.current) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (type === 'happy') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
        osc.frequency.exponentialRampToValueAtTime(480, now + 0.32);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (type === 'giggle') {
        osc.type = 'sine';
        [0, 0.11, 0.22, 0.33].forEach((offset, idx) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(620 + idx * 75, now + offset);
          o.frequency.exponentialRampToValueAtTime(880 + idx * 55, now + offset + 0.08);
          g.gain.setValueAtTime(0.075, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(now + offset);
          o.stop(now + offset + 0.095);
        });
      } else if (type === 'surprised') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(980, now + 0.18);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.23);
      } else if (type === 'drink') {
        [0, 0.18, 0.36].forEach((offset) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(340, now + offset);
          o.frequency.exponentialRampToValueAtTime(680, now + offset + 0.12);
          g.gain.setValueAtTime(0.08, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(now + offset);
          o.stop(now + offset + 0.15);
        });
      } else if (type === 'crunch') {
        [0, 0.2, 0.4].forEach((offset) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'square';
          o.frequency.setValueAtTime(240, now + offset);
          o.frequency.exponentialRampToValueAtTime(110, now + offset + 0.08);
          g.gain.setValueAtTime(0.055, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(now + offset);
          o.stop(now + offset + 0.1);
        });
      } else if (type === 'dance') {
        const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
        notes.forEach((freq, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(freq, now + i * 0.16);
          g.gain.setValueAtTime(0.07, now + i * 0.16);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.14);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(now + i * 0.16);
          o.stop(now + i * 0.16 + 0.15);
        });
      }
    },
    [getAudioCtx]
  );

  // Speak text with high-pitched Talking Tom voice
  const speakTextAsTom = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      setSpeechBubble(clean);
      setMood('talking');
      setHappiness((h) => Math.min(100, h + 3));

      let animTimer = 0;
      const startLipSync = (durationMs: number) => {
        const start = performance.now();
        const step = (now: number) => {
          const elapsed = now - start;
          if (elapsed > durationMs) {
            setMouthOpen(0);
            setMood('idle');
            return;
          }
          setMouthOpen(0.25 + Math.abs(Math.sin(elapsed * 0.024)) * 0.75);
          talkAnimRef.current = requestAnimationFrame(step);
        };
        if (talkAnimRef.current) cancelAnimationFrame(talkAnimRef.current);
        talkAnimRef.current = requestAnimationFrame(step);
      };

      if (soundOnRef.current && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(clean);
          utter.pitch = 1.9;
          utter.rate = 1.15;
          utter.onend = () => {
            if (talkAnimRef.current) cancelAnimationFrame(talkAnimRef.current);
            setMouthOpen(0);
            setMood('idle');
          };
          utter.onerror = () => {
            playMeow('happy');
          };
          window.speechSynthesis.speak(utter);
          animTimer = Math.max(1200, Math.min(4800, clean.length * 85));
          startLipSync(animTimer);
          return;
        } catch {
          // fallback below
        }
      }

      playMeow('happy');
      startLipSync(1400);
    },
    [playMeow]
  );

  // Record user microphone and replay pitch-shifted at 1.48x like Talking Tom!
  const toggleMicRecord = async () => {
    if (isRecording) {
      try {
        mediaRecorderRef.current?.stop();
      } catch {
        setIsRecording(false);
        setMood('idle');
      }
      return;
    }

    setMicNote('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicNote('Bu qurilmada mikrofon yozish qo‘llab-quvvatlanmaydi — pastdan matn yozib gapirtiring.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        setIsRecording(false);
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];

        if (blob.size < 400) {
          setMood('idle');
          return;
        }

        const ctx = getAudioCtx();
        if (!ctx) {
          speakTextAsTom('Miyau! Eshitdim!');
          return;
        }

        try {
          const arrayBuf = await blob.arrayBuffer();
          const audioBuf = await ctx.decodeAudioData(arrayBuf);
          const source = ctx.createBufferSource();
          source.buffer = audioBuf;
          source.playbackRate.value = 1.48; // Talking Tom high-pitched voice!

          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          if (soundOnRef.current) {
            analyser.connect(ctx.destination);
          }

          setMood('talking');
          setSpeechBubble('Men ham shunday deyman!');
          setHappiness((h) => Math.min(100, h + 5));

          const dataArr = new Uint8Array(analyser.frequencyBinCount);
          let playing = true;
          source.onended = () => {
            playing = false;
            setMouthOpen(0);
            setMood('idle');
          };

          const updateMouth = () => {
            if (!playing) return;
            analyser.getByteTimeDomainData(dataArr);
            let sum = 0;
            for (let i = 0; i < dataArr.length; i++) {
              sum += Math.abs(dataArr[i] - 128);
            }
            const level = Math.min(1, sum / dataArr.length / 18);
            setMouthOpen(Math.max(0.15, level));
            talkAnimRef.current = requestAnimationFrame(updateMouth);
          };

          source.start(0);
          talkAnimRef.current = requestAnimationFrame(updateMouth);
        } catch {
          speakTextAsTom('Miyau! Juda zo‘r!');
        }
      };

      recorder.start();
      setIsRecording(true);
      setMood('listening');
      setSpeechBubble('Eshityapman... Gapiring!');
    } catch {
      setMicNote('Mikrofonga ruxsat berilmadi. Pastdagi matn orqali Tomni gapirtiring!');
      setMood('surprised');
      setTimeout(() => setMood('idle'), 900);
    }
  };

  const handlePetHead = () => {
    setHappiness((h) => Math.min(100, h + 8));
    setSpeechBubble('Murr-murr... Yoqimli!');
    spawnHearts();
    playMeow('happy');
    setTemporaryMood('happy', 1500);
  };

  const handleTickleBelly = () => {
    setHappiness((h) => Math.min(100, h + 10));
    setEnergy((e) => Math.max(10, e - 3));
    setSpeechBubble('Xaxa-xa! Qitiqlamang!');
    playMeow('giggle');
    setTemporaryMood('laughing', 1500);
  };

  const handlePokePaw = () => {
    setSpeechBubble('Miyau! Hoy, ehtiyot bo‘ling!');
    playMeow('surprised');
    setTemporaryMood('surprised', 1100);
  };

  const handleDrinkMilk = () => {
    setEnergy((e) => Math.min(100, e + 18));
    setHappiness((h) => Math.min(100, h + 6));
    setSpeechBubble('Mmm, yangi sut mazali ekan!');
    playMeow('drink');
    setTemporaryMood('drinking', 1600);
  };

  const handleEatFish = () => {
    setEnergy((e) => Math.min(100, e + 22));
    setHappiness((h) => Math.min(100, h + 8));
    setSpeechBubble('Xram-xrum! Rahmat!');
    playMeow('crunch');
    setTemporaryMood('eating', 1600);
  };

  const handleDance = () => {
    setHappiness((h) => Math.min(100, h + 12));
    setEnergy((e) => Math.max(10, e - 8));
    setSpeechBubble('Keling, birga raqs tushamiz!');
    playMeow('dance');
    setTemporaryMood('dancing', 1900);
  };

  const handleTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!typedText.trim()) return;
    speakTextAsTom(typedText);
    setTypedText('');
  };

  const handlePointerLook = (clientX: number, clientY: number, rect: DOMRect) => {
    const nx = ((clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((clientY - rect.top) / rect.height - 0.5) * 2;
    setEyeOffset({
      x: Math.max(-4.5, Math.min(4.5, nx * 4.5)),
      y: Math.max(-3.5, Math.min(3.5, ny * 3.5)),
    });
  };

  return (
    <div className="h-full w-full flex flex-col items-center justify-between px-3 py-3 sm:py-4 max-w-xl mx-auto overflow-y-auto">
      {/* Top Status & Sound Bar */}
      <div className="w-full flex items-center justify-between gap-3">
        <div className="flex-1 grid grid-cols-2 gap-2.5">
          <div className="px-3 py-2 rounded-2xl bg-white/10 border border-white/15">
            <div className="flex items-center justify-between text-[11px] text-white/80 mb-1">
              <span>Quvonch</span>
              <span className="font-bold tabular-nums">{happiness}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${happiness}%` }}
              />
            </div>
          </div>
          <div className="px-3 py-2 rounded-2xl bg-white/10 border border-white/15">
            <div className="flex items-center justify-between text-[11px] text-white/80 mb-1">
              <span>Quvvat</span>
              <span className="font-bold tabular-nums">{energy}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-all duration-300"
                style={{ width: `${energy}%` }}
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white shrink-0 transition"
          aria-label={soundOn ? 'Ovozni o‘chirish' : 'Ovozni yoqish'}
        >
          {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-white/60" />}
        </button>
      </div>

      {/* Speech Bubble */}
      <div className="relative mt-2 mb-1 px-4 py-2 rounded-2xl bg-white text-slate-900 text-xs sm:text-sm font-bold shadow-lg max-w-xs text-center">
        {speechBubble}
        <div className="w-3 h-3 bg-white rotate-45 absolute -bottom-1.5 left-1/2 -translate-x-1/2" />
      </div>

      {/* Interactive Talking Tom Stage */}
      <div
        className="relative flex-1 min-h-[250px] w-full flex items-center justify-center select-none"
        onPointerMove={(e) => handlePointerLook(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect())}
      >
        {/* Floating Hearts */}
        {hearts.map((h) => (
          <Heart
            key={h.id}
            className="w-6 h-6 text-rose-400 fill-rose-400 absolute top-8 animate-bounce pointer-events-none"
            style={{ transform: `translateX(${h.x}px)` }}
          />
        ))}

        {/* Custom Animated Interactive Cat SVG */}
        <svg
          viewBox="0 0 280 310"
          className={`w-60 h-64 sm:w-68 sm:h-72 drop-shadow-2xl transition-transform duration-200 ${
            mood === 'dancing'
              ? 'animate-bounce'
              : mood === 'laughing'
                ? 'scale-[1.03] -rotate-2'
                : mood === 'surprised'
                  ? 'scale-105'
                  : ''
          }`}
        >
          <defs>
            <radialGradient id="tomFur" cx="50%" cy="38%" r="60%">
              <stop offset="0%" stopColor="#94a3b8" />
              <stop offset="70%" stopColor="#64748b" />
              <stop offset="100%" stopColor="#475569" />
            </radialGradient>
            <radialGradient id="tomBelly" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </radialGradient>
          </defs>

          {/* Animated Tail */}
          <path
            d="M 200 248 Q 258 242 252 195 Q 248 175 234 182"
            fill="none"
            stroke="#475569"
            strokeWidth="16"
            strokeLinecap="round"
            className={mood === 'dancing' || mood === 'happy' ? 'origin-[200px_248px] animate-pulse' : ''}
          />

          {/* Body */}
          <ellipse cx="140" cy="222" rx="68" ry="72" fill="url(#tomFur)" />
          {/* Belly Tap Zone */}
          <ellipse
            cx="140"
            cy="228"
            rx="44"
            ry="52"
            fill="url(#tomBelly)"
            onClick={handleTickleBelly}
            className="cursor-pointer"
          />

          {/* Left & Right Paws */}
          <g onClick={handlePokePaw} className="cursor-pointer">
            <ellipse
              cx={mood === 'dancing' ? '66' : '74'}
              cy={mood === 'dancing' ? '186' : '212'}
              rx="18"
              ry="28"
              transform={mood === 'dancing' ? 'rotate(-35 66 186)' : 'rotate(18 74 212)'}
              fill="#64748b"
            />
            <ellipse
              cx={mood === 'dancing' ? '214' : '206'}
              cy={mood === 'dancing' ? '186' : '212'}
              rx="18"
              ry="28"
              transform={mood === 'dancing' ? 'rotate(35 214 186)' : 'rotate(-18 206 212)'}
              fill="#64748b"
            />
            {/* Feet */}
            <ellipse cx="104" cy="284" rx="24" ry="14" fill="#cbd5e1" />
            <ellipse cx="176" cy="284" rx="24" ry="14" fill="#cbd5e1" />
          </g>

          {/* Ears */}
          <polygon points="72,92 58,28 112,62" fill="#475569" onClick={handlePetHead} className="cursor-pointer" />
          <polygon points="75,82 66,40 104,64" fill="#fda4af" onClick={handlePetHead} className="cursor-pointer" />

          <polygon points="208,92 222,28 168,62" fill="#475569" onClick={handlePetHead} className="cursor-pointer" />
          <polygon points="205,82 214,40 176,64" fill="#fda4af" onClick={handlePetHead} className="cursor-pointer" />

          {/* Head */}
          <ellipse
            cx="140"
            cy="112"
            rx="72"
            ry="62"
            fill="url(#tomFur)"
            onClick={handlePetHead}
            className="cursor-pointer"
          />

          {/* Forehead Stripes */}
          <path d="M 126 57 L 128 73 M 140 54 L 140 72 M 154 57 L 152 73" stroke="#334155" strokeWidth="4" strokeLinecap="round" />

          {/* Cheeks / Muzzle */}
          <ellipse cx="122" cy="134" rx="22" ry="16" fill="#f8fafc" />
          <ellipse cx="158" cy="134" rx="22" ry="16" fill="#f8fafc" />

          {/* Listening Indicator Paw near ear */}
          {mood === 'listening' && (
            <circle cx="222" cy="108" r="14" fill="#f43f5e" opacity="0.9">
              <animate attributeName="r" values="12;16;12" dur="0.9s" repeatCount="indefinite" />
            </circle>
          )}

          {/* Eyes */}
          {mood === 'happy' || mood === 'laughing' || blink ? (
            <>
              <path d="M 94 102 Q 108 90 122 102" fill="none" stroke="#0f172a" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M 158 102 Q 172 90 186 102" fill="none" stroke="#0f172a" strokeWidth="4.5" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="108" cy="100" rx="16" ry="19" fill="#ffffff" />
              <ellipse cx="172" cy="100" rx="16" ry="19" fill="#ffffff" />
              {/* Green irises */}
              <circle cx={108 + eyeOffset.x} cy={100 + eyeOffset.y} r="9.5" fill="#16a34a" />
              <circle cx={172 + eyeOffset.x} cy={100 + eyeOffset.y} r="9.5" fill="#16a34a" />
              {/* Pupils */}
              <circle cx={108 + eyeOffset.x} cy={100 + eyeOffset.y} r="4.8" fill="#0f172a" />
              <circle cx={172 + eyeOffset.x} cy={100 + eyeOffset.y} r="4.8" fill="#0f172a" />
              {/* Eye glints */}
              <circle cx={111 + eyeOffset.x} cy={96 + eyeOffset.y} r="2.5" fill="#ffffff" />
              <circle cx={175 + eyeOffset.x} cy={96 + eyeOffset.y} r="2.5" fill="#ffffff" />
            </>
          )}

          {/* Pink Nose */}
          <polygon points="132,120 148,120 140,130" fill="#fb7185" />

          {/* Animated Mouth */}
          {mood === 'talking' ? (
            <ellipse
              cx="140"
              cy="144"
              rx="14"
              ry={4 + mouthOpen * 11}
              fill="#be123c"
              stroke="#0f172a"
              strokeWidth="2.5"
            />
          ) : mood === 'laughing' || mood === 'surprised' ? (
            <ellipse
              cx="140"
              cy="145"
              rx="15"
              ry="12"
              fill="#be123c"
              stroke="#0f172a"
              strokeWidth="2.5"
            />
          ) : mood === 'drinking' || mood === 'eating' ? (
            <circle cx="140" cy="144" r="7" fill="#be123c" />
          ) : (
            <path
              d="M 126 142 Q 140 152 154 142"
              fill="none"
              stroke="#0f172a"
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}

          {/* Whiskers */}
          <g stroke="#334155" strokeWidth="2" strokeLinecap="round" opacity="0.75">
            <line x1="58" y1="122" x2="94" y2="128" />
            <line x1="56" y1="134" x2="94" y2="134" />
            <line x1="60" y1="146" x2="94" y2="140" />
            <line x1="222" y1="122" x2="186" y2="128" />
            <line x1="224" y1="134" x2="186" y2="134" />
            <line x1="220" y1="146" x2="186" y2="140" />
          </g>

          {/* Milk or Fish Visual Prop */}
          {mood === 'drinking' && (
            <g transform="translate(105, 165)">
              <rect x="0" y="14" width="70" height="22" rx="10" fill="#0284c7" />
              <ellipse cx="35" cy="14" rx="35" ry="7" fill="#ffffff" />
            </g>
          )}
          {mood === 'eating' && (
            <g transform="translate(110, 162)">
              <ellipse cx="30" cy="16" rx="22" ry="11" fill="#38bdf8" />
              <polygon points="50,16 64,6 64,26" fill="#0ea5e9" />
              <circle cx="18" cy="14" r="2.5" fill="#0f172a" />
            </g>
          )}
        </svg>
      </div>

      {/* Controls Area */}
      <div className="w-full space-y-2.5 pt-1">
        {/* Primary Voice & Play Actions */}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={toggleMicRecord}
            className={`py-2.5 px-2 rounded-2xl text-xs font-bold flex flex-col items-center justify-center gap-1 border transition ${
              isRecording
                ? 'bg-rose-500 border-rose-300 text-white animate-pulse'
                : 'bg-sky-500 hover:bg-sky-400 border-sky-300/40 text-white'
            }`}
          >
            {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span>{isRecording ? 'To‘xtatish' : 'Gapiring'}</span>
          </button>

          <button
            type="button"
            onClick={handleDrinkMilk}
            className="py-2.5 px-2 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold flex flex-col items-center justify-center gap-1 transition"
          >
            <Milk className="w-4 h-4 text-sky-300" />
            <span>Sut</span>
          </button>

          <button
            type="button"
            onClick={handleEatFish}
            className="py-2.5 px-2 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold flex flex-col items-center justify-center gap-1 transition"
          >
            <Fish className="w-4 h-4 text-amber-300" />
            <span>Baliq</span>
          </button>

          <button
            type="button"
            onClick={handleDance}
            className="py-2.5 px-2 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold flex flex-col items-center justify-center gap-1 transition"
          >
            <Music className="w-4 h-4 text-emerald-300" />
            <span>Raqs</span>
          </button>
        </div>

        {/* Text-to-Speech Input & Quick Phrases */}
        <form onSubmit={handleTextSubmit} className="flex items-center gap-2">
          <div className="relative flex-1">
            <MessageSquare className="w-4 h-4 text-white/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              maxLength={80}
              placeholder="So‘z yozing — Tom ovozda aytsin..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/10 border border-white/15 text-white placeholder:text-white/45 text-xs focus:outline-none focus:border-sky-400"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-bold flex items-center gap-1 shrink-0 transition"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Aytish</span>
          </button>
        </form>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {QUICK_PHRASES.map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => speakTextAsTom(phrase)}
              className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] text-white/85 whitespace-nowrap shrink-0 transition"
            >
              {phrase}
            </button>
          ))}
        </div>

        {micNote && (
          <p className="text-[11px] text-amber-300 text-center">{micNote}</p>
        )}
      </div>
    </div>
  );
}
