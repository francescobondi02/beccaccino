// src/routes/users.ts
import { Router } from "express";
import {
  register,
  login,
  nativeLogin,
  nativeRegister,
  googleLogin,
  googleLink,
  forgotPassword,
  verifyResetCodeRequest,
  resetPasswordWithTicket,
  logout,
} from "../controllers/authController";
import {
  getCurrentUser,
  updateCurrentUser,
  deleteCurrentUser,
} from "../controllers/accountController";
import {
  getUserStats,
  getLeaderboard,
} from "../controllers/statisticsController";
import { authenticateToken } from "../middleware/auth";
import {
  forgotPasswordRateLimiter,
  resetCodeRateLimiter,
  generalRateLimiter,
  googleLinkRateLimiter,
  loginIpRateLimiter,
  loginRateLimiter,
  registerRateLimiter,
} from "../middleware/rateLimiter";

const router = Router();

router.post("/register", registerRateLimiter, register);
router.post("/login", loginIpRateLimiter, loginRateLimiter, login);
router.post("/native/register", registerRateLimiter, nativeRegister);
router.post("/native/login", loginIpRateLimiter, loginRateLimiter, nativeLogin);
router.post("/google", loginIpRateLimiter, googleLogin);
router.post("/google/link", loginIpRateLimiter, googleLinkRateLimiter, googleLink);
router.post("/forgot-password", forgotPasswordRateLimiter, forgotPassword);
router.post("/reset-password/verify", resetCodeRateLimiter, verifyResetCodeRequest);
router.post("/reset-password", loginIpRateLimiter, resetPasswordWithTicket);
router.post("/logout", logout); // Always clears the cookie, even for a dead session
router.get("/me", authenticateToken, getCurrentUser);
router.get("/me/stats", authenticateToken, getUserStats);
router.patch("/me", authenticateToken, updateCurrentUser);
router.delete("/me", authenticateToken, deleteCurrentUser);
router.get("/leaderboard", generalRateLimiter, getLeaderboard); // Public — no auth required

export default router;
