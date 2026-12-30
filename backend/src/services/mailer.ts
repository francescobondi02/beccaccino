import { logger } from "../logger";

export type Mail = { to: string; subject: string; text: string; html: string };

// Where the website lives: the base of the links sent by email.
export const appOrigin = () => (process.env.APP_ORIGIN ?? "http://localhost:8081").replace(/\/+$/, "");

const mailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

// Sends through Resend's HTTP API. Without credentials (local work, tests) the message is only logged.
export async function sendMail(mail: Mail): Promise<void> {
  if (!mailConfigured()) {
    if (process.env.NODE_ENV === "production") logger.error({ subject: mail.subject }, "mail_not_configured");
    else logger.info({ to: mail.to, subject: mail.subject, text: mail.text }, "mail_not_sent_dev");
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Mail provider answered ${response.status}`);
}
