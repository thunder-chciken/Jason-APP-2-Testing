"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// The Web Speech API is not in TypeScript's DOM types, so describe the parts used here.
type SpeechResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionConstructor = new () => Recognition;

const ERRORS: Record<string, string> = {
  "not-allowed": "The microphone is blocked. Allow it in your browser settings, or type below.",
  "service-not-allowed": "Voice typing is turned off on this device. Type below instead.",
  "audio-capture": "No microphone was found. Type below instead.",
  network: "Voice typing lost its connection. Tap Talk to try again, or type below.",
};

const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(" ");

export type SpeechStatus = "idle" | "listening" | "finishing";

/** Toggle dictation. `onText` gets the full text so far, added to whatever was in the box. */
export function useSpeech(onText: (text: string) => void) {
  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const wanted = useRef(false);

  useEffect(
    () => () => {
      wanted.current = false;
      recognition.current?.abort();
    },
    [],
  );

  const start = useCallback(
    (existing: string) => {
      const w = window as unknown as {
        SpeechRecognition?: RecognitionConstructor;
        webkitSpeechRecognition?: RecognitionConstructor;
      };
      const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
      if (!Ctor) {
        setError("This browser has no voice typing. Use Chrome or Safari, or type below.");
        return;
      }

      const rec = new Ctor();
      let saved = existing;
      let current = "";
      // Android Chrome repeats words in continuous mode, so there we take one phrase
      // at a time and restart until the user taps Stop.
      rec.continuous = !/android/i.test(navigator.userAgent);
      rec.interimResults = true;
      rec.lang = "en-US";
      rec.onresult = (event) => {
        current = Array.from(event.results, (result) => result[0].transcript).reduce(join, "");
        onText(join(saved, current));
      };
      rec.onerror = ({ error: code }) => {
        // Silence is normal on a job site. onend restarts after it.
        if (code === "no-speech" || code === "aborted") return;
        wanted.current = false;
        setError(ERRORS[code] ?? "Voice typing stopped. Tap Talk to try again, or type below.");
      };
      rec.onend = () => {
        saved = join(saved, current);
        current = "";
        if (wanted.current) {
          try {
            rec.start();
            return;
          } catch {
            wanted.current = false;
          }
        }
        recognition.current = null;
        setStatus("idle");
      };

      setError(null);
      wanted.current = true;
      recognition.current = rec;
      try {
        rec.start();
        setStatus("listening");
      } catch {
        wanted.current = false;
        recognition.current = null;
        setError("Voice typing could not start. Tap Talk to try again, or type below.");
      }
    },
    [onText],
  );

  const stop = useCallback(() => {
    const rec = recognition.current;
    wanted.current = false;
    if (!rec) return;
    setStatus("finishing");
    rec.stop();
    // Some phones never report the end, which would leave Send disabled.
    setTimeout(() => {
      if (recognition.current === rec) {
        rec.onend = null;
        rec.abort();
        recognition.current = null;
        setStatus("idle");
      }
    }, 2500);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { status, error, start, stop, clearError };
}
