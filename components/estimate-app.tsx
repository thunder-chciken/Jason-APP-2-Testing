"use client";

import { useEffect, useRef, useState } from "react";
import {
  emptyEstimate,
  MAX_TRANSCRIPT,
  money,
  type ChatMessage,
  type Estimate,
  type EstimateReply,
} from "@/lib/estimate";
import { useSpeech } from "@/lib/use-speech";
import { EstimatePreview } from "./estimate-preview";

const GREETING: ChatMessage = { role: "assistant", text: "What are we working on today?" };

export function EstimateApp() {
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [estimate, setEstimate] = useState<Estimate>(emptyEstimate);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const speech = useSpeech(setDraft);
  const chatEnd = useRef<HTMLDivElement>(null);
  const draftBox = useRef<HTMLTextAreaElement>(null);

  const listening = speech.status === "listening";
  const error = speech.error ?? sendError;

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: "end" });
  }, [messages, sending, error]);

  useEffect(() => {
    // Keep the newest words in view while talking.
    const box = draftBox.current;
    if (box && listening) box.scrollTop = box.scrollHeight;
  }, [draft, listening]);

  async function send() {
    const transcript = draft.trim();
    if (!transcript || sending || speech.status !== "idle") return;
    const before = messages;
    setMessages([...before, { role: "user", text: transcript }]);
    setDraft("");
    setSendError(null);
    speech.clearError();
    setSending(true);
    try {
      const response = await fetch("/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript, estimate, history: before.slice(-12) }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body) throw new Error(body?.error ?? "Something went wrong. Tap Send to try again.");
      const reply = body as EstimateReply;
      setEstimate(reply.estimate);
      setMessages((current) => [
        ...current,
        { role: "assistant", text: [reply.message, ...reply.followUps].join("\n\n") },
      ]);
    } catch (cause) {
      // Put the words back so nothing said on site is lost.
      setMessages(before);
      setDraft((current) => [transcript, current.trim()].filter(Boolean).join(" "));
      setSendError(
        cause instanceof TypeError
          ? "No connection. Your words are still in the box, so tap Send when you have signal."
          : (cause as Error).message,
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto flex h-dvh max-w-2xl flex-col">
      <header className="flex items-center justify-between gap-4 bg-ink px-4 py-3 text-white">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold">{estimate.projectName}</h1>
          <p className="text-base tabular-nums">{money(estimate.total)}</p>
        </div>
        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          disabled={listening}
          className="min-h-12 shrink-0 rounded-lg border-2 border-white px-5 text-lg font-bold focus-visible:outline-white disabled:opacity-50"
        >
          Preview
        </button>
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-5" aria-live="polite">
        <ol className="flex flex-col gap-4">
          {messages.map((message, index) => (
            <li
              key={index}
              className={
                message.role === "user"
                  ? "max-w-[85%] self-end whitespace-pre-line rounded-2xl rounded-br-sm bg-ink px-4 py-3 text-lg text-white"
                  : "max-w-[90%] self-start whitespace-pre-line rounded-2xl rounded-bl-sm border border-line bg-sheet px-4 py-3 text-lg"
              }
            >
              {message.text}
            </li>
          ))}
          {sending && <li className="self-start px-1 text-lg text-muted">Updating the estimate…</li>}
        </ol>
        {error && (
          <p role="alert" className="mt-4 border-l-4 border-stop bg-sheet px-4 py-3 text-lg">
            {error}
          </p>
        )}
        <div ref={chatEnd} />
      </main>

      <footer className="border-t border-line bg-sheet px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <label htmlFor="draft" className="sr-only">
          What you said
        </label>
        <textarea
          id="draft"
          ref={draftBox}
          rows={3}
          value={draft}
          maxLength={MAX_TRANSCRIPT}
          readOnly={speech.status !== "idle"}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={listening ? "Listening…" : "Tap Talk and describe the work, or type here"}
          className="block w-full resize-none rounded-lg border border-line bg-paper px-3 py-2 text-lg placeholder:text-muted"
        />
        <div className="mt-3 grid grid-cols-[2fr_1fr] gap-3">
          <button
            type="button"
            aria-pressed={listening}
            disabled={sending || speech.status === "finishing"}
            onClick={() => (listening ? speech.stop() : speech.start(draft))}
            className={`flex min-h-16 items-center justify-center gap-3 rounded-xl text-2xl font-bold disabled:opacity-50 ${
              listening ? "bg-stop text-white" : "bg-hivis text-ink"
            }`}
          >
            {listening && <span aria-hidden className="live-dot size-4 rounded-full bg-white" />}
            {listening ? "Stop" : "Talk"}
          </button>
          <button
            type="button"
            onClick={send}
            disabled={sending || speech.status !== "idle" || !draft.trim()}
            className="min-h-16 rounded-xl bg-ink text-2xl font-bold text-white disabled:bg-line disabled:text-muted"
          >
            Send
          </button>
        </div>
      </footer>

      {previewOpen && <EstimatePreview estimate={estimate} onClose={() => setPreviewOpen(false)} />}
    </div>
  );
}
