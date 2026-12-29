import { randomInt } from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { ClientError, conflict, unauthorized } from "../http/errors";
import { comparePassword, hashPassword } from "../utils/password";
import { USERNAME_MAX_LENGTH, validateUsername } from "../utils/validateUsername";
import type { GoogleProfile } from "./googleIdentity";

type RegistrationInput = {
  username: string;
  password: string;
  email: string | null;
};

type LoginInput = ({ email: string } | { username: string }) & { password: string };

const byEmail = (email: string) =>
  prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });

function withoutPassword<T extends { password: unknown }>(
  user: T,
): Omit<T, "password"> {
  const { password: _, ...publicUser } = user;
  return publicUser;
}

export async function registerUser(input: RegistrationInput) {
  const existingUser = await prisma.user.findUnique({
    where: { username: input.username },
  });
  if (existingUser) throw conflict("Username already taken");

  if (input.email) {
    const existingEmail = await byEmail(input.email);
    if (existingEmail) throw conflict("Email already in use");
  }

  const user = await prisma.user.create({
    data: {
      username: input.username,
      password: await hashPassword(input.password),
      email: input.email,
    },
  });
  return withoutPassword(user);
}

export async function loginUser(input: LoginInput) {
  const user = "email" in input
    ? await byEmail(input.email)
    : await prisma.user.findUnique({ where: { username: input.username } });
  if (
    !user ||
    user.deletedAt ||
    !user.password ||
    !(await comparePassword(input.password, user.password))
  ) {
    throw unauthorized("Invalid credentials");
  }
  return withoutPassword(user);
}

const USERNAME_ATTEMPTS = 5;

// A taken name gets a numeric suffix, still within the username length cap.
function usernameCandidate(base: string, attempt: number): string {
  if (attempt === 0) return base;
  const suffix = `_${randomInt(1000, 10000)}`;
  return base.slice(0, USERNAME_MAX_LENGTH - suffix.length) + suffix;
}

// A password account with the same email that Google just verified. BECCA does not verify the
// emails of password accounts, so it is never linked without that account's password.
function findLinkableAccount(email: string | null) {
  if (!email) return null;
  return prisma.user.findFirst({
    where: {
      email: { equals: email, mode: "insensitive" },
      googleId: null,
      deletedAt: null,
      password: { not: null },
    },
  });
}

// Matches on the Google account id. When a password account has the same email, the caller
// must either link it (linkGoogleAccount) or explicitly ask for a separate account.
export async function loginWithGoogle(profile: GoogleProfile, { createNew = false } = {}) {
  const find = () => prisma.user.findUnique({ where: { googleId: profile.sub } });

  const existing = await find();
  if (existing) return withoutPassword(existing);

  const linkable = createNew ? null : await findLinkableAccount(profile.email);
  if (linkable) {
    throw new ClientError(409, "An account with this email already exists", {
      code: "google_email_in_use",
      username: linkable.username,
    });
  }

  const nameCheck = validateUsername(profile.name ?? profile.email?.split("@")[0]);
  const base = nameCheck.ok ? nameCheck.value : "Giocatore";
  const emailTaken = profile.email ? await byEmail(profile.email) : null;
  const email = profile.email && !emailTaken ? profile.email : null;

  for (let attempt = 0; attempt < USERNAME_ATTEMPTS; attempt++) {
    try {
      const user = await prisma.user.create({
        data: { username: usernameCandidate(base, attempt), googleId: profile.sub, email },
      });
      return withoutPassword(user);
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
        throw error;
      }
      // Two first sign-ins raced, or the name or email was just taken.
      const raced = await find();
      if (raced) return withoutPassword(raced);
    }
  }
  throw conflict("Could not create the account. Try again.");
}

// Proves ownership of the password account before attaching the Google account to it.
export async function linkGoogleAccount(profile: GoogleProfile, password: string) {
  const user = await findLinkableAccount(profile.email);
  if (!user?.password || !(await comparePassword(password, user.password))) {
    throw unauthorized("Invalid credentials");
  }
  try {
    const linked = await prisma.user.update({
      where: { id: user.id },
      data: { googleId: profile.sub },
    });
    return withoutPassword(linked);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw conflict("This Google account is already linked to another account");
    }
    throw error;
  }
}
