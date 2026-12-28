import { Request, Response } from "express";
import { parsePushKeys, parsePushEndpoint } from "../http/input/push";
import { requireUser } from "../http/request";
import { getPushPublicKey, removeSubscription, saveSubscription } from "../services/webPush";

export const getPublicKey = (_req: Request, res: Response) =>
  res.status(200).json({ publicKey: getPushPublicKey() });

export const subscribe = async (req: Request, res: Response) => {
  const { userId } = requireUser(req);
  await saveSubscription(userId, parsePushKeys(req.body));
  return res.status(204).end();
};

export const unsubscribe = async (req: Request, res: Response) => {
  const { userId } = requireUser(req);
  await removeSubscription(userId, parsePushEndpoint(req.body));
  return res.status(204).end();
};
