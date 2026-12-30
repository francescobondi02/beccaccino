import { createHash, randomBytes } from "crypto";
import { prisma } from "../db";
import { badRequest } from "../http/errors";
import { logger } from "../logger";
import { hashPassword } from "../utils/password";
import { appOrigin, sendMail } from "./mailer";

const TOKEN_TTL_MS = 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

function resetMail(link: string) {
  const text = [
    "Ciao,",
    "",
    "abbiamo ricevuto una richiesta per reimpostare la password del tuo account BECCA.",
    `Apri questo link entro un'ora per sceglierne una nuova: ${link}`,
    "",
    "Se non sei stato tu, ignora questa email: la tua password resta quella di prima.",
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;background:#101014;color:#f4f2fa;border-radius:16px">
<h1 style="margin:0 0 12px;font-size:26px;font-style:italic">BECCA</h1>
<p style="font-size:16px;line-height:1.5">Abbiamo ricevuto una richiesta per reimpostare la password del tuo account.</p>
<p style="margin:24px 0"><a href="${link}" style="background:#d9ff43;color:#101014;padding:14px 22px;border-radius:12px;font-weight:bold;text-decoration:none">Scegli una nuova password</a></p>
<p style="font-size:14px;color:#b9b4c9">Il link vale un'ora. Se non sei stato tu, ignora questa email: la tua password resta quella di prima.</p></div>`;
  return { subject: "Reimposta la password di BECCA", text, html };
}

// Always completes the same way, whether or not the email has an account, so it cannot be used to find out who plays.
export async function requestPasswordReset(email: string): Promise<void> {
  await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });

  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" }, deletedAt: null, isBot: false },
    select: { id: true, email: true },
  });
  if (!user?.email) return;

  const recent = await prisma.passwordResetToken.findFirst({
    where: { userId: user.id, createdAt: { gt: new Date(Date.now() - RESEND_COOLDOWN_MS) } },
  });
  if (recent) return;

  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + TOKEN_TTL_MS) },
    }),
  ]);
  await sendMail({ to: user.email, ...resetMail(`${appOrigin()}/reset-password?token=${token}`) }).catch((error: unknown) =>
    logger.error({ err: error, userId: user.id }, "password_reset_mail_failed"),
  );
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!record || record.expiresAt < new Date()) throw badRequest("This link is invalid or has expired");

  const password = await hashPassword(newPassword);
  // The token is consumed first: two requests with the same link cannot both win.
  const consumed = await prisma.passwordResetToken.deleteMany({ where: { id: record.id } });
  if (consumed.count === 0) throw badRequest("This link is invalid or has expired");
  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { password, passwordChangedAt: new Date() } }),
    prisma.passwordResetToken.deleteMany({ where: { userId: record.userId } }),
  ]);
}
