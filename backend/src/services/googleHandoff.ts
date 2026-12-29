import { randomBytes, randomInt, timingSafeEqual } from "crypto";
import { ClientError } from "../http/errors";

// An installed web app keeps its own cookies, so Google cannot see the accounts of the real browser
// there. The app shows a code, the person confirms it in their browser, and the app collects the
// session. Pending sign-ins live in memory: the backend runs as a single instance and they last minutes.
const TTL_MS = 5 * 60_000;
const MAX_PENDING = 1000;
const CODE_LENGTH = 6;
// No 0, O, 1, I: the code is read off one screen and checked on another.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

type Entry = { secret: string; userId: number | null; expiresAt: number };

const entries = new Map<string, Entry>();

function sweep(now: number) {
  for (const [code, entry] of entries) if (entry.expiresAt <= now) entries.delete(code);
}

export function normalizeHandoffCode(value: string): string {
  return value.replace(/[\s-]/g, "").toUpperCase();
}

const gone = () => new ClientError(410, "This sign-in expired. Start again from the app.");

export function createHandoff(now = Date.now()) {
  sweep(now);
  if (entries.size >= MAX_PENDING) throw new ClientError(429, "Too many sign-ins in progress. Try again in a minute.");
  let code: string;
  do {
    code = Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  } while (entries.has(code));
  const secret = randomBytes(24).toString("hex");
  entries.set(code, { secret, userId: null, expiresAt: now + TTL_MS });
  return { code, secret, expiresInSeconds: TTL_MS / 1000 };
}

function pendingEntry(code: string, now: number): Entry {
  const entry = entries.get(code);
  if (!entry || entry.expiresAt <= now || entry.userId !== null) throw gone();
  return entry;
}

// Checked before an account is created, so a stale code never leaves a half-finished sign-in.
export function assertPendingHandoff(code: string, now = Date.now()): void {
  pendingEntry(code, now);
}

export function approveHandoff(code: string, userId: number, now = Date.now()): void {
  pendingEntry(code, now).userId = userId;
}

export function claimHandoff(
  code: string,
  secret: string,
  now = Date.now(),
): { status: "pending" } | { status: "approved"; userId: number } {
  const entry = entries.get(code);
  const given = Buffer.from(secret);
  const expected = entry ? Buffer.from(entry.secret) : null;
  if (!entry || entry.expiresAt <= now || !expected || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    throw gone();
  }
  if (entry.userId === null) return { status: "pending" };
  entries.delete(code);
  return { status: "approved", userId: entry.userId };
}
