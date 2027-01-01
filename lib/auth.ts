import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "session";
export const SESSION_SECONDS = 60 * 60 * 24 * 30;

const digest = (value: string) => createHash("sha256").update(value).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

// Signed with the API key, so a session can't be forged or used to work out the
// passcode. Changing the passcode or the key logs everyone out.
function sign(expires: string) {
  const passcode = process.env.APP_PASSCODE;
  const key = process.env.ANTHROPIC_API_KEY;
  if (!passcode || !key) return null;
  return createHmac("sha256", key).update(`session:${passcode}:${expires}`).digest("hex");
}

export const loginReady = () => sign("0") !== null;

export const passcodeMatches = (input: string) =>
  !!process.env.APP_PASSCODE && same(input, process.env.APP_PASSCODE);

export function createSession() {
  const expires = String(Date.now() + SESSION_SECONDS * 1000);
  return `${expires}.${sign(expires)}`;
}

/** False when the passcode is not set up, so the app stays locked. */
export async function isLoggedIn() {
  const [expires, signature] = ((await cookies()).get(SESSION_COOKIE)?.value ?? "").split(".");
  const expected = sign(expires);
  return !!expected && !!signature && same(signature, expected) && Number(expires) > Date.now();
}
