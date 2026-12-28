import webpush from "web-push";
import { prisma } from "../db";
import { logger } from "../logger";
import { getSocketInstance } from "../socketInstance";

// Unset keys disable push, like an unset BOT_SERVICE_URL disables bots.
const publicKey = process.env.VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
const subject = process.env.VAPID_SUBJECT ?? "mailto:admin@beccaccino.invalid";
const enabled = Boolean(publicKey && privateKey);
if (enabled) webpush.setVapidDetails(subject, publicKey!, privateKey!);

// A turn lasts at most 60 s, so an older push is stale.
const TURN_PUSH_TTL_SECONDS = 60;

export const getPushPublicKey = () => (enabled ? publicKey! : null);

export type PushKeys = { endpoint: string; p256dh: string; auth: string };

export async function saveSubscription(userId: number, keys: PushKeys): Promise<void> {
  await prisma.pushSubscription.upsert({
    where: { endpoint: keys.endpoint },
    create: { userId, ...keys },
    update: { userId, p256dh: keys.p256dh, auth: keys.auth },
  });
}

export async function removeSubscription(userId: number, endpoint: string): Promise<void> {
  await prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
}

// Pushes "your turn" unless the player already has the table open. Never throws.
export async function notifyTurn(roomCode: string, userId: number): Promise<void> {
  if (!enabled) return;
  try {
    const sockets = await getSocketInstance().in(roomCode).fetchSockets();
    if (sockets.some((socket) => socket.data.user?.userId === userId)) return;

    const subscriptions = await prisma.pushSubscription.findMany({ where: { userId } });
    const payload = JSON.stringify({
      title: "È il tuo turno",
      body: "Il tavolo ti aspetta.",
      url: `/game/${roomCode}`,
      tag: roomCode,
    });
    await Promise.all(subscriptions.map(async ({ endpoint, p256dh, auth }) => {
      try {
        await webpush.sendNotification({ endpoint, keys: { p256dh, auth } }, payload, {
          TTL: TURN_PUSH_TTL_SECONDS,
          urgency: "high",
        });
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await removeSubscription(userId, endpoint);
        else logger.warn({ err: error, roomCode, userId }, "push_send_failed");
      }
    }));
  } catch (error) {
    logger.warn({ err: error, roomCode, userId }, "push_notify_failed");
  }
}
