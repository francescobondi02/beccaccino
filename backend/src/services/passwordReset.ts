import { createHmac, randomBytes, randomInt, timingSafeEqual, createHash } from "crypto";
import { prisma } from "../db";
import { badRequest } from "../http/errors";
import { logger } from "../logger";
import { hashPassword } from "../utils/password";
import { sendMail } from "./mailer";
import { resetMail } from "./resetMail";

const CODE_TTL_MS = 10 * 60 * 1000;
const TICKET_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;
const INVALID_CODE = "This code is invalid or has expired";

const secret = () => process.env.JWT_SECRET as string;
const codeHash = (userId: number, code: string) => createHmac("sha256", secret()).update(`${userId}:${code}`).digest("hex");
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const sameHash = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

const findUser = (email: string) =>
  prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" }, deletedAt: null, isBot: false },
    select: { id: true, email: true },
  });

// Always completes the same way, whether or not the email has an account, so it cannot be used to find out who plays.
export async function requestPasswordReset(email: string): Promise<void> {
  await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });

  const user = await findUser(email);
  if (!user?.email || issuing.has(user.id)) return;

  // One request at a time per account (the backend runs as a single instance), so a double tap sends one email.
  issuing.add(user.id);
  try {
    await issueCode(user.id, user.email);
  } finally {
    issuing.delete(user.id);
  }
}

const issuing = new Set<number>();

async function issueCode(userId: number, email: string): Promise<void> {
  const recent = await prisma.passwordResetToken.findFirst({
    where: { userId, createdAt: { gt: new Date(Date.now() - RESEND_COOLDOWN_MS) } },
  });
  if (recent) return;

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId } }),
    prisma.passwordResetToken.create({
      data: { userId, codeHash: codeHash(userId, code), expiresAt: new Date(Date.now() + CODE_TTL_MS) },
    }),
  ]);
  await sendMail({ to: email, ...resetMail(code) }).catch((error: unknown) =>
    logger.error({ err: error, userId }, "password_reset_mail_failed"),
  );
}

// Checks the code and trades it for a ticket. A code allows 5 guesses in all, then it is gone.
export async function verifyResetCode(email: string, code: string): Promise<string> {
  const user = await findUser(email);
  const record = user && (await prisma.passwordResetToken.findFirst({ where: { userId: user.id } }));
  if (!user || !record?.codeHash || record.expiresAt < new Date()) throw badRequest(INVALID_CODE);

  const { attempts } = await prisma.passwordResetToken.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } });
  if (attempts > MAX_ATTEMPTS) {
    await prisma.passwordResetToken.deleteMany({ where: { id: record.id } });
    throw badRequest(INVALID_CODE);
  }
  if (!sameHash(record.codeHash, codeHash(user.id, code))) {
    if (attempts >= MAX_ATTEMPTS) await prisma.passwordResetToken.deleteMany({ where: { id: record.id } });
    throw badRequest(INVALID_CODE);
  }

  const ticket = randomBytes(32).toString("base64url");
  // Only the request that still finds the code in place can turn it into a ticket.
  const swapped = await prisma.passwordResetToken.updateMany({
    where: { id: record.id, codeHash: record.codeHash },
    data: { codeHash: null, ticketHash: sha256(ticket), expiresAt: new Date(Date.now() + TICKET_TTL_MS) },
  });
  if (swapped.count === 0) throw badRequest(INVALID_CODE);
  return ticket;
}

export async function resetPassword(ticket: string, newPassword: string) {
  const record = await prisma.passwordResetToken.findUnique({ where: { ticketHash: sha256(ticket) } });
  if (!record || record.expiresAt < new Date()) throw badRequest("This session has expired, start again");

  const password = await hashPassword(newPassword);
  // The ticket is consumed first: two requests with the same ticket cannot both win.
  const consumed = await prisma.passwordResetToken.deleteMany({ where: { id: record.id } });
  if (consumed.count === 0) throw badRequest("This session has expired, start again");
  const [user] = await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { password, passwordChangedAt: new Date() },
      select: { id: true, username: true, email: true },
    }),
    prisma.passwordResetToken.deleteMany({ where: { userId: record.userId } }),
  ]);
  return user;
}
