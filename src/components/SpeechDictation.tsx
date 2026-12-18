import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { useSettings, type Lang } from '@/lib/i18n';

/** Recognition locale bound to the app language. */
const SPEECH_LOCALES: Record<Lang, string> = {
  pl: 'pl-PL',
  en: 'en-GB',
  'en-US': 'en-US',
  de: 'de-DE',
  uk: 'uk-UA',
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [i: number]: { 0: { transcript: string }; isFinal: boolean };
  };
}

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface SpeechDictationProps {
  onText: (chunk: string) => void;
  label: string;
  stopLabel: string;
  unsupportedText: string;
  onError: (msg: string) => void;
}

/** Live speech-to-text dictation; recognized words are appended to the note field. */
export function SpeechDictation({ onText, label, stopLabel, unsupportedText, onError }: SpeechDictationProps) {
  const { lang } = useSettings();
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setSupported(getRecognitionCtor() !== null);
  }, []);

  const start = () => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setSupported(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = SPEECH_LOCALES[lang];
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (e) => {
      let chunk = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) chunk += res[0].transcript;
      }
      if (chunk) onText(chunk);
    };
    rec.onerror = (e) => {
      setListening(false);
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        onError('add.micDenied');
      } else if (e.error !== 'no-speech' && e.error !== 'aborted') {
        onError('add.speechError');
      }
    };
    rec.onend = () => setListening(false);

    try {
      rec.start();
      recRef.current = rec;
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  const stop = () => {
    recRef.current?.stop();
    recRef.current = null;
    setListening(false);
  };

  useEffect(
    () => () => {
      recRef.current?.stop();
    },
    []
  );

  if (!supported) {
    return (
      <p className="rounded-xl border border-ink-600 bg-ink-800 px-3.5 py-2.5 text-xs leading-relaxed text-neutral-400">
        <Mic className="mr-1.5 inline h-3.5 w-3.5 text-gold-400" />
        {unsupportedText}
      </p>
    );
  }

  return listening ? (
    <div className="flex items-center justify-between rounded-xl border border-red-500/60 bg-ink-700 px-4 py-3">
      <div className="flex items-center gap-2.5">
        <span className="relative flex h-4 w-4 items-center justify-center">
          <span className="absolute h-4 w-4 animate-ping rounded-full bg-red-500/60" />
          <span className="h-3 w-3 animate-pulse-dot rounded-full bg-red-500" />
        </span>
        <span className="text-sm font-bold text-red-300">{label}</span>
      </div>
      <button
        type="button"
        onClick={stop}
        className="flex items-center gap-2 rounded-full bg-red-500 px-4 py-2 text-sm font-bold text-white transition active:scale-95"
      >
        <Square className="h-4 w-4" /> {stopLabel}
      </button>
    </div>
  ) : (
    <button
      type="button"
      onClick={start}
      className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink-600 bg-ink-700 py-3.5 text-sm font-semibold text-neutral-100 transition active:scale-[0.98]"
    >
      <Mic className="h-5 w-5 text-gold-400" /> {label}
    </button>
  );
}
