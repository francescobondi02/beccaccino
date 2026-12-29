import { Request, Response } from "express";
import { clearAuthCookie, setAuthCookie } from "../http/authCookie";
import {
  parseGoogleLink,
  parseGoogleLogin,
  parseLoginInput,
  parseNativeLoginInput,
  parseRegistrationInput,
} from "../http/input/users";
import { verifyGoogleCredential } from "../services/googleIdentity";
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

export const googleLogin = async (req: Request, res: Response) => {
  const { credential, createNew } = parseGoogleLogin(req.body);
  const user = await loginWithGoogle(await verifyGoogleCredential(credential), { createNew });
  setAuthCookie(res, user);
  return res.status(200).json(user);
};

export const googleLink = async (req: Request, res: Response) => {
  const { credential, password } = parseGoogleLink(req.body);
  const user = await linkGoogleAccount(await verifyGoogleCredential(credential), password);
  setAuthCookie(res, user);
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
