import { Request, Response } from "express";
import { clearAuthCookie, setAuthCookie } from "../http/authCookie";
import {
  parseGoogleLink,
  parseGoogleLogin,
  parseHandoffClaim,
  parseLoginInput,
  parseNativeLoginInput,
  parseRegistrationInput,
} from "../http/input/users";
import { getAccount } from "../services/account";
import { verifyGoogleCredential } from "../services/googleIdentity";
import { approveHandoff, assertPendingHandoff, claimHandoff, createHandoff } from "../services/googleHandoff";
import { ClientError } from "../http/errors";
import { linkGoogleAccount, loginUser, loginWithGoogle, registerUser } from "../services/userAuth";
import { generateToken } from "../utils/jwt";

export const register = async (req: Request, res: Response) => {
  const user = await registerUser(parseRegistrationInput(req.body, { requireEmail: true }));
  setAuthCookie(res, user);
  return res.status(201).json(user);
};

export const login = async (req: Request, res: Response) => {
  const user = await loginUser(parseLoginInput(req.body));
  setAuthCookie(res, user);
  return res.status(200).json(user);
};

// A browser signing in for the installed app hands the user to the app instead of keeping the session.
function finishGoogleSignIn(res: Response, user: { id: number; username: string }, handoffCode?: string) {
  if (handoffCode) {
    approveHandoff(handoffCode, user.id);
    return res.status(200).json({ handoff: "approved" });
  }
  setAuthCookie(res, user);
  return res.status(200).json(user);
}

export const googleLogin = async (req: Request, res: Response) => {
  const { credential, createNew, handoffCode } = parseGoogleLogin(req.body);
  if (handoffCode) assertPendingHandoff(handoffCode);
  const user = await loginWithGoogle(await verifyGoogleCredential(credential), { createNew });
  return finishGoogleSignIn(res, user, handoffCode);
};

export const googleLink = async (req: Request, res: Response) => {
  const { credential, password, handoffCode } = parseGoogleLink(req.body);
  if (handoffCode) assertPendingHandoff(handoffCode);
  const user = await linkGoogleAccount(await verifyGoogleCredential(credential), password);
  return finishGoogleSignIn(res, user, handoffCode);
};

export const googleHandoffStart = (_req: Request, res: Response) => res.status(201).json(createHandoff());

// The app polls this until the browser has confirmed the sign-in.
export const googleHandoffClaim = async (req: Request, res: Response) => {
  const { code, secret } = parseHandoffClaim(req.body);
  const result = claimHandoff(code, secret);
  if (result.status === "pending") return res.status(202).json({ status: "pending" });
  const user = await getAccount(result.userId).catch(() => {
    throw new ClientError(410, "This sign-in expired. Start again from the app.");
  });
  setAuthCookie(res, user);
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json(user);
};

function sendNativeSession(
  res: Response,
  status: number,
  user: { id: number; username: string },
) {
  const token = generateToken({ userId: user.id, username: user.username });
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json({ user, token });
}

export const nativeRegister = async (req: Request, res: Response) =>
  sendNativeSession(res, 201, await registerUser(parseRegistrationInput(req.body, { requireEmail: false })));

export const nativeLogin = async (req: Request, res: Response) =>
  sendNativeSession(res, 200, await loginUser(parseNativeLoginInput(req.body)));

export const logout = async (_req: Request, res: Response) => {
  clearAuthCookie(res);
  return res.status(200).json({ message: "Logged out successfully" });
};
