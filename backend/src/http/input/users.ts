import { badRequest } from "../errors";
import { validateUsername } from "../../utils/validateUsername";
import { normalizeHandoffCode } from "../../services/googleHandoff";

type Body = Record<string, unknown> | null | undefined;

// Web registration requires an email; the native app registers with a username only.
export function parseRegistrationInput(body: Body, { requireEmail }: { requireEmail: boolean }) {
  const username = body?.username;
  const password = body?.password;
  const email = body?.email;
  if (typeof username !== "string" || typeof password !== "string") {
    throw badRequest("Username and password are required");
  }

  const validated = validateUsername(username);
  if (!validated.ok) throw badRequest(validated.error);
  if (password.length < 6) {
    throw badRequest("Password must be at least 6 characters");
  }
  const parsedEmail = parseOptionalEmail(email);
  if (requireEmail && !parsedEmail) throw badRequest("Email is required");
  return { username: validated.value, password, email: parsedEmail };
}

const MAX_EMAIL_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Emails are stored lowercase so the same address never registers twice.
function parseOptionalEmail(email: unknown): string | null {
  if (email === undefined || email === null || email === "") return null;
  if (typeof email !== "string") throw badRequest("Email must be a string");
  const normalized = email.trim().toLowerCase();
  if (normalized.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(normalized)) {
    throw badRequest("Email is not valid");
  }
  return normalized;
}

// Web login is by email.
export function parseLoginInput(body: Body) {
  const email = body?.email;
  const password = body?.password;
  if (
    typeof email !== "string" ||
    email.trim().length === 0 ||
    typeof password !== "string" ||
    password.length === 0
  ) {
    throw badRequest("Email and password are required");
  }
  return { email: email.trim().toLowerCase(), password };
}

// The native app still logs in by username.
export function parseNativeLoginInput(body: Body) {
  const username = body?.username;
  const password = body?.password;
  if (
    typeof username !== "string" ||
    username.length === 0 ||
    typeof password !== "string" ||
    password.length === 0
  ) {
    throw badRequest("Username and password are required");
  }
  return { username, password };
}

export function parseUsernameUpdate(body: Body): string {
  const validated = validateUsername(body?.username);
  if (!validated.ok) throw badRequest(validated.error);
  return validated.value;
}

const MAX_GOOGLE_CREDENTIAL_LENGTH = 4096;

function parseGoogleCredential(body: Body): string {
  const credential = body?.credential;
  if (
    typeof credential !== "string" ||
    credential.length === 0 ||
    credential.length > MAX_GOOGLE_CREDENTIAL_LENGTH
  ) {
    throw badRequest("Google credential is required");
  }
  return credential;
}

const HANDOFF_CODE_PATTERN = /^[A-Z0-9]{6}$/;

function parseHandoffCode(value: unknown): string {
  const code = typeof value === "string" ? normalizeHandoffCode(value) : "";
  if (!HANDOFF_CODE_PATTERN.test(code)) throw badRequest("Invalid sign-in code");
  return code;
}

// With a handoffCode the sign-in is for the installed app, not for this browser.
const parseOptionalHandoffCode = (body: Body): string | undefined =>
  body?.handoffCode === undefined ? undefined : parseHandoffCode(body.handoffCode);

export function parseGoogleLogin(body: Body) {
  return {
    credential: parseGoogleCredential(body),
    createNew: body?.createNew === true,
    handoffCode: parseOptionalHandoffCode(body),
  };
}

export function parseGoogleLink(body: Body) {
  const password = body?.password;
  if (typeof password !== "string" || password.length === 0) {
    throw badRequest("Password is required");
  }
  return { credential: parseGoogleCredential(body), password, handoffCode: parseOptionalHandoffCode(body) };
}

export function parseHandoffClaim(body: Body) {
  const secret = body?.secret;
  if (typeof secret !== "string" || secret.length === 0 || secret.length > 128) {
    throw badRequest("Invalid sign-in secret");
  }
  return { code: parseHandoffCode(body?.code), secret };
}
