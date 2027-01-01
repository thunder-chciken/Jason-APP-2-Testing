"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function PasscodeScreen() {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (checking) return;
    setChecking(true);
    setError(null);
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      if (response.ok) {
        router.refresh();
        return;
      }
      const body = await response.json().catch(() => null);
      setError(body?.error ?? "Something went wrong. Try again.");
    } catch {
      setError("No connection. Try again when you have signal.");
    }
    setPasscode("");
    setChecking(false);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10">
      <h1 className="text-3xl font-bold">Field Estimate</h1>
      <form onSubmit={submit} className="mt-8">
        <label htmlFor="passcode" className="text-xl font-bold">
          Passcode
        </label>
        <input
          id="passcode"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          autoFocus
          required
          value={passcode}
          onChange={(event) => setPasscode(event.target.value)}
          aria-describedby={error ? "passcode-error" : undefined}
          className="mt-2 block min-h-16 w-full rounded-lg border-2 border-ink bg-sheet px-4 text-3xl tracking-widest"
        />
        {error && (
          <p id="passcode-error" role="alert" className="mt-4 border-l-4 border-stop bg-sheet px-4 py-3 text-lg">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={checking}
          className="mt-5 min-h-16 w-full rounded-xl bg-hivis text-2xl font-bold text-ink disabled:opacity-50"
        >
          {checking ? "Checking…" : "Open"}
        </button>
      </form>
    </main>
  );
}
