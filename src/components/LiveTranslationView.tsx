import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Languages,
  Loader2,
  Mic,
  MicOff,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';

interface TranscriptEntry {
  id: string;
  kind: 'input' | 'output';
  text: string;
  timestamp: string;
}

const TARGET_LANGUAGES = [
  { code: 'es', label: 'Spanish (Español)' },
  { code: 'fr', label: 'French (Français)' },
  { code: 'de', label: 'German (Deutsch)' },
  { code: 'ja', label: 'Japanese (日本語)' },
  { code: 'zh', label: 'Mandarin Chinese (中文)' },
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'pt', label: 'Portuguese (Português)' },
  { code: 'ar', label: 'Arabic (العربية)' },
  { code: 'ko', label: 'Korean (한국어)' },
  { code: 'it', label: 'Italian (Italiano)' },
  { code: 'en', label: 'English' },
];

const VOICE_OPTIONS = [
  { value: 'mirror', label: "Mirror Speaker's Voice (Default)" },
  { value: 'Kore', label: 'Kore (Preset)' },
  { value: 'Zephyr', label: 'Zephyr (Preset)' },
  { value: 'Puck', label: 'Puck (Preset)' },
  { value: 'Charon', label: 'Charon (Preset)' },
  { value: 'Fenrir', label: 'Fenrir (Preset)' },
];

function float32ToPcm16Base64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

export const LiveTranslationView: React.FC = () => {
  const [targetLang, setTargetLang] = useState('es');
  const [voiceName, setVoiceName] = useState('mirror');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const isMutedRef = useRef(false);
  const nextStartTimeRef = useRef(0);
  const activeAudioNodesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const stopPlaybackQueue = useCallback(() => {
    for (const node of activeAudioNodesRef.current) {
      try {
        node.stop();
      } catch {
        // Ignore already stopped nodes
      }
    }
    activeAudioNodesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const schedulePcmPlayback = useCallback((base64Audio: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;

    const samples = base64Pcm16ToFloat32(base64Audio);
    if (samples.length === 0) return;

    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeAudioNodesRef.current.add(source);
    source.onended = () => {
      activeAudioNodesRef.current.delete(source);
    };
  }, []);

  const cleanupSession = useCallback(() => {
    stopPlaybackQueue();

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }
    setStatus('idle');
    setIsMuted(false);
  }, [stopPlaybackQueue]);

  useEffect(() => {
    return () => {
      cleanupSession();
    };
  }, [cleanupSession]);

  const appendTranscript = useCallback((kind: 'input' | 'output', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const timeLabel = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    setEntries((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.kind === kind) {
        const updated = [...prev];
        updated[updated.length - 1] = {
          ...last,
          text: `${last.text} ${clean}`.trim(),
        };
        return updated;
      }
      return [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind,
          text: clean,
          timestamp: timeLabel,
        },
      ];
    });
  }, []);

  const startLiveTranslation = async () => {
    if (status !== 'idle') return;
    setError(null);
    setStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      await inputCtx.resume();
      await outputCtx.resume();
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;

      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const wsUrl = `${protocol}://${window.location.host}/ws/translate?targetLang=${encodeURIComponent(
        targetLang
      )}&voiceName=${encodeURIComponent(voiceName)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type?: string;
            text?: string;
            data?: string;
            message?: string;
          };
          if (msg.type === 'ready') {
            setStatus('live');
          } else if (msg.type === 'inputTranscript' && msg.text) {
            appendTranscript('input', msg.text);
          } else if (msg.type === 'outputTranscript' && msg.text) {
            appendTranscript('output', msg.text);
          } else if (msg.type === 'audio' && msg.data) {
            schedulePcmPlayback(msg.data);
          } else if (msg.type === 'interrupted') {
            stopPlaybackQueue();
          } else if (msg.type === 'error') {
            setError(msg.message || 'Live translation encountered an error.');
            cleanupSession();
          } else if (msg.type === 'closed') {
            cleanupSession();
          }
        } catch {
          // Ignore malformed WS messages
        }
      };

      ws.onerror = () => {
        setError('Unable to establish live audio WebSocket connection.');
        cleanupSession();
      };

      ws.onclose = () => {
        cleanupSession();
      };

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      sourceNodeRef.current = source;
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        const socket = wsRef.current;
        if (!socket || socket.readyState !== WebSocket.OPEN || isMutedRef.current) {
          return;
        }
        const pcmBase64 = float32ToPcm16Base64(e.inputBuffer.getChannelData(0));
        socket.send(JSON.stringify({ audio: pcmBase64 }));
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Microphone access is required for live speech-to-speech translation.'
      );
      cleanupSession();
    }
  };

  const selectedLangLabel =
    TARGET_LANGUAGES.find((l) => l.code === targetLang)?.label ?? targetLang;

  return (
    <div className="space-y-6">
      {/* Control Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Languages className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900">
                Real-Time Speech-to-Speech Translation
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Speak naturally in any language to hear and read instant voice translation via Gemini
              Live (16 kHz mic input, 24 kHz translated playback).
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {status === 'idle' ? (
              <button
                type="button"
                onClick={() => void startLiveTranslation()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap"
              >
                <Mic className="w-4 h-4" aria-hidden="true" />
                <span>Start Live Translation</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={status !== 'live'}
                  onClick={() => setIsMuted((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    isMuted
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {isMuted ? (
                    <>
                      <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mic Muted</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      <span>Mic Live</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={cleanupSession}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Stop Session</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Language & Voice Controls */}
        <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="target-lang-select"
              className="block text-xs font-semibold text-slate-600 mb-1.5"
            >
              Translate Spoken Input Into
            </label>
            <select
              id="target-lang-select"
              disabled={status !== 'idle'}
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 disabled:opacity-60 focus:outline-none focus:border-slate-900"
            >
              {TARGET_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="voice-select"
              className="block text-xs font-semibold text-slate-600 mb-1.5"
            >
              Interpreter Output Voice
            </label>
            <select
              id="voice-select"
              disabled={status !== 'idle'}
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 disabled:opacity-60 focus:outline-none focus:border-slate-900"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.value} value={v.value}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {status === 'connecting' && (
          <div className="mt-4 flex items-center gap-2 text-xs text-slate-600">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" aria-hidden="true" />
            <span>Connecting to Gemini Live Translation stream...</span>
          </div>
        )}

        {status === 'live' && (
          <div className="mt-4 flex items-center gap-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2">
            <Volume2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>
              Live interpreter active · Translating speech into{' '}
              <strong>{selectedLangLabel}</strong>
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start justify-between gap-3 text-xs sm:text-sm text-red-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-medium text-red-700 hover:text-red-900 shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* Live Bilingual Transcript */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Live Translation Transcript</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Displays both your spoken input transcript and translated audio transcript in real
              time.
            </p>
          </div>

          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => setEntries([])}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <div className="p-6 space-y-3 min-h-[260px] max-h-[460px] overflow-y-auto">
          {entries.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Press <strong>Start Live Translation</strong> and speak into your microphone to
              begin.
            </div>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.id}
                className={`rounded-xl p-4 border ${
                  entry.kind === 'input'
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-emerald-50/70 border-emerald-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold mb-1">
                  <span
                    className={
                      entry.kind === 'input' ? 'text-slate-600' : 'text-emerald-800'
                    }
                  >
                    {entry.kind === 'input'
                      ? 'Original Speech'
                      : `Translated (${selectedLangLabel})`}
                  </span>
                  <span className="font-mono text-slate-400 tabular-nums">{entry.timestamp}</span>
                </div>
                <p className="text-sm text-slate-900 leading-relaxed">{entry.text}</p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
