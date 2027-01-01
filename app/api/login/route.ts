import { cookies } from "next/headers";
import { z } from "zod";
import { createSession, loginReady, passcodeMatches, SESSION_COOKIE, SESSION_SECONDS } from "@/lib/auth";

const requestSchema = z.object({ passcode: z.string().trim().min(1).max(64) });

const MAX_TRIES = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
// Kept in memory, so each running copy of the server counts on its own.
const tries = new Map<string, { count: number; until: number }>();

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Enter the passcode.", 400);
  if (!loginReady()) return fail("The passcode is not set up yet.", 503);

  const now = Date.now();
  for (const [key, entry] of tries) if (entry.until < now) tries.delete(key);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  const count = (tries.get(ip)?.count ?? 0) + 1;
  if (count > MAX_TRIES) return fail("Too many wrong tries. Wait 15 minutes, then try again.", 429);
  // Counted before checking, so sending many guesses at once doesn't get around the limit.
  tries.set(ip, { count, until: now + LOCKOUT_MS });

  if (!passcodeMatches(parsed.data.passcode)) return fail("That passcode is not right. Try again.", 401);

  tries.delete(ip);
  (await cookies()).set(SESSION_COOKIE, createSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_SECONDS,
  });
  return Response.json({ ok: true });
}
