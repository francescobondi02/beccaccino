import { Router } from "express";
import { getPublicKey, subscribe, unsubscribe } from "../controllers/pushController";
import { authenticateToken } from "../middleware/auth";
import { generalRateLimiter } from "../middleware/rateLimiter";

const router = Router();

router.get("/public-key", generalRateLimiter, getPublicKey);
router.post("/subscription", authenticateToken, generalRateLimiter, subscribe);
router.delete("/subscription", authenticateToken, generalRateLimiter, unsubscribe);

export default router;
